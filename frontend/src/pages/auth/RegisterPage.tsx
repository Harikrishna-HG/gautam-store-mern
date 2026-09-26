import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../lib/api';
import { useSeo } from '../../hooks/useSeo';
import { useSubmit } from '../../hooks/useSubmit';
import { SpinnerIcon, CheckIcon } from '../../components/icons';
import { AuthShell, FormAlert, PasswordField } from './AuthShared';

const RULES = [
  { test: (value: string) => value.length >= 8, label: 'At least 8 characters' },
  { test: (value: string) => /[a-z]/.test(value), label: 'A lowercase letter' },
  { test: (value: string) => /[A-Z]/.test(value), label: 'An uppercase letter' },
  { test: (value: string) => /[0-9]/.test(value), label: 'A number' },
];

export const RegisterPage = () => {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useSeo({
    title: 'Create an account',
    description:
      'Create a Gautam Store account to check out faster, track orders and reorder in one click.',
  });

  const failedRules = useMemo(() => RULES.filter((rule) => !rule.test(password)), [password]);

  const { submit, isSubmitting, error, setError } = useSubmit(async () => {
    const errors: Record<string, string> = {};

    if (username.trim().length < 3) errors.username = 'Username must be at least 3 characters';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))
      errors.email = 'Enter a valid email address';
    if (failedRules.length > 0)
      errors.password = 'Your password does not meet all the requirements';
    if (password !== confirm) errors.confirm = 'Passwords do not match';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please fix the highlighted fields.');
      throw new Error('Validation failed');
    }

    try {
      await register({ username: username.trim(), email: email.trim(), password });
    } catch (caught) {
      if (caught instanceof ApiError) {
        // Surface the server's field errors next to the inputs they belong to.
        setFieldErrors((current) => ({ ...current, ...caught.fieldErrors }));
      }
      throw caught;
    }

    toast.success('Account created');
    navigate('/', { replace: true });
  });

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <FormAlert message={error} />

      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="username" className="label">
            Username
          </label>
          <input
            id="username"
            name="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
            aria-invalid={Boolean(fieldErrors.username)}
            className={`input ${fieldErrors.username ? 'border-red-400' : ''}`}
          />
          {fieldErrors.username ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.username}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            aria-invalid={Boolean(fieldErrors.email)}
            className={`input ${fieldErrors.email ? 'border-red-400' : ''}`}
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <PasswordField
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <ul className="mt-2 grid grid-cols-2 gap-1">
            {RULES.map((rule) => {
              const met = rule.test(password);
              return (
                <li
                  key={rule.label}
                  className={`flex items-center gap-1 text-xs ${met ? 'text-emerald-700' : 'text-ink-400'}`}
                >
                  <CheckIcon className={`h-3.5 w-3.5 ${met ? '' : 'opacity-30'}`} />
                  {rule.label}
                </li>
              );
            })}
          </ul>
        </div>

        <PasswordField
          id="confirm"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          error={fieldErrors.confirm}
        />

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
          {isSubmitting ? (
            <>
              <SpinnerIcon className="h-4 w-4" />
              Creating your account…
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>

      <p className="mt-4 text-xs text-ink-400">
        By creating an account you agree to our terms of service and privacy policy.
      </p>
    </AuthShell>
  );
};
