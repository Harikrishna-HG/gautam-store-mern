import { Router } from 'express';
import { OrderModel, type OrderStatus } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { placeOrder, restoreStock } from '../services/order.service.js';
import {
  createOrderSchema,
  listOrdersSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  type CreateOrderInput,
} from '../validators/order.validator.js';

/** Narrows a validated string into the schema's status union. */
const toStatus = (value: string): OrderStatus => value as OrderStatus;

export const orderRouter = Router();

// Everything below requires a signed-in customer; orders are never public.
orderRouter.use(requireAuth);

orderRouter.post(
  '/',
  writeLimiter,
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized();

    const order = await placeOrder(req.user.id, req.body as CreateOrderInput);
    res.status(201).json({ data: order });
  }),
);

orderRouter.get(
  '/',
  validate({ query: listOrdersSchema }),
  asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized();

    const { page, limit, status } = req.query as unknown as {
      page: number;
      limit: number;
      status?: string;
    };

    const filter = { user: req.user.id, ...(status ? { status: toStatus(status) } : {}) };

    const [items, total] = await Promise.all([
      OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      OrderModel.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({
      data: items.map((order) => ({ ...order, id: String(order._id) })),
      meta: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    });
  }),
);

orderRouter.get(
  '/:id',
  validate({ params: orderIdParamSchema }),
  asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized();

    const order = await OrderModel.findById(req.params.id).lean();
    if (!order) throw ApiError.notFound('Order not found');

    // A customer may only read their own order; an admin may read any.
    if (String(order.user) !== req.user.id && req.user.role !== 'admin') {
      throw ApiError.forbidden('You cannot view this order');
    }

    res.json({ data: { ...order, id: String(order._id) } });
  }),
);

/** A customer cancelling their own order; admins use the endpoint below. */
orderRouter.post(
  '/:id/cancel',
  writeLimiter,
  validate({ params: orderIdParamSchema }),
  asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized();

    const order = await OrderModel.findById(req.params.id);
    if (!order) throw ApiError.notFound('Order not found');
    if (String(order.user) !== req.user.id)
      throw ApiError.forbidden('You cannot cancel this order');

    // The status check and the update are one atomic operation, so parallel
    // cancel requests cannot each credit the same stock back.
    const cancelled = await OrderModel.findOneAndUpdate(
      { _id: order._id, status: { $in: ['pending', 'paid'] } },
      { $set: { status: 'cancelled', cancelledAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!cancelled) {
      throw ApiError.conflict(
        `An order that is already "${order.status}" can no longer be cancelled`,
        'NOT_CANCELLABLE',
      );
    }

    // Return the reserved stock to the catalogue.
    await restoreStock(cancelled.items);

    res.json({ data: cancelled.toJSON() });
  }),
);

export const adminOrderRouter = Router();

adminOrderRouter.use(requireAdmin);

adminOrderRouter.get(
  '/',
  validate({ query: listOrdersSchema }),
  asyncHandler(async (req, res) => {
    const { page, limit, status } = req.query as unknown as {
      page: number;
      limit: number;
      status?: string;
    };

    const filter = status ? { status: toStatus(status) } : {};

    const [items, total] = await Promise.all([
      OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'username email')
        .lean(),
      OrderModel.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({
      data: items.map((order) => ({ ...order, id: String(order._id) })),
      meta: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    });
  }),
);

adminOrderRouter.patch(
  '/:id/status',
  validate({ params: orderIdParamSchema, body: updateOrderStatusSchema }),
  asyncHandler(async (req, res) => {
    const { status } = req.body as { status: string };

    const order = await OrderModel.findById(req.params.id);
    if (!order) throw ApiError.notFound('Order not found');

    const previousStatus = order.status;
    order.status = toStatus(status);

    if (status === 'delivered') order.deliveredAt = new Date();
    if (status === 'paid' && order.paymentStatus === 'unpaid') {
      order.paymentStatus = 'paid';
      order.paidAt = new Date();
    }
    if (status === 'refunded') order.paymentStatus = 'refunded';
    if (status === 'cancelled') order.cancelledAt = new Date();

    await order.save();

    // Cancelling releases the reserved units, exactly as a customer-side cancel
    // does. Guarding on the previous status means re-saving a cancelled order
    // cannot credit the same stock twice.
    if (status === 'cancelled' && previousStatus !== 'cancelled') {
      await restoreStock(order.items);
    }

    res.json({ data: { ...order.toJSON(), previousStatus } });
  }),
);
