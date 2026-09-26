import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProductCard } from './ProductCard';
import { CartProvider, useCart } from '../../context/CartContext';
import { ToastProvider } from '../../context/ToastContext';
import { buildProduct } from '../../test/factories';
import { MAX_QUANTITY_PER_ITEM } from '../../types';

const renderCard = (product = buildProduct()) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <CartProvider>
          <ProductCard product={product} />
        </CartProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

describe('ProductCard', () => {
  it('links to the product page and shows the discounted price', () => {
    renderCard();

    const links = screen.getAllByRole('link', { name: /aurora wireless headphones/i });
    expect(links[0]).toHaveAttribute('href', '/product/product-1');
    // $199.99 less 10% is $179.99, with the original struck through.
    expect(screen.getByText('$179.99')).toBeInTheDocument();
    expect(screen.getByText('$199.99')).toBeInTheDocument();
  });

  it('adds the product to the cart and announces it', async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(screen.getByRole('button', { name: 'Add to cart' }));

    expect(
      await screen.findByText('Aurora Wireless Headphones added to your cart'),
    ).toBeInTheDocument();
  });

  it('disables the button and badges the card for an out-of-stock product', () => {
    renderCard(buildProduct({ stock: 0, inStock: false }));

    expect(screen.getByRole('button', { name: 'Out of stock' })).toBeDisabled();
    // The badge over the image and the button label both say it, so the
    // getByText assertion is scoped to the badge.
    expect(screen.getAllByText('Out of stock')).toHaveLength(2);
  });
});

const CartProbe = () => {
  const { lines, itemCount, setQuantity, add, isOpen } = useCart();
  return (
    <div>
      <span data-testid="count">{itemCount}</span>
      <span data-testid="quantity">{lines[0]?.quantity ?? 0}</span>
      <span data-testid="open">{String(isOpen)}</span>
      <button type="button" onClick={() => add(buildProduct(), 30)}>
        add many
      </button>
      <button type="button" onClick={() => setQuantity('product-1', MAX_QUANTITY_PER_ITEM + 5)}>
        max out
      </button>
      <button type="button" onClick={() => setQuantity('product-1', 0)}>
        drop
      </button>
    </div>
  );
};

describe('CartContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('caps a quantity at the per-item maximum', () => {
    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );

    act(() => {
      screen.getByRole('button', { name: 'add many' }).click();
    });
    expect(screen.getByTestId('quantity')).toHaveTextContent(String(MAX_QUANTITY_PER_ITEM));

    act(() => {
      screen.getByRole('button', { name: 'max out' }).click();
    });
    expect(screen.getByTestId('quantity')).toHaveTextContent(String(MAX_QUANTITY_PER_ITEM));
  });

  it('removes a line when the quantity reaches zero', () => {
    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );

    act(() => {
      screen.getByRole('button', { name: 'add many' }).click();
    });
    expect(screen.getByTestId('count')).toHaveTextContent(String(MAX_QUANTITY_PER_ITEM));

    act(() => {
      screen.getByRole('button', { name: 'drop' }).click();
    });
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    expect(screen.getByTestId('quantity')).toHaveTextContent('0');
  });

  it('persists lines to localStorage and restores them', () => {
    const { unmount } = render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );

    act(() => {
      screen.getByRole('button', { name: 'add many' }).click();
    });
    unmount();

    expect(JSON.parse(window.localStorage.getItem('gautam-store.cart.v1') ?? '[]')).toHaveLength(1);

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );
    expect(screen.getByTestId('count')).toHaveTextContent(String(MAX_QUANTITY_PER_ITEM));
  });

  it('ignores corrupt stored cart data instead of crashing', () => {
    window.localStorage.setItem('gautam-store.cart.v1', '{not json');

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );

    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});
