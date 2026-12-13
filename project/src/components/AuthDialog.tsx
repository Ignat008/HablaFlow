import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck, Trash2, X } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { isStrongPassword, passwordRequirements, validateEmail } from '@/auth/Validation';

type AuthMode = 'login' | 'signup' | 'reset' | 'account';

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

export function AuthDialog({ open, onClose, initialMode = 'login' }: AuthDialogProps) {
  const { user, csrfToken, refreshAuth, signOut, deleteAccount } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset');
    if (token) {
      setResetToken(token);
      setMode('reset');
    }
  }, [open]);

  if (!open) return null;

  const apiRequest = async (path: string, method: string, body: object, protectedRequest = false) => {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(protectedRequest && csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Request failed.');
    return data;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const normalizedEmail = email.trim().toLowerCase();

    if (mode !== 'account' && mode !== 'reset' && !validateEmail(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if ((mode === 'login' || mode === 'signup') && !password) {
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
        const data = await apiRequest('/api/auth/login', 'POST', { email: normalizedEmail, password });
        await refreshAuth();
        setNotice(data.message ?? 'Signed in successfully.');
        onClose();
      } else if (mode === 'signup') {
        const data = await apiRequest('/api/auth/signup', 'POST', { email: normalizedEmail, password });
        setNotice(data.message || 'Account created. Verify your email before sign-in.');
        if (data.verificationUrl) {
          setNotice(`${data.message} Development verification link: ${data.verificationUrl}`);
        }
      } else if (mode === 'reset') {
        if (resetToken) {
          if (!passwordRequirements(password)) {
            setError('Password must contain 12+ characters, uppercase, lowercase, number and symbol.');
            return;
          }
          await apiRequest('/api/auth/reset', 'POST', { token: resetToken, password });
          setNotice('Password changed. Sign in with the new password.');
          setResetToken('');
        } else {
          const data = await apiRequest('/api/auth/forgot', 'POST', { email: normalizedEmail });
          setNotice(data.resetUrl
            ? `Development reset link: ${data.resetUrl}`
            : data.message);
        }
      } else if (mode === 'account') {
        if (!isStrongPassword(newPassword)) {
          setError('Password must contain 12+ characters, uppercase, lowercase, number and symbol.');
          return;
        }
        await apiRequest('/api/auth/password', 'PUT', { password: newPassword }, true);
        setNewPassword('');
        setNotice('Password changed. Sign in again.');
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
          {mode !== 'account' && !resetToken && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Email</span>
              <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400" />
            </label>
          )}

          {(mode === 'login' || mode === 'signup' || (mode === 'reset' && resetToken)) && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{mode === 'reset' ? 'New password' : 'Password'}</span>
              <div className="relative mt-1">
                <input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signup' || resetToken ? 'new-password' : 'current-password'}
                  value={password} onChange={(event) => setPassword(event.target.value)} required
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400" />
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
                ['Symbol', requirements.symbol],
              ].map(([label, valid]) => (
                <span key={String(label)} className={valid ? 'text-green-600' : ''}>• {label}</span>
              ))}
            </div>
          )}

          {mode === 'account' && (
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">New password</span>
              <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-400" />
            </label>
          )}

          {error && <p className="rounded-xl bg-coral-50 dark:bg-coral-900/20 px-4 py-3 text-sm text-coral-700 dark:text-coral-300">{error}</p>}
          {notice && <p className="rounded-xl bg-green-50 dark:bg-green-900/20 px-4 py-3 text-sm text-green-700 dark:text-green-400 break-all">{notice}</p>}

          {mode !== 'account' ? (
            <button type="submit" disabled={busy} className="w-full py-3 gradient-bg text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              {mode === 'signup' ? 'Create account' : mode === 'reset' ? (resetToken ? 'Change password' : 'Send reset instructions') : 'Sign in'}
            </button>
          ) : (
            <button type="submit" disabled={busy} className="w-full py-3 gradient-bg text-white rounded-xl font-semibold disabled:opacity-60">Change password</button>
          )}

          {mode === 'login' && (
            <div className="flex justify-between gap-3 text-sm">
              <button type="button" onClick={() => setMode('signup')} className="text-primary-600 font-semibold">Create account</button>
              <button type="button" onClick={() => setMode('reset')} className="text-gray-500">Forgot password?</button>
            </div>
          )}
          {(mode === 'signup' || mode === 'reset') && (
            <button type="button" onClick={() => { setMode('login'); setResetToken(''); }} className="w-full text-sm text-gray-500">Back to sign in</button>
          )}
          {mode === 'account' && (
            <div className="pt-3 border-t border-gray-200 dark:border-dark-700 space-y-2">
              <button type="button" onClick={signOut} className="w-full py-2.5 rounded-xl border border-gray-200 dark:border-dark-700 text-sm font-semibold text-gray-700 dark:text-gray-300">Sign out</button>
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
