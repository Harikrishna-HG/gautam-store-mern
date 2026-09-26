import { Router } from 'express';
import type mongoose from 'mongoose';
import { CategoryModel } from '../models/Category.js';
import { ProductModel } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';

export const categoryRouter = Router();

const categoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).default(''),
    image: z.string().url().or(z.literal('')).default(''),
    isFeatured: z.boolean().default(false),
    displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  })
  .strict();

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Public listing with a live product count so the nav can show real totals. */
categoryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await CategoryModel.find().sort({ displayOrder: 1, name: 1 }).lean();
    const counts = await ProductModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    const countByCategory = new Map(counts.map((entry) => [String(entry._id), entry.count]));

    res.json({
      data: categories.map((category) => ({
        ...category,
        id: String(category._id),
        productCount: countByCategory.get(String(category._id)) ?? 0,
      })),
    });
  }),
);

categoryRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const category = await CategoryModel.findOne({ slug: req.params.slug }).lean();
    if (!category) throw ApiError.notFound('Category not found');

    res.json({ data: { ...category, id: String(category._id) } });
  }),
);

categoryRouter.post(
  '/',
  requireAdmin,
  validate({ body: categoryBodySchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof categoryBodySchema>;
    const slug = slugify(body.name);
    if (!slug)
      throw ApiError.badRequest('Category name must contain letters or numbers', 'INVALID_SLUG');

    const category = await CategoryModel.create({ ...body, slug });
    res.status(201).json({ data: category.toJSON() });
  }),
);
