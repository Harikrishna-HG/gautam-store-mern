import { describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { runSeed } from '../src/data/seed.js';
import { seedCategories, seedProducts } from '../src/data/catalog.js';
import { CategoryModel } from '../src/models/Category.js';
import { ProductModel, slugify } from '../src/models/Product.js';
import { UserModel } from '../src/models/User.js';
import { createApp } from '../src/app.js';
import { createClient } from './setup.js';

/**
 * The seed is the one piece of startup code a developer runs by hand, so its
 * guarantees are asserted here rather than trusted: idempotency, stock
 * preservation, a password that survives a re-seed, index creation, and the
 * pruning rule that is easy to get wrong in either direction.
 */
describe('runSeed', () => {
  it('creates the catalogue and the admin account on a fresh database', async () => {
    const result = await runSeed();

    expect(result.categories).toBe(seedCategories.length);
    expect(result.productsCreated).toBe(seedProducts.length);
    expect(result.productsUpdated).toBe(0);
    expect(result.adminCreated).toBe(true);

    expect(await CategoryModel.countDocuments()).toBe(seedCategories.length);
    expect(await ProductModel.countDocuments()).toBe(seedProducts.length);

    const admin = await UserModel.findOne({ email: env.ADMIN_EMAIL.toLowerCase() }).lean();
    expect(admin).not.toBeNull();
    expect(admin?.username).toBe(env.ADMIN_USERNAME);
    expect(admin?.role).toBe('admin');
  });

  it('creates an admin that can actually sign in with ADMIN_PASSWORD', async () => {
    await runSeed();

    const app = createApp();
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD })
      .expect(200);

    expect(response.body.user.role).toBe('admin');
  });

  it('is idempotent: a second run updates rather than duplicates', async () => {
    await runSeed();
    const second = await runSeed();

    expect(second.productsCreated).toBe(0);
    expect(second.productsUpdated).toBe(seedProducts.length);
    expect(second.adminCreated).toBe(false);

    expect(await CategoryModel.countDocuments()).toBe(seedCategories.length);
    expect(await ProductModel.countDocuments()).toBe(seedProducts.length);
    expect(await UserModel.countDocuments()).toBe(1);
  });

  it('preserves stock so a re-seed cannot restock sold inventory', async () => {
    await runSeed();

    const slug = slugify(seedProducts[0]?.title ?? '');
    const sold = await ProductModel.findOneAndUpdate(
      { slug },
      { $set: { stock: 3 } },
      { new: true },
    ).lean();
    expect(sold?.stock).toBe(3);

    await runSeed();

    const after = await ProductModel.findOne({ slug }).lean();
    expect(after?.stock).toBe(3);
  });

  it('never resets the admin password on a later run', async () => {
    await runSeed();

    // Rotating the password the way a real admin would, then re-seeding, is the
    // only way to catch a seed that overwrites credentials on every boot.
    const rotated = await bcrypt.hash('Rotated_Admin_Pass_9!', 4);
    await UserModel.updateOne(
      { email: env.ADMIN_EMAIL.toLowerCase() },
      { $set: { password: rotated } },
    );

    const result = await runSeed();
    expect(result.adminCreated).toBe(false);

    // `password` is select:false on the schema, so it has to be asked for
    // explicitly — which is itself a useful reminder that it is never returned
    // by an ordinary query.
    const admin = await UserModel.findOne({ email: env.ADMIN_EMAIL.toLowerCase() })
      .select('+password')
      .lean();
    expect(admin?.password).toBe(rotated);
    expect(await bcrypt.compare(env.ADMIN_PASSWORD, admin?.password ?? '')).toBe(false);
  });

  it('prunes an empty category that left the catalog but keeps one holding products', async () => {
    await runSeed();

    const orphan = await CategoryModel.create({
      name: 'Discontinued',
      slug: 'discontinued',
      description: 'No longer in the catalog.',
      displayOrder: 99,
      isFeatured: false,
    });
    const keeper = await CategoryModel.create({
      name: 'Handmade',
      slug: 'handmade',
      description: 'Kept because it still holds products.',
      displayOrder: 98,
      isFeatured: false,
    });
    await ProductModel.create({
      title: 'Handmade vase',
      slug: 'handmade-vase',
      description: 'A product that keeps its category alive.',
      price: 40,
      discountPercentage: 0,
      rating: 4,
      stock: 2,
      brand: 'Studio',
      category: keeper._id,
      thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
      images: [],
      isActive: true,
    });

    await runSeed();

    expect(await CategoryModel.findById(orphan._id).lean()).toBeNull();
    expect(await CategoryModel.findById(keeper._id).lean()).not.toBeNull();
    expect(await ProductModel.countDocuments()).toBe(seedProducts.length + 1);
  });

  it('builds the text index so catalogue search works on a fresh database', async () => {
    await runSeed();

    // The driver returns one descriptor object per index, e.g.
    // { name: 'title_1_description_1_brand_1', key: { title: 'text', ... } }.
    const indexes = await ProductModel.collection.indexes();
    const hasTextIndex = indexes.some((spec) => Object.values(spec.key ?? {}).includes('text'));
    expect(hasTextIndex).toBe(true);
  });
});
