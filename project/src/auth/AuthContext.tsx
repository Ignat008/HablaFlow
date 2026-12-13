import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

interface User {
  id: string;
  email: string;
  emailVerified: boolean;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  user: User | null;
  csrfToken: string;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const INACTIVE_LIMIT_MS = 30 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [csrfToken, setCsrfToken] = useState('');
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (!response.ok) {
        setUser(null);
        setCsrfToken('');
        return;
      }
      const data = await response.json();
      setUser(data.user ?? null);
      setCsrfToken(data.csrfToken ?? '');
    } catch {
      setUser(null);
      setCsrfToken('');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refreshAuth(); }, [refreshAuth]);

  const signOut = useCallback(async () => {
    if (csrfToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      });
    } else {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    }
    setUser(null);
    setCsrfToken('');
  }, [csrfToken]);

  const deleteAccount = useCallback(async () => {
    const response = await fetch('/api/auth/account', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to delete account.');
    setUser(null);
    setCsrfToken('');
  }, [csrfToken]);

  useEffect(() => {
    if (!user) return;

    let lastActivity = Date.now();
    const activityEvents = ['mousemove', 'keydown', 'pointerdown', 'touchstart', 'scroll'];
    const markActivity = () => { lastActivity = Date.now(); };
    activityEvents.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));

    const inactivityTimer = window.setInterval(() => {
      if (Date.now() - lastActivity >= INACTIVE_LIMIT_MS) {
        void signOut();
      }
    }, 60 * 1000);

    return () => {
      activityEvents.forEach((event) => window.removeEventListener(event, markActivity));
      window.clearInterval(inactivityTimer);
    };
  }, [user, signOut]);

  return (
    <AuthContext.Provider
      value={{
        configured: true,
        loading,
        user,
        csrfToken,
        refreshAuth,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
