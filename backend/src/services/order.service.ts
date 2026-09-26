import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import { OrderModel, type Order } from '../models/Order.js';
import { ProductModel } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { PRICING, calculateTotals } from '../config/pricing.js';
import { logger } from '../config/logger.js';
import type { CreateOrderInput } from '../validators/order.validator.js';

/** Human-friendly, sortable, collision-resistant order reference. */
const generateOrderNumber = (): string => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `GS-${date}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

/** Returns reserved units to the catalogue. Used on cancellation and rollback. */
export const restoreStock = async (
  items: { product: Types.ObjectId | string; quantity: number }[],
): Promise<void> => {
  if (items.length === 0) return;

  await ProductModel.bulkWrite(
    items.map((item) => ({
      updateOne: {
        filter: { _id: item.product },
        update: { $inc: { stock: item.quantity } },
      },
    })),
  );
};

export const placeOrder = async (userId: string, input: CreateOrderInput): Promise<Order> => {
  // Collapse duplicate product lines so one product cannot be split across rows.
  const requested = new Map<string, number>();
  for (const item of input.items) {
    requested.set(item.productId, (requested.get(item.productId) ?? 0) + item.quantity);
  }

  const productIds = [...requested.keys()];
  const products = await ProductModel.find({ _id: { $in: productIds }, isActive: true }).lean();

  const byId = new Map(products.map((product) => [String(product._id), product]));

  // Prices are read from the database, never from the request, so a client
  // cannot dictate what it is charged.
  const lines = productIds.map((productId) => {
    const product = byId.get(productId);
    if (!product) {
      throw ApiError.badRequest(
        `Product ${productId} is no longer available`,
        'PRODUCT_UNAVAILABLE',
      );
    }

    const quantity = requested.get(productId)!;
    if (product.stock < quantity) {
      throw ApiError.conflict(
        `Only ${product.stock} of "${product.title}" left in stock`,
        'INSUFFICIENT_STOCK',
        { productId, available: product.stock },
      );
    }

    return {
      productId,
      title: product.title,
      price: product.price,
      quantity,
      discountPercentage: product.discountPercentage,
    };
  });

  const totals = calculateTotals(lines);

  // Reserve stock with conditional updates. Matching on `stock: { $gte: qty }`
  // makes the check and the decrement a single atomic operation, so two
  // concurrent checkouts cannot both claim the last unit.
  //
  // The updates are issued one at a time on purpose. A single bulkWrite only
  // reports how many operations matched, not *which* ones, so a partial failure
  // could not be rolled back precisely and would permanently leak inventory.
  const reserved: typeof lines = [];

  try {
    for (const line of lines) {
      const result = await ProductModel.updateOne(
        { _id: line.productId, stock: { $gte: line.quantity } },
        { $inc: { stock: -line.quantity } },
      );

      if (result.matchedCount === 1) {
        reserved.push(line);
      }
    }

    if (reserved.length !== lines.length) {
      throw ApiError.conflict(
        'Some items sold out while you were checking out. Please review your cart.',
        'INSUFFICIENT_STOCK',
      );
    }

    const order = await OrderModel.create({
      orderNumber: generateOrderNumber(),
      user: userId,
      items: lines.map((line) => ({
        product: line.productId,
        title: line.title,
        price: line.price,
        quantity: line.quantity,
      })),
      shippingAddress: input.shippingAddress,
      notes: input.notes,
      currency: PRICING.currency,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: totals.shippingFee,
      tax: totals.tax,
      total: totals.total,
      status: 'pending',
      paymentStatus: 'unpaid',
    });

    logger.info({ orderId: order._id.toString(), userId, total: totals.total }, 'Order placed');
    return order.toJSON();
  } catch (error) {
    // Never leave stock reserved for an order that failed to persist. Only the
    // lines that were actually decremented are given back.
    await restoreStock(
      reserved.map((line) => ({ product: line.productId, quantity: line.quantity })),
    );
    throw error;
  }
};
