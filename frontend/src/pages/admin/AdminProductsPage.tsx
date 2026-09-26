import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { categoryApi, productApi } from '../../lib/endpoints';
import { ApiError } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../context/ToastContext';
import { Spinner } from '../../components/common/Feedback';
import { ErrorState } from '../../components/common/States';
import { Pagination } from '../../components/common/Pagination';
import { SpinnerIcon } from '../../components/icons';
import { finalPrice, formatPrice, slugify } from '../../lib/format';
import type { Product } from '../../types';

interface FormState {
  title: string;
  description: string;
  price: string;
  discountPercentage: string;
  stock: string;
  brand: string;
  category: string;
  thumbnail: string;
  images: string;
}

const BLANK: FormState = {
  title: '',
  description: '',
  price: '',
  discountPercentage: '0',
  stock: '0',
  brand: '',
  category: '',
  thumbnail: '',
  images: '',
};

const toForm = (product: Product): FormState => ({
  title: product.title,
  description: product.description,
  price: String(product.price),
  discountPercentage: String(product.discountPercentage),
  stock: String(product.stock),
  brand: product.brand,
  category: product.category?._id ?? '',
  thumbnail: product.thumbnail,
  images: product.images.join('\n'),
});

export const AdminProductsPage = () => {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const products = useAsync(
    (signal) => productApi.list({ page, limit: 20, ...(search ? { search } : {}) }, signal),
    [page, search],
  );

  const remove = async (product: Product) => {
    if (!window.confirm(`Delete “${product.title}”? This cannot be undone.`)) return;

    setBusy(product.id);
    try {
      await productApi.remove(product.id);
      toast.success('Product deleted');
      products.reload();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'We could not delete that product.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink-950">Products</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search products"
            aria-label="Search products"
            className="input w-48 py-1.5"
          />
          <Link to="/admin/products/new" className="btn-primary py-2 text-sm">
            New product
          </Link>
        </div>
      </div>

      {products.isLoading ? (
        <Spinner label="Loading products" />
      ) : products.error ? (
        <ErrorState message="We could not load the products." onRetry={products.reload} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-ink-100 bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Product
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Price
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Stock
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {(products.data?.data ?? []).map((product) => (
                <tr key={product.id} className="hover:bg-ink-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.thumbnail}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                        className="h-10 w-10 shrink-0 rounded bg-ink-50 object-contain p-1"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink-950">{product.title}</p>
                        <p className="text-xs text-ink-400">{product.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-600">{product.category?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink-900">
                    {formatPrice(finalPrice(product))}
                    {product.discountPercentage > 0 ? (
                      <span className="block text-xs text-ink-400 line-through">
                        {formatPrice(product.price)}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className={product.stock > 0 ? 'text-ink-900' : 'text-red-600'}>
                      {product.stock > 0 ? product.stock : 'Out of stock'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/product/${product.id}`}
                        className="rounded-md px-2 py-1 text-xs font-medium text-ink-600 hover:bg-ink-100"
                      >
                        View
                      </Link>
                      <Link
                        to={`/admin/products/${product.id}`}
                        className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(product)}
                        disabled={busy === product.id}
                        className="rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        {busy === product.id ? <SpinnerIcon className="h-3 w-3" /> : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {products.data ? (
        <Pagination
          meta={products.data.meta}
          onChange={(next) => {
            setPage(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : null}
    </div>
  );
};

export const AdminProductFormPage = () => {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState<FormState>(BLANK);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const categories = useAsync(() => categoryApi.list().then((response) => response.data), []);

  const existing = useAsync((signal) => productApi.detail(id as string, signal), [id], {
    enabled: !isNew,
  });

  // Seed the form once the product arrives, without clobbering later edits.
  const [seeded, setSeeded] = useState(false);
  if (existing.data && !seeded) {
    setForm(toForm(existing.data.data));
    setSeeded(true);
  }

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const errors: Record<string, string> = {};
    if (form.title.trim().length < 3) errors.title = 'Title must be at least 3 characters';
    if (form.description.trim().length < 20)
      errors.description = 'Description must be at least 20 characters';
    if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0)
      errors.price = 'Enter a price above zero';
    if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0)
      errors.stock = 'Stock must be 0 or more';
    if (!form.category) errors.category = 'Choose a category';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      title: form.title.trim(),
      slug: slugify(form.title),
      description: form.description.trim(),
      price: Number(form.price),
      discountPercentage: Number(form.discountPercentage) || 0,
      stock: Number(form.stock),
      brand: form.brand.trim() || 'Generic',
      category: form.category,
      thumbnail: form.thumbnail.trim(),
      images: form.images
        .split('\n')
        .map((value) => value.trim())
        .filter(Boolean),
      isActive: true,
    };

    setIsSaving(true);
    try {
      if (isNew) {
        const created = await productApi.create(payload);
        toast.success('Product created');
        navigate(`/admin/products/${created.data.id}`, { replace: true });
      } else {
        await productApi.update(id as string, payload);
        toast.success('Product updated');
        existing.reload();
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFieldErrors((current) => ({ ...current, ...caught.fieldErrors }));
      } else {
        setError('We could not save this product.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (!isNew && existing.isLoading) return <Spinner label="Loading product" />;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink-950">
          {isNew ? 'New product' : 'Edit product'}
        </h2>
        <Link to="/admin/products" className="text-sm font-medium text-brand-700 hover:underline">
          Back to products
        </Link>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="card space-y-4 p-5">
        <div>
          <label htmlFor="title" className="label">
            Title
          </label>
          <input
            id="title"
            value={form.title}
            onChange={(event) => update('title', event.target.value)}
            className={`input ${fieldErrors.title ? 'border-red-400' : ''}`}
          />
          {fieldErrors.title ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="description" className="label">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            className={`input resize-y ${fieldErrors.description ? 'border-red-400' : ''}`}
          />
          {fieldErrors.description ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className="label">
              Price (USD)
            </label>
            <input
              id="price"
              type="number"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(event) => update('price', event.target.value)}
              className={`input ${fieldErrors.price ? 'border-red-400' : ''}`}
            />
            {fieldErrors.price ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.price}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="discount" className="label">
              Discount (%)
            </label>
            <input
              id="discount"
              type="number"
              min={0}
              max={95}
              value={form.discountPercentage}
              onChange={(event) => update('discountPercentage', event.target.value)}
              className="input"
            />
          </div>

          <div>
            <label htmlFor="stock" className="label">
              Stock
            </label>
            <input
              id="stock"
              type="number"
              min={0}
              value={form.stock}
              onChange={(event) => update('stock', event.target.value)}
              className={`input ${fieldErrors.stock ? 'border-red-400' : ''}`}
            />
            {fieldErrors.stock ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.stock}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="category" className="label">
              Category
            </label>
            <select
              id="category"
              value={form.category}
              onChange={(event) => update('category', event.target.value)}
              className={`input ${fieldErrors.category ? 'border-red-400' : ''}`}
            >
              <option value="">Choose a category</option>
              {(categories.data ?? []).map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
            {fieldErrors.category ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.category}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="brand" className="label">
            Brand
          </label>
          <input
            id="brand"
            value={form.brand}
            onChange={(event) => update('brand', event.target.value)}
            className="input"
          />
        </div>

        <div>
          <label htmlFor="thumbnail" className="label">
            Thumbnail URL
          </label>
          <input
            id="thumbnail"
            value={form.thumbnail}
            onChange={(event) => update('thumbnail', event.target.value)}
            placeholder="https://cdn.example.com/product.jpg"
            className="input"
          />
        </div>

        <div>
          <label htmlFor="images" className="label">
            Gallery URLs (one per line)
          </label>
          <textarea
            id="images"
            rows={3}
            value={form.images}
            onChange={(event) => update('images', event.target.value)}
            className="input resize-y font-mono text-xs"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button type="submit" disabled={isSaving} className="btn-primary">
            {isSaving ? (
              <>
                <SpinnerIcon className="h-4 w-4" />
                Saving…
              </>
            ) : isNew ? (
              'Create product'
            ) : (
              'Save changes'
            )}
          </button>
          <Link to="/admin/products" className="btn-ghost">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
};
