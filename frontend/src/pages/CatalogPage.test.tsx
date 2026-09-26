import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogPage } from './CatalogPage';
import { CartProvider } from '../context/CartContext';
import { ToastProvider } from '../context/ToastContext';
import { buildProduct } from '../test/factories';
import type { Paginated, Product, ProductQuery } from '../types';

const products = [buildProduct(), buildProduct({ id: 'product-2', title: 'Nimbus Smart Watch' })];

const list = vi.fn<(query: ProductQuery, signal?: AbortSignal) => Promise<Paginated<Product>>>();

vi.mock('../lib/endpoints', () => ({
  productApi: {
    list: (query: ProductQuery, signal?: AbortSignal) => list(query, signal),
    brands: async () => ({ data: ['Aurora', 'Nimbus'] }),
  },
  categoryApi: {
    list: async () => ({
      data: [
        { _id: 'category-1', name: 'Audio', slug: 'audio' },
        { _id: 'category-2', name: 'Wearables', slug: 'wearables' },
      ],
    }),
  },
}));

/** Renders the current query string so URL-driven state is observable. */
const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="search">{location.search}</div>;
};

const renderCatalog = (route = '/shop') =>
  render(
    <MemoryRouter
      initialEntries={[route]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <LocationProbe />
      <ToastProvider>
        <CartProvider>
          <CatalogPage />
        </CartProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

describe('CatalogPage', () => {
  beforeEach(() => {
    list.mockReset();
    list.mockResolvedValue({
      data: products,
      meta: { page: 1, limit: 24, total: 2, totalPages: 1, hasNext: false, hasPrev: false },
    });
  });

  it('requests the products and renders them', async () => {
    renderCatalog();

    expect(await screen.findByText('Aurora Wireless Headphones')).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 24, sort: 'newest' }),
      expect.anything(),
    );
  });

  it('stores the sort order in the URL so the view can be shared', async () => {
    const user = userEvent.setup();
    renderCatalog();

    await screen.findByText('Aurora Wireless Headphones');
    await user.selectOptions(screen.getByLabelText('Sort by'), 'price-asc');

    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent('sort=price-asc'));
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ sort: 'price-asc' }),
      expect.anything(),
    );
  });

  it('filters by the category taken from the URL', async () => {
    renderCatalog('/shop?category=audio');

    await screen.findByText('Aurora Wireless Headphones');
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'audio' }),
      expect.anything(),
    );
  });

  it('shows an empty state when nothing matches', async () => {
    list.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 24, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });

    renderCatalog('/shop?search=nothing');

    expect(await screen.findByText('No products match your filters')).toBeInTheDocument();
  });

  it('resets to the first page when a filter changes', async () => {
    const user = userEvent.setup();
    renderCatalog('/shop?page=3');

    await screen.findByText('Aurora Wireless Headphones');
    await user.click(screen.getByRole('button', { name: 'Audio' }));

    await waitFor(() => expect(screen.getByTestId('search')).not.toHaveTextContent('page=3'));
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, category: 'audio' }),
      expect.anything(),
    );
  });
});
