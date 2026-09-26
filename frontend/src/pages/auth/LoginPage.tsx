import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useSeo } from '../../hooks/useSeo';
import { useSubmit } from '../../hooks/useSubmit';
import { SpinnerIcon } from '../../components/icons';
import { AuthShell, FormAlert, PasswordField } from './AuthShared';

interface RedirectState {
  from?: { pathname: string };
}

export const LoginPage = () => {
  const { login, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  useSeo({
    title: 'Sign in',
    description: 'Sign in to your Gautam Store account to check out faster and track your orders.',
  });

  // Returning users should land back where they were headed, not on the home page.
  const redirect = new URLSearchParams(location.search).get('redirect') ?? '/account';
  const from = (location.state as RedirectState | null)?.from?.pathname;
  const target = from ?? redirect;

  const { submit, isSubmitting, error, setError } = useSubmit(async () => {
    await login(identifier.trim(), password);
    toast.success('Signed in');
    navigate(target, { replace: true });
  });

  if (isAuthenticated) {
    return (
      <AuthShell
        title="You are already signed in"
        subtitle="Head back to your account or continue shopping."
        footer={
          <Link to="/account" className="font-medium text-brand-700 hover:underline">
            Go to my account
          </Link>
        }
      >
        <Link to="/account" className="btn-primary w-full">
          Go to my account
        </Link>
        <Link to="/shop" className="btn-ghost mt-2 w-full">
          Continue shopping
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your account"
      footer={
        <>
          New to Gautam Store?{' '}
          <Link to="/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <FormAlert message={error} />

      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="identifier" className="label">
            Username or email
          </label>
          <input
            id="identifier"
            name="usernameOrEmail"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setError(null);
            }}
            autoComplete="username"
            required
            className="input"
          />
        </div>

        <PasswordField
          value={password}
          onChange={(value) => {
            setPassword(value);
            setError(null);
          }}
        />

        <button
          type="submit"
          disabled={isSubmitting || !identifier.trim() || !password}
          className="btn-primary w-full py-3"
        >
          {isSubmitting ? (
            <>
              <SpinnerIcon className="h-4 w-4" />
              Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>

      {import.meta.env.DEV ? (
        <p className="mt-3 text-xs text-ink-400">
          Signing in as the admin? Use <code className="font-mono">ADMIN_EMAIL</code> and{' '}
          <code className="font-mono">ADMIN_PASSWORD</code> from{' '}
          <code className="font-mono">backend/.env</code> — the seed creates only that account. No
          customer account exists until you{' '}
          <Link to="/register" className="underline">
            register
          </Link>
          .
        </p>
      ) : null}
    </AuthShell>
  );
};
