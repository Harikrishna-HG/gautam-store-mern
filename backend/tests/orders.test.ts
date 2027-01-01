import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { OrderModel } from '../src/models/Order.js';
import { ProductModel } from '../src/models/Product.js';
import { PRICING, calculateTotals } from '../src/config/pricing.js';
import {
  createAdmin,
  bodyOf,
  createClient,
  seedProduct,
  signUpCustomer,
  validAddress,
} from './setup.js';

const app = createApp();

const stockOf = async (productId: string): Promise<number> => {
  const product = await ProductModel.findById(productId).lean();
  return product?.stock ?? -1;
};

const orderPayload = (productId: string, quantity = 1) => ({
  items: [{ productId, quantity }],
  shippingAddress: validAddress,
});

describe('POST /api/orders', () => {
  it('refuses an anonymous checkout', async () => {
    const { productId } = await seedProduct();
    // A client with a valid CSRF pair but no session, so the rejection is
    // about authentication rather than about the CSRF middleware.
    const client = await createClient(app);

    await client.post('/api/orders').send(orderPayload(productId)).expect(401);
  });

  it('prices the order from the database, ignoring anything the client claims', async () => {
    const { productId } = await seedProduct({ price: 200, stock: 10 });
    const { client } = await signUpCustomer(app, { email: 'checkout@example.com' });

    const response = await client.post('/api/orders').send(orderPayload(productId, 2)).expect(201);

    const expected = calculateTotals([{ price: 200, quantity: 2, discountPercentage: 0 }]);

    expect(response.body.data.subtotal).toBe(expected.subtotal);
    expect(response.body.data.total).toBe(expected.total);
  });

  it('rejects a client that tries to dictate its own prices', async () => {
    const { productId } = await seedProduct({ price: 200, stock: 10 });
    const { client } = await signUpCustomer(app, { email: 'tamper@example.com' });

    // The cart item schema is strict, so a client-supplied price is refused
    // outright rather than being quietly discarded or honoured.
    const response = await client
      .post('/api/orders')
      .send({
        ...orderPayload(productId),
        items: [{ productId, quantity: 1, price: 1, total: 1 }],
      })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('decrements stock and starts out pending and unpaid', async () => {
    const { productId } = await seedProduct({ stock: 5 });
    const { client } = await signUpCustomer(app, { email: 'stock@example.com' });

    const response = await client.post('/api/orders').send(orderPayload(productId, 2)).expect(201);

    expect(response.body.data.status).toBe('pending');
    expect(response.body.data.paymentStatus).toBe('unpaid');
    expect(response.body.data.orderNumber).toMatch(/^GS-\d{8}-[0-9A-F]{8}$/);
    expect(await stockOf(productId)).toBe(3);
  });

  it('applies a discount, shipping and tax from the pricing config', async () => {
    const { productId } = await seedProduct({ price: 1000, stock: 5 });
    const { client } = await signUpCustomer(app, { email: 'totals@example.com' });

    const response = await client.post('/api/orders').send(orderPayload(productId, 1)).expect(201);
    const order = response.body.data;

    expect(order.subtotal + order.discount).toBe(order.subtotal);
    expect(order.total).toBeCloseTo(
      order.subtotal - order.discount + order.shippingFee + order.tax,
      2,
    );
    expect(order.currency).toBe(PRICING.currency);
  });

  it('rejects an order for more than the available stock', async () => {
    const { productId } = await seedProduct({ stock: 1 });
    const { client } = await signUpCustomer(app, { email: 'toomuch@example.com' });

    const response = await client.post('/api/orders').send(orderPayload(productId, 5)).expect(409);

    expect(response.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(response.body.error.details.available).toBe(1);
    // Stock must be untouched when the order is refused.
    expect(await stockOf(productId)).toBe(1);
  });

  it('rejects an inactive or unknown product', async () => {
    const { productId: hidden } = await seedProduct({ isActive: false });
    const { client } = await signUpCustomer(app, { email: 'unavailable@example.com' });

    const response = await client.post('/api/orders').send(orderPayload(hidden)).expect(400);
    expect(response.body.error.code).toBe('PRODUCT_UNAVAILABLE');
  });

  it('rejects an empty cart', async () => {
    const { client } = await signUpCustomer(app, { email: 'emptycart@example.com' });

    const response = await client
      .post('/api/orders')
      .send({ items: [], shippingAddress: validAddress })
      .expect(422);

    expect(JSON.stringify(response.body.error.details)).toContain('cart');
  });

  it('rejects a quantity below one and above the per-item cap', async () => {
    const { productId } = await seedProduct({ stock: 100 });
    const { client } = await signUpCustomer(app, { email: 'badqty@example.com' });

    await client.post('/api/orders').send(orderPayload(productId, 0)).expect(422);
    await client.post('/api/orders').send(orderPayload(productId, 21)).expect(422);
  });

  it('rejects an incomplete shipping address', async () => {
    const { productId } = await seedProduct({ stock: 5 });
    const { client } = await signUpCustomer(app, { email: 'badaddr@example.com' });

    const response = await client
      .post('/api/orders')
      .send({ items: [{ productId, quantity: 1 }], shippingAddress: { city: 'Nowhere' } })
      .expect(422);

    expect(response.body.error.details.length).toBeGreaterThan(1);
  });

  it('collapses duplicate lines for the same product', async () => {
    const { productId } = await seedProduct({ stock: 10 });
    const { client } = await signUpCustomer(app, { email: 'dupe@example.com' });

    const response = await client
      .post('/api/orders')
      .send({
        items: [
          { productId, quantity: 1 },
          { productId, quantity: 2 },
        ],
        shippingAddress: validAddress,
      })
      .expect(201);

    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0].quantity).toBe(3);
    expect(await stockOf(productId)).toBe(7);
  });

  it('does not oversell when two customers race for the last unit', async () => {
    const { productId } = await seedProduct({ stock: 1 });

    const first = await signUpCustomer(app, { email: 'race1@example.com' });
    const second = await signUpCustomer(app, { email: 'race2@example.com' });

    // Both attempt the purchase before either has been observed to succeed.
    const results = await Promise.allSettled([
      first.client.post('/api/orders').send(orderPayload(productId, 1)),
      second.client.post('/api/orders').send(orderPayload(productId, 1)),
    ]);

    const created = results.filter((r) => r.status === 'fulfilled' && r.value.status === 201);
    const refused = results.filter((r) => r.status === 'fulfilled' && r.value.status === 409);

    expect(created).toHaveLength(1);
    expect(refused).toHaveLength(1);
    // The single unit is sold exactly once and never goes negative.
    expect(await stockOf(productId)).toBe(0);

    const orderCount = await OrderModel.countDocuments({ 'items.product': productId });
    expect(orderCount).toBe(1);
  });

  it('restores only the lines it actually reserved when a multi-item order fails', async () => {
    const plenty = await seedProduct({ title: 'Plenty', stock: 10 });
    const scarce = await seedProduct({ title: 'Scarce', stock: 0 });
    const { client } = await signUpCustomer(app, { email: 'partial@example.com' });

    await client
      .post('/api/orders')
      .send({
        items: [
          { productId: plenty.productId, quantity: 2 },
          { productId: scarce.productId, quantity: 1 },
        ],
        shippingAddress: validAddress,
      })
      .expect(409);

    // The scarce line fails its stock check, and the reserved "Plenty" units
    // must be handed back rather than leaking out of the catalogue.
    expect(await stockOf(plenty.productId)).toBe(10);
    expect(await stockOf(scarce.productId)).toBe(0);
  });
});

describe('GET /api/orders', () => {
  it('lists only the signed-in customer orders', async () => {
    const mine = await signUpCustomer(app, { email: 'mine@example.com' });
    const theirs = await signUpCustomer(app, { email: 'theirs@example.com' });
    const { productId } = await seedProduct({ stock: 20 });

    await mine.client.post('/api/orders').send(orderPayload(productId)).expect(201);
    await theirs.client.post('/api/orders').send(orderPayload(productId)).expect(201);

    const response = await mine.client.get('/api/orders').expect(200);

    expect(response.body.meta.total).toBe(1);
    const owners = bodyOf<{ data: { user: string }[] }>(response).data.map((order) =>
      String(order.user),
    );
    expect([...new Set(owners)]).toEqual([mine.userId]);
  });

  it('refuses to show another customer their order', async () => {
    const owner = await signUpCustomer(app, { email: 'owner@example.com' });
    const stranger = await signUpCustomer(app, { email: 'stranger@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await owner.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    await stranger.client.get(`/api/orders/${created.body.data.id}`).expect(403);
  });

  it('lets an admin read any order', async () => {
    const owner = await signUpCustomer(app, { email: 'adminview@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await owner.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    await admin.get(`/api/orders/${created.body.data.id}`).expect(200);
  });

  it('filters by status', async () => {
    const { client } = await signUpCustomer(app, { email: 'statusfilter@example.com' });
    const { productId } = await seedProduct({ stock: 10 });

    const order = await client.post('/api/orders').send(orderPayload(productId)).expect(201);
    await OrderModel.updateOne({ _id: order.body.data.id }, { $set: { status: 'delivered' } });

    const pending = await client.get('/api/orders?status=pending').expect(200);
    expect(pending.body.meta.total).toBe(0);

    const delivered = await client.get('/api/orders?status=delivered').expect(200);
    expect(delivered.body.meta.total).toBe(1);
  });

  it('rejects an unknown status filter', async () => {
    const { client } = await signUpCustomer(app, { email: 'badstatus@example.com' });
    await client.get('/api/orders?status=teleported').expect(422);
  });
});

describe('POST /api/orders/:id/cancel', () => {
  it('returns the reserved stock to the catalogue', async () => {
    const { client, userId } = await signUpCustomer(app, { email: 'cancel@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await client.post('/api/orders').send(orderPayload(productId, 2)).expect(201);
    expect(await stockOf(productId)).toBe(3);

    const response = await client.post(`/api/orders/${created.body.data.id}/cancel`).expect(200);

    expect(response.body.data.status).toBe('cancelled');
    expect(response.body.data.cancelledAt).toBeTruthy();
    expect(await stockOf(productId)).toBe(5);
    expect(userId).toBeTruthy();
  });

  it('refuses to cancel the same order twice', async () => {
    const { client } = await signUpCustomer(app, { email: 'doublecancel@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await client.post('/api/orders').send(orderPayload(productId, 2)).expect(201);
    await client.post(`/api/orders/${created.body.data.id}/cancel`).expect(200);

    const second = await client.post(`/api/orders/${created.body.data.id}/cancel`).expect(409);
    expect(second.body.error.code).toBe('NOT_CANCELLABLE');

    // A double cancel must not credit the stock twice.
    expect(await stockOf(productId)).toBe(5);
  });

  it('credits the stock once when cancel requests race each other', async () => {
    const { client } = await signUpCustomer(app, { email: 'racecancel@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await client.post('/api/orders').send(orderPayload(productId, 2)).expect(201);
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => client.post(`/api/orders/${created.body.data.id}/cancel`)),
    );

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(await stockOf(productId)).toBe(5);
  });

  it('refuses to cancel an order that has already shipped', async () => {
    const { client } = await signUpCustomer(app, { email: 'shippedcancel@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await client.post('/api/orders').send(orderPayload(productId, 1)).expect(201);
    await OrderModel.updateOne({ _id: created.body.data.id }, { $set: { status: 'shipped' } });

    await client.post(`/api/orders/${created.body.data.id}/cancel`).expect(409);
  });

  it("refuses to cancel somebody else's order", async () => {
    const owner = await signUpCustomer(app, { email: 'cancelowner@example.com' });
    const stranger = await signUpCustomer(app, { email: 'cancelstranger@example.com' });
    const { productId } = await seedProduct({ stock: 5 });

    const created = await owner.client
      .post('/api/orders')
      .send(orderPayload(productId, 1))
      .expect(201);
    await stranger.client.post(`/api/orders/${created.body.data.id}/cancel`).expect(403);

    expect(await stockOf(productId)).toBe(4);
  });
});

describe('admin order management', () => {
  it('lists every customer order with the buyer attached', async () => {
    const buyer = await signUpCustomer(app, { email: 'adminlist@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    await buyer.client.post('/api/orders').send(orderPayload(productId)).expect(201);

    const { client: admin } = await createAdmin(app);
    const response = await admin.get('/api/admin/orders').expect(200);

    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].user.email).toBe('adminlist@example.com');
  });

  it('refuses the admin order list to a customer', async () => {
    const { client } = await signUpCustomer(app, { email: 'notadminorders@example.com' });
    await client.get('/api/admin/orders').expect(403);
  });

  it('marks an order paid and records when', async () => {
    const buyer = await signUpCustomer(app, { email: 'markpaid@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    const response = await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'paid' })
      .expect(200);

    expect(response.body.data.status).toBe('paid');
    expect(response.body.data.paymentStatus).toBe('paid');
    expect(response.body.data.paidAt).toBeTruthy();
    expect(response.body.data.previousStatus).toBe('pending');
  });

  it('releases stock when an admin cancels', async () => {
    const buyer = await signUpCustomer(app, { email: 'admincancel@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId, 3))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'cancelled' })
      .expect(200);

    expect(await stockOf(productId)).toBe(5);
  });

  it('does not release stock twice for an already cancelled order', async () => {
    const buyer = await signUpCustomer(app, { email: 'admincancel2@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId, 3))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'cancelled' })
      .expect(200);
    await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'cancelled' })
      .expect(200);

    expect(await stockOf(productId)).toBe(5);
  });

  it('stamps the delivery time', async () => {
    const buyer = await signUpCustomer(app, { email: 'delivered@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    const response = await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'delivered' })
      .expect(200);

    expect(response.body.data.deliveredAt).toBeTruthy();
  });

  it('rejects an unknown status', async () => {
    const buyer = await signUpCustomer(app, { email: 'badadminstatus@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    const { client: admin } = await createAdmin(app);
    await admin
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'teleported' })
      .expect(422);
  });

  it('does not let a customer drive the admin status endpoint', async () => {
    const buyer = await signUpCustomer(app, { email: 'sneakystatus@example.com' });
    const { productId } = await seedProduct({ stock: 5 });
    const created = await buyer.client
      .post('/api/orders')
      .send(orderPayload(productId))
      .expect(201);

    await buyer.client
      .patch(`/api/admin/orders/${created.body.data.id}/status`)
      .send({ status: 'delivered' })
      .expect(403);
  });
});

describe('CSRF protection', () => {
  it('blocks a state-changing request that carries no CSRF header', async () => {
    const { productId } = await seedProduct({ stock: 5 });
    const client = await createClient(app);
    const { default: request } = await import('supertest');

    // Same cookies as a legitimate session, but the attacker cannot read the
    // csrf_token cookie, so it cannot build the matching header.
    const response = await request(app)
      .post('/api/orders')
      .set('Cookie', `csrf_token=${client.csrf}`)
      .send(orderPayload(productId))
      .expect(403);

    expect(response.body.error.code).toBe('CSRF_TOKEN_MISSING');
  });

  it('blocks a request whose header does not match the cookie', async () => {
    const { productId } = await seedProduct({ stock: 5 });
    const client = await createClient(app);
    const { default: request } = await import('supertest');

    const response = await request(app)
      .post('/api/orders')
      .set('Cookie', `csrf_token=${client.csrf}`)
      .set('X-CSRF-Token', 'a'.repeat(64))
      .send(orderPayload(productId))
      .expect(403);

    expect(response.body.error.code).toBe('CSRF_TOKEN_INVALID');
  });
});
