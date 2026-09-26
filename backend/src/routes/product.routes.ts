import { Router } from 'express';
import type { QueryFilter } from 'mongoose';
import { CategoryModel } from '../models/Category.js';
import { ProductModel, slugify, type Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  createProductSchema,
  listProductsSchema,
  productIdParamSchema,
  updateProductSchema,
  type CreateProductInput,
  type ListProductsQuery,
  type UpdateProductInput,
} from '../validators/product.validator.js';

export const productRouter = Router();

const SORTS = {
  newest: { createdAt: -1 as const },
  'price-asc': { price: 1 as const },
  'price-desc': { price: -1 as const },
  rating: { rating: -1 as const },
  name: { title: 1 as const },
};

const serialize = <T extends { _id: unknown; stock?: number }>(product: T) => ({
  ...product,
  id: String(product._id),
  inStock: Number(product.stock ?? 0) > 0,
});

/** The filter-relevant slice of the query, i.e. everything except paging and sort. */
type ProductFilterInput = Omit<ListProductsQuery, 'page' | 'limit' | 'sort'>;

/** Shared filter builder for the list and admin-list endpoints. */
const buildFilter = (query: ProductFilterInput, includeInactive: boolean): QueryFilter<Product> => {
  const filter: QueryFilter<Product> = includeInactive ? {} : { isActive: true };

  if (query.category) {
    filter.category = query.category;
  }
  if (query.brand) {
    filter.brand = query.brand;
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {
      ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}),
    };
  }
  if (query.inStock) {
    filter.stock = { $gt: 0 };
  }
  if (query.search) {
    // A case-insensitive regex is used instead of $text so partial words match
    // ("phone" finds "iPhone"), which is what shoppers expect from a search box.
    const safe = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(safe, 'i');
    filter.$or = [{ title: pattern }, { brand: pattern }, { description: pattern }];
  }

  return filter;
};

productRouter.get(
  '/',
  validate({ query: listProductsSchema }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as ListProductsQuery;
    const { page, limit, sort, ...rest } = query;

    // Category arrives as a slug from the storefront, so resolve it to an id.
    if (rest.category) {
      const category = await CategoryModel.findOne({ slug: rest.category }).select('_id').lean();
      if (!category) {
        res.json({
          data: [],
          meta: { page: 1, limit, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
        });
        return;
      }
      rest.category = String(category._id);
    }

    const filter = buildFilter(rest, false);

    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('category', 'name slug')
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({
      data: items.map((item) => serialize(item)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  }),
);

/** Distinct brands, used to populate the filter dropdown. */
productRouter.get(
  '/brands',
  asyncHandler(async (_req, res) => {
    const brands = await ProductModel.distinct('brand', { isActive: true, brand: { $ne: '' } });
    res.json({ data: brands.sort() });
  }),
);

productRouter.get(
  '/:id',
  validate({ params: productIdParamSchema }),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findById(req.params.id)
      .populate('category', 'name slug')
      .lean();

    if (!product || !product.isActive) throw ApiError.notFound('Product not found');

    const related = await ProductModel.find({
      _id: { $ne: product._id },
      category: product.category,
      isActive: true,
    })
      .limit(4)
      .populate('category', 'name slug')
      .lean();

    res.json({
      data: serialize(product),
      related: related.map((item) => serialize(item)),
    });
  }),
);

const resolveCategoryId = async (category: string): Promise<string> => {
  const found = await CategoryModel.findOne({
    $or: [
      { slug: category },
      { name: new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    ],
  })
    .select('_id')
    .lean();

  if (!found) throw ApiError.badRequest(`Unknown category "${category}"`, 'INVALID_CATEGORY');
  return String(found._id);
};

/** Ensures generated slugs stay unique by appending a counter. */
const uniqueSlug = async (title: string, excludeId?: string): Promise<string> => {
  const base = slugify(title) || 'product';
  let candidate = base;
  let counter = 1;

  while (
    await ProductModel.exists({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  ) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }

  return candidate;
};

productRouter.post(
  '/',
  requireAdmin,
  writeLimiter,
  validate({ body: createProductSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as CreateProductInput;
    const categoryId = await resolveCategoryId(body.category);

    const product = await ProductModel.create({
      ...body,
      category: categoryId,
      slug: await uniqueSlug(body.title),
    });

    await product.populate('category', 'name slug');
    res.status(201).json({ data: product.toJSON() });
  }),
);

productRouter.patch(
  '/:id',
  requireAdmin,
  writeLimiter,
  validate({ params: productIdParamSchema, body: updateProductSchema }),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const body = req.body as UpdateProductInput;

    const existing = await ProductModel.findById(id);
    if (!existing) throw ApiError.notFound('Product not found');

    const update: Record<string, unknown> = { ...body };
    if (body.category) {
      update.category = await resolveCategoryId(body.category);
    }
    if (body.title && body.title !== existing.title) {
      update.slug = await uniqueSlug(body.title, id);
    }

    const product = await ProductModel.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    if (!product) throw ApiError.notFound('Product not found');

    await product.populate('category', 'name slug');
    res.json({ data: product.toJSON() });
  }),
);

productRouter.delete(
  '/:id',
  requireAdmin,
  validate({ params: productIdParamSchema }),
  asyncHandler(async (req, res) => {
    // Soft delete: existing orders reference this product, so the document
    // must remain resolvable for order history to stay readable.
    const product = await ProductModel.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { new: true },
    );

    if (!product) throw ApiError.notFound('Product not found');

    res.json({ message: 'Product removed', data: { id: product._id.toString() } });
  }),
);
