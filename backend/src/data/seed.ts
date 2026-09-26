import type mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { CategoryModel } from '../models/Category.js';
import { ProductModel, slugify } from '../models/Product.js';
import { UserModel } from '../models/User.js';
import { galleryUrl, seedCategories, seedProducts, thumbnailUrl } from './catalog.js';

export interface SeedResult {
  categories: number;
  productsCreated: number;
  productsUpdated: number;
  adminCreated: boolean;
}

/**
 * Idempotent: safe to run against an existing database. Categories are matched
 * by slug and products by slug, so re-running refreshes copy and prices in
 * place rather than creating duplicates.
 *
 * This module is deliberately free of side effects — it neither opens nor closes
 * the connection — so both the `npm run seed` CLI and `SEED_ON_START` in
 * server.ts can drive it. Importing it must never touch the database.
 */
export const runSeed = async (): Promise<SeedResult> => {
  const categoryIds = new Map<string, mongoose.Types.ObjectId>();

  for (const category of seedCategories) {
    const saved = await CategoryModel.findOneAndUpdate(
      { slug: category.slug },
      { $set: category },
      { returnDocument: 'after', upsert: true, runValidators: true },
    );
    categoryIds.set(category.slug, saved._id);
  }
  logger.info({ count: seedCategories.length }, 'Categories seeded');

  // A category dropped or renamed in a later revision of the catalog would
  // otherwise linger in the storefront navigation forever, showing a product
  // count of zero. Only empty categories are pruned, so a hand-created category
  // that actually holds products is never destroyed.
  const stale = await CategoryModel.find({ slug: { $nin: seedCategories.map((c) => c.slug) } })
    .select('_id slug')
    .lean();

  for (const category of stale) {
    const inUse = await ProductModel.exists({ category: category._id });
    if (inUse) {
      logger.info(
        { slug: category.slug },
        'Category kept: not in the catalog but still has products',
      );
      continue;
    }

    await CategoryModel.deleteOne({ _id: category._id });
    logger.info({ slug: category.slug }, 'Removed empty category that is no longer in the catalog');
  }

  let created = 0;
  let updated = 0;

  for (const product of seedProducts) {
    const categoryId = categoryIds.get(product.category);
    if (!categoryId) {
      throw new Error(
        `Product "${product.title}" references unknown category "${product.category}"`,
      );
    }

    const slug = slugify(product.title);
    const thumbnail = thumbnailUrl(product.imageId);

    const payload = {
      title: product.title,
      slug,
      description: product.description,
      price: product.price,
      discountPercentage: product.discountPercentage,
      rating: product.rating,
      brand: product.brand,
      category: categoryId,
      thumbnail,
      images: [thumbnail, ...product.images.map((variant) => galleryUrl(product.imageId, variant))],
      isActive: true,
    };

    const existing = await ProductModel.findOne({ slug }).select('_id stock').lean();

    if (existing) {
      // Stock is deliberately preserved on re-seed so a demo database does not
      // silently restock inventory that has already been sold.
      await ProductModel.updateOne(
        { _id: existing._id },
        { $set: { ...payload, stock: existing.stock } },
      );
      updated += 1;
    } else {
      await ProductModel.create({ ...payload, stock: product.stock });
      created += 1;
    }
  }

  logger.info({ created, updated, total: seedProducts.length }, 'Products seeded');

  // Admin account, created only on the first run so a rerun cannot reset it.
  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await UserModel.findOne({ email: adminEmail }).lean();

  let adminCreated = false;
  if (!existingAdmin) {
    await UserModel.create({
      username: env.ADMIN_USERNAME,
      email: adminEmail,
      password: env.ADMIN_PASSWORD,
      role: 'admin',
    });
    adminCreated = true;
    logger.info({ email: adminEmail }, 'Admin user created — change this password immediately');
  } else {
    logger.info({ email: adminEmail }, 'Admin user already exists, left unchanged');
  }

  // Without this the text index is never built and text search silently
  // matches nothing on a fresh database.
  await Promise.all([
    ProductModel.syncIndexes(),
    CategoryModel.syncIndexes(),
    UserModel.syncIndexes(),
  ]);
  logger.info('Indexes synchronised');

  return {
    categories: categoryIds.size,
    productsCreated: created,
    productsUpdated: updated,
    adminCreated,
  };
};
