import { useState, type FormEvent } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, orderApi } from '../../lib/endpoints';
import { ApiError } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { useSeo } from '../../hooks/useSeo';
import { Spinner } from '../../components/common/Feedback';
import { ErrorState } from '../../components/common/States';
import { OrderStatusBadge } from '../OrderSummary';
import { SpinnerIcon } from '../../components/icons';
import { formatDate, formatPrice } from '../../lib/format';

export const AccountLayout = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) return <Spinner label="Checking your session" />;
  if (!isAuthenticated) return <Navigate to="/login?redirect=/account" replace />;

  return (
    <div className="container-page py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">My account</h1>
          <p className="mt-1 text-sm text-ink-500">Signed in as {user?.email}</p>
        </div>
        {user?.role === 'admin' ? (
          <Link to="/admin" className="btn-secondary">
            Admin dashboard
          </Link>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Account" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="card divide-y divide-ink-100 overflow-hidden text-sm">
            {[
              { to: '/account', label: 'Overview' },
              { to: '/account/orders', label: 'My orders' },
              { to: '/account/profile', label: 'Profile' },
              { to: '/account/password', label: 'Password' },
            ].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="block px-4 py-2.5 text-ink-600 transition hover:bg-ink-50 hover:text-ink-950"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export const AccountOverviewPage = () => {
  const { user } = useAuth();
  useSeo({ title: 'My account', description: 'Your Gautam Store account overview.' });

  const recent = useAsync((signal) => orderApi.list({ page: 1 }, signal), [], {
    enabled: Boolean(user),
  });

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <h2 className="text-base font-semibold text-ink-950">
          Welcome back{user ? `, ${user.username}` : ''}
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Track your orders, update your details or keep shopping.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/shop" className="btn-primary">
            Continue shopping
          </Link>
          <Link to="/account/orders" className="btn-secondary">
            View my orders
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-950">Recent orders</h2>
          <Link to="/account/orders" className="text-sm font-medium text-brand-700 hover:underline">
            See all
          </Link>
        </div>

        {recent.isLoading ? (
          <Spinner label="Loading your orders" />
        ) : recent.error ? (
          <ErrorState message="We could not load your orders." onRetry={recent.reload} />
        ) : (recent.data?.data ?? []).length === 0 ? (
          <div className="card p-6 text-sm text-ink-500">You have not placed an order yet.</div>
        ) : (
          <ul className="space-y-3">
            {(recent.data?.data ?? []).map((order) => (
              <li key={order.id}>
                <Link
                  to={`/account/orders/${order.id}`}
                  className="card flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-brand-200"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink-950">Order {order.orderNumber}</p>
                    <p className="text-xs text-ink-500">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-semibold tabular-nums text-ink-950">
                      {formatPrice(order.total)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState(user?.username ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useSeo({ title: 'Profile', description: 'Update the details on your Gautam Store account.' });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSaving(true);

    try {
      await authApi.updateProfile({ username: username.trim(), email: email.trim() });
      await refreshUser();
      toast.success('Profile updated');
    } catch (caught) {
      if (caught instanceof ApiError) setError(caught.message);
      else setError('We could not save your profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold text-ink-950">Profile details</h2>
      <p className="mt-1 text-sm text-ink-500">Your email is never shown to other shoppers.</p>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="mt-5 max-w-md space-y-4">
        <div>
          <label htmlFor="username" className="label">
            Username
          </label>
          <input
            id="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
            className="input"
          />
        </div>

        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            className="input"
          />
        </div>

        <button type="submit" disabled={isSaving} className="btn-primary">
          {isSaving ? (
            <>
              <SpinnerIcon className="h-4 w-4" />
              Saving…
            </>
          ) : (
            'Save changes'
          )}
        </button>
      </form>
    </section>
  );
};

export const PasswordPage = () => {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useSeo({
    title: 'Change password',
    description: 'Change the password on your Gautam Store account.',
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirm) {
      setError('The new passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      toast.success('Password changed');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not change your password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold text-ink-950">Change password</h2>
      <p className="mt-1 text-sm text-ink-500">
        After changing your password every other session is signed out.
      </p>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="mt-5 max-w-md space-y-4">
        <div>
          <label htmlFor="currentPassword" className="label">
            Current password
          </label>
          <input
            id="currentPassword"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="input"
          />
        </div>

        <div>
          <label htmlFor="newPassword" className="label">
            New password
          </label>
          <input
            id="newPassword"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            className="input"
          />
          <p className="mt-1 text-xs text-ink-400">
            At least 8 characters with upper case, lower case and a number.
          </p>
        </div>

        <div>
          <label htmlFor="confirmPassword" className="label">
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            required
            className="input"
          />
        </div>

        <button type="submit" disabled={isSaving} className="btn-primary">
          {isSaving ? (
            <>
              <SpinnerIcon className="h-4 w-4" />
              Updating…
            </>
          ) : (
            'Change password'
          )}
        </button>
      </form>
    </section>
  );
};
