import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { apiRequest, setAuthToken, type SafeUser, type SiteSettings } from '../services/api';

interface AuthContextValue {
  user: SafeUser | null;
  token: string | null;
  settings: SiteSettings | null;
  currency: 'INR' | 'USD';
  setCurrency: (c: 'INR' | 'USD') => void;
  language: 'en' | 'hi';
  setLanguage: (l: 'en' | 'hi') => void;
  wishlistSlugs: string[];
  toggleWishlist: (slug: string) => Promise<void>;
  loginSession: (token: string, user: SafeUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  authRedirectPath: string | null;
  setAuthRedirectPath: (path: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [wishlistSlugs, setWishlistSlugs] = useState<string[]>([]);
  const [authRedirectPath, setAuthRedirectPath] = useState<string | null>(null);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiRequest<SiteSettings>('/api/v1/settings');
      setSettings(data);
    } catch {
      // ignore initial transient error
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const loadWishlist = useCallback(async (activeToken: string | null) => {
    if (!activeToken) {
      setWishlistSlugs([]);
      return;
    }
    try {
      const res = await apiRequest<{ slugs: string[] }>('/api/v1/users/wishlist');
      setWishlistSlugs(res.slugs);
    } catch {
      setWishlistSlugs([]);
    }
  }, []);

  const loginSession = useCallback(
    (newToken: string, newUser: SafeUser) => {
      setAuthToken(newToken);
      setToken(newToken);
      setUser(newUser);
      if (newUser.role === 'USER') {
        loadWishlist(newToken);
      }
    },
    [loadWishlist]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setWishlistSlugs([]);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ user: SafeUser }>('/api/v1/auth/me');
      setUser(res.user);
    } catch {
      logout();
    }
  }, [token, logout]);

  const toggleWishlist = useCallback(
    async (slug: string) => {
      if (!token || !user || user.role !== 'USER') return;
      const res = await apiRequest<{ slugs: string[] }>('/api/v1/users/wishlist', {
        method: 'POST',
        body: JSON.stringify({ slug }),
      });
      setWishlistSlugs(res.slugs);
    },
    [token, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        settings,
        currency,
        setCurrency,
        language,
        setLanguage,
        wishlistSlugs,
        toggleWishlist,
        loginSession,
        logout,
        refreshUser,
        refreshSettings,
        authRedirectPath,
        setAuthRedirectPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
