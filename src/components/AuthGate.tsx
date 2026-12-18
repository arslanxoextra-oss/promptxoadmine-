import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Lock } from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../types/content';

export interface AuthSession {
  token: string;
  username: string;
}

interface AuthGateProps {
  onAuthenticated: (session: AuthSession) => void;
}

type AuthMode = 'loading' | 'claim_required' | 'login';

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('loading');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/status')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to check login status.');
        return (await res.json()) as { mode?: string };
      })
      .then((data) => {
        if (cancelled) return;
        setMode(data.mode === 'claim_required' ? 'claim_required' : 'login');
      })
      .catch(() => {
        if (!cancelled) {
          setMode('login');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (mode === 'claim_required' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === 'claim_required' ? '/api/auth/claim' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const body = (await response.json()) as {
        token?: string;
        username?: string;
        error?: string;
      };

      if (!response.ok || !body.token || !body.username) {
        if (response.status === 409 && mode === 'claim_required') {
          setMode('login');
        }
        setError(body.error || 'Authentication failed.');
        return;
      }

      onAuthenticated({ token: body.token, username: body.username });
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="text-sm text-slate-400">Checking admin login status...</div>
      </div>
    );
  }

  const isClaimMode = mode === 'claim_required';

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            {isClaimMode ? (
              <KeyRound className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-100 tracking-tight">
              PromptXo Admin Panel
            </h1>
            <p className="text-sm text-slate-400 font-mono">
              {FIREBASE_PROJECT_ID}
            </p>
          </div>
        </div>

        {isClaimMode && (
          <p className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 mb-5 leading-relaxed">
            First-time setup: enter your admin username and password to lock access to this panel. For permanent persistence across restarts, also set <span className="font-mono text-slate-100">ADMIN_USERNAME</span> and <span className="font-mono text-slate-100">ADMIN_PASSWORD</span> in Secrets.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter admin username"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete={isClaimMode ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {isClaimMode && (
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-sm font-medium text-slate-300 mb-1.5"
              >
                Confirm Password
              </label>
              <input
                id="admin-confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs text-red-300 bg-red-950/60 border border-red-800/80 rounded-lg px-3 py-2.5 leading-relaxed"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 cursor-pointer"
          >
            <span>
              {submitting
                ? 'Verifying...'
                : isClaimMode
                  ? 'Set Admin Credentials & Enter'
                  : 'Sign In'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
