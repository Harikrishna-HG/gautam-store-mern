/** Shapes returned by the API. Kept in one place so a page never guesses. */

export type UserRole = 'customer' | 'admin';

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface CategoryRef {
  _id: string;
  name: string;
  slug: string;
}

export interface Category extends CategoryRef {
  description?: string;
  image?: string;
  productCount?: number;
  displayOrder?: number;
  isFeatured?: boolean;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  discountPercentage: number;
  rating: number;
  numReviews?: number;
  stock: number;
  brand: string;
  category: CategoryRef;
  thumbnail: string;
  images: string[];
  isActive?: boolean;
  inStock: boolean;
  createdAt?: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded' | 'failed';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItem {
  product: string;
  title: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  user: string | { _id: string; username: string; email: string };
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  notes?: string;
  currency: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  paidAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
}

export interface ProductQuery {
  page?: number;
  limit?: number;
  category?: string;
  brand?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'rating' | 'name';
}

export const MAX_QUANTITY_PER_ITEM = 20;
