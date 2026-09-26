import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '../types';
import { authApi } from '../lib/endpoints';
import { ApiError } from '../lib/api';

interface AuthValue {
  user: User | null;
  /** True until the initial "am I signed in?" check has finished. */
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (usernameOrEmail: string, password: string) => Promise<User>;
  register: (input: { username: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // The session lives in an httpOnly cookie, so the only way to know whether a
  // visitor is signed in is to ask the API on boot.
  useEffect(() => {
    let cancelled = false;

    authApi
      .me()
      .then((response) => {
        if (!cancelled) setUser(response.user);
      })
      .catch((error: unknown) => {
        // A 401 here is the normal anonymous case, not a failure worth raising.
        if (!cancelled && !(error instanceof ApiError && error.isAuthError)) {
          console.warn('Could not restore the session', error);
        }
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (usernameOrEmail: string, password: string) => {
    const response = await authApi.login(usernameOrEmail, password);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(
    async (input: { username: string; email: string; password: string }) => {
      const response = await authApi.register(input);
      setUser(response.user);
      return response.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // The local session is cleared even if the network call failed, otherwise
      // a shopper could get stuck appearing signed in.
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await authApi.me();
    setUser(response.user);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider');
  return context;
};
