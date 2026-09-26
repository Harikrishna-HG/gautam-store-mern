import { z } from 'zod';

const toInt = z.coerce.number().int();

export const MAX_PAGE_SIZE = 60;

export const paginationSchema = z
  .object({
    page: toInt.min(1).default(1),
    limit: toInt.min(1).max(MAX_PAGE_SIZE).default(20),
  })
  .strict();

export const productSortSchema = z.enum(['newest', 'price-asc', 'price-desc', 'rating', 'name']);

export const listProductsSchema = paginationSchema
  .extend({
    category: z.string().trim().min(1).max(80).optional(),
    brand: z.string().trim().min(1).max(80).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    inStock: z
      .union([z.boolean(), z.string()])
      .transform((v) => v === true || v === 'true')
      .default(false),
    sort: productSortSchema.default('newest'),
  })
  .strict()
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    {
      message: 'minPrice cannot be greater than maxPrice',
      path: ['minPrice'],
    },
  );

export const productIdParamSchema = z.object({ id: z.string().min(1) }).strict();

export const createProductSchema = z
  .object({
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
    price: z.coerce.number().min(0).max(1_000_000),
    discountPercentage: z.coerce.number().min(0).max(99).default(0),
    rating: z.coerce.number().min(0).max(5).default(0),
    numReviews: z.coerce.number().int().min(0).default(0),
    stock: z.coerce.number().int().min(0).max(1_000_000),
    brand: z.string().trim().max(80).default(''),
    category: z.string().trim().min(1, 'A category is required'),
    thumbnail: z.string().url('Thumbnail must be a valid URL'),
    images: z.array(z.string().url()).max(10).default([]),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateProductSchema = createProductSchema
  .partial()
  .extend({ title: createProductSchema.shape.title.optional() })
  .strict();

export type ListProductsQuery = z.infer<typeof listProductsSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
