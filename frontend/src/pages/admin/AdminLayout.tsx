import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../../components/common/Feedback';
import { useSeo } from '../../hooks/useSeo';

/** Gate for everything under /admin: a session alone is not enough. */
export const AdminLayout = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  useSeo({ title: 'Admin', robots: 'noindex, nofollow' });

  if (isLoading) return <Spinner label="Checking your permissions" />;
  if (!isAuthenticated) return <Navigate to="/login?redirect=/admin" replace />;
  // Redirecting (rather than rendering a 403 screen) keeps the URL honest: a
  // customer never has an admin page in history to go "back" to.
  if (user?.role !== 'admin') return <Navigate to="/account" replace />;

  const links = [
    { to: '/admin', label: 'Orders', end: true },
    { to: '/admin/products', label: 'Products', end: false },
  ];

  return (
    <div className="container-page py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
            Admin dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-500">Signed in as {user.email}</p>
        </div>
        <Link to="/shop" className="btn-secondary">
          View storefront
        </Link>
      </header>

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="card divide-y divide-ink-100 overflow-hidden text-sm">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `block px-4 py-2.5 transition ${
                      isActive
                        ? 'bg-brand-50 font-medium text-brand-700'
                        : 'text-ink-600 hover:bg-ink-50'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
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
