import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './api';

const jsonResponse = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

const clearCookies = () => {
  for (const entry of document.cookie.split(';')) {
    const name = entry.split('=')[0]?.trim();
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
};

interface RecordedCall {
  url: string;
  init: RequestInit;
}

const calls = (): RecordedCall[] =>
  fetchMock.mock.calls.map(([url, init]) => ({
    url: String(url),
    init: (init ?? {}) as RequestInit,
  }));

/** Indexing is asserted rather than assumed, so a missing call fails loudly. */
const callAt = (index: number): RecordedCall => {
  const call = calls()[index];
  if (!call) throw new Error(`Expected a fetch call at index ${index}, saw ${calls().length}`);
  return call;
};

const headerOf = (index: number, name: string): string | undefined =>
  (callAt(index).init.headers as Record<string, string> | undefined)?.[name];

let fetchMock: ReturnType<typeof vi.fn>;

describe('api client', () => {
  beforeEach(() => {
    clearCookies();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the parsed body and always sends cookies', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [1, 2] }));

    await expect(api.get('/api/products')).resolves.toEqual({ data: [1, 2] });

    const call = callAt(0);
    expect(call.url).toBe('/api/products');
    expect(call.init.credentials).toBe('include');
  });

  it('drops empty query values instead of sending blanks the API would reject', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [] }));

    await api.get('/api/products', {
      page: 2,
      search: '',
      category: undefined,
      brand: null,
      limit: 24,
    });

    expect(callAt(0).url).toBe('/api/products?page=2&limit=24');
  });

  it('echoes the CSRF cookie in a header on mutations', async () => {
    document.cookie = 'csrf_token=token-123; path=/';
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { id: '1' } }));

    await api.post('/api/orders', { items: [] });

    const call = callAt(0);
    expect(call.init.method).toBe('POST');
    expect(headerOf(0, 'X-CSRF-Token')).toBe('token-123');
    expect(headerOf(0, 'Content-Type')).toBe('application/json');
  });

  it('primes the CSRF cookie with a cheap GET when the visitor has none', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/health') {
        document.cookie = 'csrf_token=fresh; path=/';
        return Promise.resolve(jsonResponse(200, { status: 'ok' }));
      }
      return Promise.resolve(jsonResponse(201, { data: { id: '1' } }));
    });

    await api.post('/api/orders', { items: [] });

    const prime = callAt(0);
    const mutation = callAt(1);
    expect(prime.url).toBe('/api/health');
    expect(mutation.init.method).toBe('POST');
    expect(headerOf(1, 'X-CSRF-Token')).toBe('fresh');
  });

  it('refreshes once and replays the original request after a 401', async () => {
    document.cookie = 'csrf_token=token-123; path=/';
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Access token expired' } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 'me' } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 'me' } }));

    await expect(api.get('/api/auth/me')).resolves.toEqual({ data: { id: 'me' } });

    expect(calls().map((call) => call.url)).toEqual([
      '/api/auth/me',
      '/api/auth/refresh',
      '/api/auth/me',
    ]);
  });

  it('shares one refresh between simultaneous 401s, so the token is not rotated twice', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/auth/refresh') return Promise.resolve(jsonResponse(200, { data: {} }));
      const attempt = fetchMock.mock.calls.filter(([target]) => target === url).length;
      return Promise.resolve(
        attempt === 1
          ? jsonResponse(401, { error: { message: 'expired' } })
          : jsonResponse(200, {}),
      );
    });

    await Promise.all([api.get('/api/auth/me'), api.get('/api/orders')]);

    const refreshes = calls().filter((call) => call.url === '/api/auth/refresh');
    expect(refreshes).toHaveLength(1);
  });

  it('surfaces the server code, message and field errors on failure', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The submitted data is invalid',
          details: [{ field: 'password', message: 'Password is too weak' }],
        },
      }),
    );

    const error = await api.post('/api/auth/login', {}).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'The submitted data is invalid',
    });
    expect((error as ApiError).fieldErrors).toEqual({ password: 'Password is too weak' });
  });

  it('rethrows a 401 when the refresh itself fails', async () => {
    document.cookie = 'csrf_token=token-123; path=/';
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Session expired' } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'INVALID_TOKEN', message: 'No session' } }),
      );

    const error = await api.get('/api/auth/me').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(calls()).toHaveLength(2);
  });
});
