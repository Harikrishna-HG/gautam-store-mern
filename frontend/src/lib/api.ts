/**
 * The single place that talks to the API.
 *
 * Three things every caller would otherwise have to remember:
 *  - cookies are always sent, because the session lives in httpOnly cookies;
 *  - the readable CSRF cookie is echoed back in a header on every mutation;
 *  - an expired access token is refreshed once, transparently, and the original
 *    request is retried.
 */

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const CSRF_COOKIE = 'csrf_token';
const CSRF_HEADER = 'X-CSRF-Token';
const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export interface FieldError {
  field: string;
  message: string;
}

/** A failed API call, carrying the server's machine-readable code. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** True when retrying after signing in could plausibly succeed. */
  get isAuthError(): boolean {
    return this.status === 401;
  }

  /** Field-level messages keyed by field name, for inline form errors. */
  get fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((detail) => [detail.field, detail.message]));
  }
}

const readCookie = (name: string): string | null => {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
};

interface ErrorBody {
  error?: { code?: string; message?: string; details?: FieldError[] };
}

const toApiError = (status: number, body: unknown): ApiError => {
  const parsed = body as ErrorBody | null;
  return new ApiError(
    status,
    parsed?.error?.code ?? 'UNKNOWN',
    parsed?.error?.message ?? 'Something went wrong. Please try again.',
    parsed?.error?.details ?? [],
  );
};

const buildUrl = (path: string, query?: Record<string, unknown>): string => {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query ?? {})) {
    // Skip empty values so the API's strict query validation is not tripped by
    // blank filters, which is a common source of confusing 422s.
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }

  const qs = search.toString();
  return `${BASE_URL}${path}${qs ? `?${qs}` : ''}`;
};

interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Record<string, unknown>;
  signal?: AbortSignal;
  /** Internal: prevents an infinite refresh/retry loop. */
  skipRefresh?: boolean;
}

/**
 * A single in-flight refresh shared by every caller that hits a 401 at the same
 * time. Without this, opening a page with six requests would fire six refreshes
 * and five of them would be rejected as token reuse.
 */
let refreshInFlight: Promise<boolean> | null = null;

const refreshSession = async (): Promise<boolean> => {
  refreshInFlight ??= (async () => {
    try {
      const response = await fetch(buildUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { [CSRF_HEADER]: readCookie(CSRF_COOKIE) ?? '' },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      // Cleared on the next tick so concurrent callers still share this attempt.
      queueMicrotask(() => {
        refreshInFlight = null;
      });
    }
  })();

  return refreshInFlight;
};

/**
 * The server only issues the CSRF cookie on a safe request, so a visitor who
 * has not browsed yet would fail their first POST. Priming it with one cheap
 * GET makes every mutation work from a cold start.
 */
let csrfPrimed: Promise<void> | null = null;

const ensureCsrfCookie = async (): Promise<string | null> => {
  const existing = readCookie(CSRF_COOKIE);
  if (existing) return existing;

  csrfPrimed ??= fetch(buildUrl('/api/health'), { credentials: 'include' })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      csrfPrimed = null;
    });

  await csrfPrimed;
  return readCookie(CSRF_COOKIE);
};

const send = async (path: string, options: RequestOptions): Promise<Response> => {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (MUTATING_METHODS.has(method)) {
    const token = await ensureCsrfCookie();
    if (token) headers[CSRF_HEADER] = token;
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(buildUrl(path, options.query), {
    method,
    headers,
    credentials: 'include',
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
};

const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const response = await send(path, options);

  if (response.status === 401 && !options.skipRefresh) {
    // The access token may simply have expired mid-session. One refresh attempt
    // is made transparently; if it fails the caller sees a real 401.
    if (await refreshSession()) {
      return request<T>(path, { ...options, skipRefresh: true });
    }
  }

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) throw toApiError(response.status, payload);

  return payload as T;
};

export const api = {
  get: <T>(path: string, query?: Record<string, unknown>, signal?: AbortSignal): Promise<T> =>
    request<T>(path, { ...(query ? { query } : {}), ...(signal ? { signal } : {}) }),

  post: <T>(path: string, body?: unknown): Promise<T> => request<T>(path, { method: 'POST', body }),

  patch: <T>(path: string, body?: unknown): Promise<T> =>
    request<T>(path, { method: 'PATCH', body }),

  delete: <T>(path: string): Promise<T> => request<T>(path, { method: 'DELETE' }),
};

/** Turns any thrown value into a message safe to show a shopper. */
export const errorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string => (error instanceof ApiError ? error.message : fallback);
