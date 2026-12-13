import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthContext';
import { isStrongPassword, passwordRequirements, validateEmail } from '@/auth/Validation';

type AuthMode = 'login' | 'signup' | 'reset' | 'account';

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (id?: string) => void;
    };
  }
}

const LOCK_KEY = 'hablaflow-login-lock';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

export function AuthDialog({ open, onClose, initialMode = 'login' }: AuthDialogProps) {
  const { user, signOut, deleteAccount } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setNotice('');
      setPassword('');
      setNewPassword('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
    if (!open || mode !== 'signup' || !siteKey || !captchaRef.current) return;

    const render = () => {
      if (!window.turnstile || !captchaRef.current) return;
      window.turnstile.render(captchaRef.current, {
        sitekey: siteKey,
        callback: (token: string) => setCaptchaToken(token),
        'expired-callback': () => setCaptchaToken(''),
      });
    };

    if (window.turnstile) {
      render();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }, [open, mode]);

  if (!open) return null;

  const getLockState = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '{}');
      if (!raw.count || !raw.until) return null;
      if (raw.until <= Date.now()) {
        localStorage.removeItem(LOCK_KEY);
        return null;
      }
      return raw;
    } catch {
      return null;
    }
  };

  const recordFailedLogin = () => {
    let count = 1;
    try {
      const raw = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '{}');
      count = (raw.until && raw.until > Date.now() ? raw.count + 1 : 1);
      if (count >= MAX_LOGIN_ATTEMPTS) {
        localStorage.setItem(LOCK_KEY, JSON.stringify({ count, until: Date.now() + LOCK_MS }));
      } else {
        localStorage.setItem(LOCK_KEY, JSON.stringify({ count, until: 0 }));
      }
    } catch {
      localStorage.setItem(LOCK_KEY, JSON.stringify({ count, until: 0 }));
    }
  };

  const clearFailedLogins = () => {
    try { localStorage.removeItem(LOCK_KEY); } catch { /* ignore */ }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!supabase) {
      setError('Authentication is not configured. Add Supabase environment variables.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'login') {
      const lock = getLockState();
      if (lock) {
        const minutes = Math.max(1, Math.ceil((lock.until - Date.now()) / 60000));
        setError(`Too many attempts. Try again in ${minutes} minute(s).`);
        return;
      }
    }

    if ((mode === 'login' || mode === 'signup') && password.length === 0) {
      setError('Enter your password.');
      return;
    }

    if (mode === 'signup' && !isStrongPassword(password)) {
      setError('Password must contain 12+ characters, uppercase, lowercase, number and symbol.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (authError) {
          recordFailedLogin();
          setError(authError.message);
        } else {
          clearFailedLogins();
          onClose();
        }
      } else if (mode === 'signup') {
        const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
        if (siteKey && !captchaToken) {
          setError('Complete the anti-bot verification.');
          return;
        }
        const { data, error: authError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            captchaToken: captchaToken || undefined,
          },
        });
        if (authError) throw authError;
        if (data.user && data.user.identities?.length === 0) {
          setError('This email is already registered.');
        } else {
          setNotice('Account created. Check your email to confirm it, then sign in.');
        }
      } else if (mode === 'reset') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/`,
        });
        if (authError) throw authError;
        setNotice('Password reset instructions were sent to your email.');
      } else if (mode === 'account') {
        if (!isStrongPassword(newPassword)) {
          setError('Password must contain 12+ characters, uppercase, lowercase, number and symbol.');
          return;
        }
        const { error: authError } = await supabase.auth.updateUser({ password: newPassword });
        if (authError) throw authError;
        setNewPassword('');
        setNotice('Password changed successfully.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete your account and all private learning data? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount();
      setNotice('Your account and private data were deleted.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete account.');
    } finally {
      setBusy(false);
    }
  };

  const requirements = passwordRequirements(password);
  const title = mode === 'signup' ? 'Create account'
    : mode === 'reset' ? 'Reset password'
    : mode === 'account' ? 'Account security'
    : 'Sign in';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-dark-950/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-primary-100 dark:border-dark-700 bg-[#fdfaf4] dark:bg-dark-900 shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-primary-100 dark:border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-gray-900 dark:text-white">{title}</h2>
              {user?.email && <p className="text-xs text-gray-400">{user.email}</p>}
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-dark-800 flex items-center justify-center" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {mode !== 'account' && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400"
              />
            </label>
          )}

          {(mode === 'login' || mode === 'signup') && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Password</span>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400"
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </label>
          )}

          {mode === 'signup' && (
            <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
              {[
                ['12+ characters', requirements.length],
                ['Uppercase', requirements.upper],
                ['Lowercase', requirements.lower],
                ['Number', requirements.number],
              ].map(([label, valid]) => (
                <span key={String(label)} className={valid ? 'text-green-600' : ''}>• {label}</span>
              ))}
              <span className={requirements.symbol ? 'text-green-600' : ''}>• Symbol</span>
            </div>
          )}

          {mode === 'account' && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">New password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400"
              />
            </label>
          )}

          {mode === 'signup' && <div ref={captchaRef} className="flex justify-center" />}
          {error && <p className="rounded-xl bg-coral-50 dark:bg-coral-900/20 px-4 py-3 text-sm text-coral-700 dark:text-coral-300">{error}</p>}
          {notice && <p className="rounded-xl bg-green-50 dark:bg-green-900/20 px-4 py-3 text-sm text-green-700 dark:text-green-400">{notice}</p>}

          {mode !== 'account' ? (
            <button type="submit" disabled={busy} className="w-full py-3 gradient-bg text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              {mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset email' : 'Sign in'}
            </button>
          ) : (
            <button type="submit" disabled={busy} className="w-full py-3 gradient-bg text-white rounded-xl font-semibold disabled:opacity-60">
              Change password
            </button>
          )}

          {mode === 'login' && (
            <div className="flex justify-between gap-3 text-sm">
              <button type="button" onClick={() => setMode('signup')} className="text-primary-600 font-semibold">Create account</button>
              <button type="button" onClick={() => setMode('reset')} className="text-gray-500">Forgot password?</button>
            </div>
          )}
          {(mode === 'signup' || mode === 'reset') && (
            <button type="button" onClick={() => setMode('login')} className="w-full text-sm text-gray-500">Back to sign in</button>
          )}
          {mode === 'account' && (
            <div className="pt-3 border-t border-gray-200 dark:border-dark-700 space-y-2">
              <button type="button" onClick={signOut} className="w-full py-2.5 rounded-xl border border-gray-200 dark:border-dark-700 text-sm font-semibold text-gray-700 dark:text-gray-300">
                Sign out
              </button>
              <button type="button" onClick={handleDelete} disabled={busy} className="w-full py-2.5 rounded-xl border border-coral-200 dark:border-coral-900 text-sm font-semibold text-coral-600 flex items-center justify-center gap-2">
                <Trash2 className="w-4 h-4" /> Delete account
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
