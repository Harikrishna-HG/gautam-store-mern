import { Link } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';

export const NotFoundPage = () => {
  useSeo({ title: 'Page not found', robots: 'noindex' });

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-6xl font-bold tracking-tight text-brand-600">404</p>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink-950">
        We could not find that page
      </h1>
      <p className="mt-2 max-w-md text-ink-500">
        The link may be broken, or the product you are looking for may have been removed.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          Back to home
        </Link>
        <Link to="/shop" className="btn-secondary">
          Browse products
        </Link>
      </div>
    </div>
  );
};
