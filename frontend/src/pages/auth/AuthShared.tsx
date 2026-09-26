import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/** Shared frame so login and register look and behave identically. */
export const AuthShell = ({ title, subtitle, children, footer }: AuthShellProps) => (
  <div className="container-page flex min-h-[70vh] items-center justify-center py-12">
    <div className="w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-bold tracking-tight text-ink-950 sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-4 text-center text-sm text-ink-500">{footer}</p>
    </div>
  </div>
);

export const PasswordField = ({
  id = 'password',
  label = 'Password',
  value,
  onChange,
  autoComplete = 'current-password',
  hint,
  error,
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  hint?: string;
  error?: string;
}) => (
  <div>
    <label htmlFor={id} className="label">
      {label}
    </label>
    <input
      id={id}
      name={id}
      type="password"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      autoComplete={autoComplete}
      required
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      className={`input ${error ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : ''}`}
    />
    {error ? (
      <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
        {error}
      </p>
    ) : hint ? (
      <p id={`${id}-hint`} className="mt-1 text-xs text-ink-400">
        {hint}
      </p>
    ) : null}
  </div>
);

export const FormAlert = ({ message }: { message: string | null }) =>
  message ? (
    <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  ) : null;

export const StoreFrontLink = () => (
  <p className="text-center text-xs text-ink-400">
    <Link to="/" className="hover:text-ink-600">
      Gautam Store
    </Link>
  </p>
);
