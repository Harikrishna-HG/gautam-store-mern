import { z } from 'zod';

export const MAX_ITEMS_PER_ORDER = 50;
export const MAX_QUANTITY_PER_ITEM = 20;

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

export const cartItemSchema = z
  .object({
    productId: objectId,
    quantity: z.coerce
      .number()
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_QUANTITY_PER_ITEM, `You can order at most ${MAX_QUANTITY_PER_ITEM} of one item`),
  })
  .strict();

export const shippingAddressSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    phone: z
      .string()
      .trim()
      .min(6, 'A valid phone number is required')
      .max(32)
      .regex(/^[0-9+\-\s()]+$/, 'Phone number contains invalid characters'),
    addressLine1: z.string().trim().min(5, 'Address is required').max(200),
    addressLine2: z.string().trim().max(200).default(''),
    city: z.string().trim().min(2, 'City is required').max(80),
    state: z.string().trim().max(80).default(''),
    postalCode: z.string().trim().min(3, 'Postal code is required').max(20),
    country: z.string().trim().min(2, 'Country is required').max(80),
  })
  .strict();

export const createOrderSchema = z
  .object({
    items: z
      .array(cartItemSchema)
      .min(1, 'Your cart is empty')
      .max(MAX_ITEMS_PER_ORDER, `You can order at most ${MAX_ITEMS_PER_ORDER} different items`),
    shippingAddress: shippingAddressSchema,
    notes: z.string().trim().max(500).default(''),
  })
  .strict();

export const listOrdersSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded']).optional(),
  })
  .strict();

export const orderIdParamSchema = z.object({ id: objectId }).strict();

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded']),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;
