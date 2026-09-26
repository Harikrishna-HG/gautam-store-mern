import type {
  Category,
  Order,
  Paginated,
  Product,
  ProductQuery,
  ShippingAddress,
  User,
} from '../types';
import { api } from './api';

interface AuthResponse {
  user: User;
  csrfToken: string;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
}

export const authApi = {
  register: (input: RegisterInput) => api.post<AuthResponse>('/api/auth/register', input),

  login: (usernameOrEmail: string, password: string) =>
    api.post<AuthResponse>('/api/auth/login', { usernameOrEmail, password }),

  logout: () => api.post<{ message: string }>('/api/auth/logout'),

  me: () => api.get<{ user: User }>('/api/auth/me'),

  updateProfile: (input: Partial<Pick<User, 'username' | 'email'>>) =>
    api.patch<{ user: User }>('/api/auth/me', input),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ message: string }>('/api/auth/change-password', { currentPassword, newPassword }),
};

export const productApi = {
  list: (query: ProductQuery, signal?: AbortSignal) =>
    api.get<Paginated<Product>>('/api/products', { ...query }, signal),

  detail: (id: string, signal?: AbortSignal) =>
    api.get<{ data: Product; related: Product[] }>(`/api/products/${id}`, undefined, signal),

  brands: () => api.get<{ data: string[] }>('/api/products/brands'),

  create: (input: Record<string, unknown>) => api.post<{ data: Product }>('/api/products', input),

  update: (id: string, input: Record<string, unknown>) =>
    api.patch<{ data: Product }>(`/api/products/${id}`, input),

  remove: (id: string) => api.delete<{ message: string }>(`/api/products/${id}`),
};

export const categoryApi = {
  list: () => api.get<{ data: Category[] }>('/api/categories'),
};

export interface CreateOrderInput {
  items: { productId: string; quantity: number }[];
  shippingAddress: ShippingAddress;
  notes?: string;
}

export const orderApi = {
  create: (input: CreateOrderInput) => api.post<{ data: Order }>('/api/orders', input),

  list: (query: { page?: number; status?: string } = {}, signal?: AbortSignal) =>
    api.get<Paginated<Order>>('/api/orders', { ...query }, signal),

  detail: (id: string) => api.get<{ data: Order }>(`/api/orders/${id}`),

  cancel: (id: string) => api.post<{ data: Order }>(`/api/orders/${id}/cancel`),
};

export const adminOrderApi = {
  list: (query: { page?: number; status?: string } = {}, signal?: AbortSignal) =>
    api.get<Paginated<Order>>('/api/admin/orders', { ...query }, signal),

  setStatus: (id: string, status: string) =>
    api.patch<{ data: Order }>(`/api/admin/orders/${id}/status`, { status }),
};
