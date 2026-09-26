import type { Product } from '../types';

export const buildProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'product-1',
  title: 'Aurora Wireless Headphones',
  slug: 'aurora-wireless-headphones',
  description: 'Noise cancelling over-ear headphones with 40 hours of playback.',
  price: 199.99,
  discountPercentage: 10,
  rating: 4.6,
  numReviews: 128,
  stock: 12,
  brand: 'Aurora',
  category: { _id: 'category-1', name: 'Audio', slug: 'audio' },
  thumbnail: 'https://cdn.example.com/headphones.jpg',
  images: ['https://cdn.example.com/headphones.jpg', 'https://cdn.example.com/headphones-2.jpg'],
  inStock: true,
  ...overrides,
});
