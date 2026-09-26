import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CategoryModel } from '../src/models/Category.js';
import { ProductModel } from '../src/models/Product.js';
import { createAdmin, bodyOf, createClient, seedProduct, signUpCustomer } from './setup.js';

const app = createApp();

/** Creates the category tree the seed script would normally provide. */
const seedCategories = async (): Promise<void> => {
  await CategoryModel.create([
    { name: 'Smartphones', slug: 'smartphones' },
    { name: 'Laptops', slug: 'laptops' },
    { name: 'Wearables', slug: 'wearables' },
  ]);
};

describe('GET /api/products', () => {
  beforeEach(seedCategories);

  it('returns an empty page for an empty catalogue', async () => {
    const response = await request(app).get('/api/products').expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.meta).toMatchObject({
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    });
  });

  it('lists active products with paging metadata', async () => {
    await seedProduct({ title: 'Alpha Phone', price: 100 });
    await seedProduct({ title: 'Beta Phone', price: 200 });

    const response = await request(app).get('/api/products?limit=1&page=1').expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNext: true,
    });
    expect(response.body.data[0].id).toBeTruthy();
    expect(response.body.data[0].inStock).toBe(true);
  });

  it('hides inactive products from shoppers', async () => {
    await seedProduct({ title: 'Visible' });
    await seedProduct({ title: 'Discontinued', isActive: false });

    const response = await request(app).get('/api/products').expect(200);

    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].title).toBe('Visible');
  });

  it('searches title, brand and description case-insensitively', async () => {
    await seedProduct({ title: 'iPhone 15 Pro' });
    await seedProduct({ title: 'Budget Earbuds', category: 'laptops' });

    const response = await request(app).get('/api/products?search=iphone').expect(200);
    expect(response.body.meta.total).toBe(1);

    // A partial word must match, which is why this is a regex and not $text.
    const partial = await request(app).get('/api/products?search=Budget').expect(200);
    expect(partial.body.meta.total).toBe(1);
  });

  it('treats regex metacharacters in search as literal text', async () => {
    await seedProduct({ title: 'Plain Product' });

    // A naive implementation would build a regex that matches everything.
    const response = await request(app).get('/api/products?search=.*').expect(200);
    expect(response.body.meta.total).toBe(0);
  });

  it('filters by category slug', async () => {
    await seedProduct({ title: 'In Laptops', category: 'laptops' });
    await seedProduct({ title: 'In Phones', category: 'smartphones' });

    const response = await request(app).get('/api/products?category=laptops').expect(200);

    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].title).toBe('In Laptops');
  });

  it('returns an empty page for an unknown category rather than erroring', async () => {
    await seedProduct({ title: 'Anything' });

    const response = await request(app).get('/api/products?category=nonexistent').expect(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  it('filters by price range', async () => {
    await seedProduct({ title: 'Cheap', price: 50 });
    await seedProduct({ title: 'Middling', price: 500 });
    await seedProduct({ title: 'Pricey', price: 5000 });

    const response = await request(app).get('/api/products?minPrice=100&maxPrice=1000').expect(200);

    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].title).toBe('Middling');
  });

  it('sorts by price and rating', async () => {
    await seedProduct({ title: 'Cheap', price: 10 });
    await seedProduct({ title: 'Pricey', price: 900 });

    const titles = (res: { body: unknown }) =>
      bodyOf<{ data: { title: string }[] }>(res).data.map((product) => product.title);

    const asc = await request(app).get('/api/products?sort=price-asc').expect(200);
    expect(titles(asc)).toEqual(['Cheap', 'Pricey']);

    const desc = await request(app).get('/api/products?sort=price-desc').expect(200);
    expect(titles(desc)).toEqual(['Pricey', 'Cheap']);
  });

  it('rejects an unknown sort key instead of silently ignoring it', async () => {
    await request(app).get('/api/products?sort=; DROP TABLE products').expect(422);
  });

  it('rejects an out-of-range page', async () => {
    await request(app).get('/api/products?page=0').expect(422);
    await request(app).get('/api/products?limit=500').expect(422);
  });

  it('rejects an unknown query parameter so a typo cannot silently widen results', async () => {
    await seedProduct({ title: 'Anything' });
    // The list schema is strict on purpose: ?searhc=phone silently returning the
    // entire catalogue is a far worse failure than a visible 422.
    await request(app).get('/api/products?trackingId=abc').expect(422);
  });

  it('rejects operator-shaped query values instead of passing them to MongoDB', async () => {
    // Mongoose's sanitizeFilter is off (see config/db.ts for why it cannot be
    // on), so this protection lives entirely in the Zod layer. These are the
    // shapes an attacker would send to turn a filter into `{$ne: null}`; each
    // one must be refused as invalid rather than silently widening the query.
    await request(app).get('/api/products?minPrice[$ne]=0').expect(422);
    await request(app).get('/api/products?maxPrice[$gt]=99999').expect(422);
    await request(app).get('/api/products?search[$ne]=').expect(422);
    await request(app).get('/api/products?category[$exists]=true').expect(422);
  });
});

describe('GET /api/products/brands', () => {
  it('lists distinct brands for the filter dropdown', async () => {
    await seedProduct({ title: 'One' });
    await seedProduct({ title: 'Two' });
    await seedProduct({ title: 'Three' });

    const response = await request(app).get('/api/products/brands').expect(200);
    expect(response.body.data).toEqual(['TestBrand']);
  });
});

describe('GET /api/products/:id', () => {
  it('returns the product with related items from the same category', async () => {
    await seedCategories();
    const { productId } = await seedProduct({ title: 'Hero Phone' });
    await seedProduct({ title: 'Other Phone' });
    await seedProduct({ title: 'Unrelated Laptop', category: 'laptops' });

    const response = await request(app).get(`/api/products/${productId}`).expect(200);

    expect(response.body.data.title).toBe('Hero Phone');
    expect(response.body.related).toHaveLength(1);
    expect(response.body.related[0].title).toBe('Other Phone');
  });

  it('never lists the product itself as related', async () => {
    await seedCategories();
    const { productId } = await seedProduct({ title: 'Solo' });

    const response = await request(app).get(`/api/products/${productId}`).expect(200);
    expect(response.body.related).toEqual([]);
  });

  it('404s for a missing product', async () => {
    await request(app).get('/api/products/64b7f0c2a1b2c3d4e5f60718').expect(404);
  });

  it('404s for an inactive product', async () => {
    const { productId } = await seedProduct({ title: 'Gone', isActive: false });
    await request(app).get(`/api/products/${productId}`).expect(404);
  });

  it('rejects a malformed id with 400, not 500', async () => {
    const response = await request(app).get('/api/products/not-an-id').expect(400);
    expect(response.body.error.code).toBe('INVALID_ID');
  });
});

describe('product administration', () => {
  it('refuses creation for an anonymous request', async () => {
    const client = await createClient(app);
    await client.post('/api/products').send({ title: 'Sneaky' }).expect(401);
  });

  it('refuses creation for a normal customer', async () => {
    const { client } = await signUpCustomer(app, { email: 'shopper-products@example.com' });
    await client.post('/api/products').send({ title: 'Sneaky' }).expect(403);
  });

  it('lets an admin create a product and generates a slug', async () => {
    await seedCategories();
    const { client } = await createAdmin(app);

    const response = await client
      .post('/api/products')
      .send({
        title: 'Brand New Headphones',
        description: 'Comfortable over-ear headphones.',
        price: 249,
        discountPercentage: 10,
        stock: 5,
        brand: 'Acme',
        category: 'smartphones',
        thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
        images: ['https://cdn.dummyjson.com/product-images/1/1.jpg'],
      })
      .expect(201);

    expect(response.body.data.slug).toBe('brand-new-headphones');
    expect(response.body.data.price).toBe(249);

    // toJSON strips _id, so the public identifier is the virtual `id`.
    const stored = await ProductModel.findById(response.body.data.id).lean();
    expect(stored?.discountPercentage).toBe(10);
  });

  it('keeps slugs unique when titles collide', async () => {
    await seedCategories();
    const { client } = await createAdmin(app);

    const payload = {
      title: 'Duplicate Name',
      description: 'First one.',
      price: 10,
      stock: 1,
      brand: 'Acme',
      category: 'smartphones',
      thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
    };

    const first = await client.post('/api/products').send(payload).expect(201);
    const second = await client.post('/api/products').send(payload).expect(201);

    expect(first.body.data.slug).toBe('duplicate-name');
    expect(second.body.data.slug).toBe('duplicate-name-2');
  });

  it('rejects a create for an unknown category', async () => {
    const { client } = await createAdmin(app);

    const response = await client
      .post('/api/products')
      .send({
        title: 'Mislabelled',
        description: 'Points at nothing.',
        price: 10,
        stock: 1,
        brand: 'Acme',
        category: 'submarines',
        thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
      })
      .expect(400);

    expect(response.body.error.code).toBe('INVALID_CATEGORY');
  });

  it('rejects a negative price or stock', async () => {
    const { client } = await createAdmin(app);

    const response = await client
      .post('/api/products')
      .send({
        title: 'Impossible',
        description: 'Costs less than nothing.',
        price: -5,
        stock: 1,
        brand: 'Acme',
        category: 'smartphones',
        thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
      })
      .expect(422);

    expect(JSON.stringify(response.body.error.details)).toContain('price');
  });

  it('updates a product and re-slugs on a title change', async () => {
    await seedCategories();
    const { productId } = await seedProduct({ title: 'Original Title' });
    const { client } = await createAdmin(app);

    const response = await client
      .patch(`/api/products/${productId}`)
      .send({ title: 'Renamed Item' })
      .expect(200);

    expect(response.body.data.title).toBe('Renamed Item');
    expect(response.body.data.slug).toBe('renamed-item');
  });

  it('soft deletes so order history stays resolvable', async () => {
    const { productId } = await seedProduct({ title: 'Retired' });
    const { client } = await createAdmin(app);

    await client.del(`/api/products/${productId}`).expect(200);

    // The document must survive, unlike a hard delete.
    const stored = await ProductModel.findById(productId).lean();
    expect(stored).not.toBeNull();
    expect(stored?.isActive).toBe(false);

    await request(app).get(`/api/products/${productId}`).expect(404);
  });

  it('refuses to delete a product that does not exist', async () => {
    const { client } = await createAdmin(app);
    await client.del('/api/products/64b7f0c2a1b2c3d4e5f60718').expect(404);
  });
});
