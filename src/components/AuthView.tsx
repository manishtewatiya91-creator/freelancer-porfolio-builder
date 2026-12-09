import { useState, type FormEvent } from 'react';
import { AlertCircle, KeyRound, UserPlus } from 'lucide-react';
import { ApiError, loginUser, registerUser } from '../api';
import type { AuthUser } from '../types';

interface AuthViewProps {
  onSuccess: (user: AuthUser) => void;
  onCancel: () => void;
}

const DEMO_ACCOUNTS = [
  {
    name: 'Maya Lin',
    email: 'maya@student.edu',
    note: 'Published portfolio (/u/maya-lin)',
  },
  {
    name: 'Tomas Rivera',
    email: 'tomas@design.edu',
    note: 'Published portfolio (/u/tomas-rivera)',
  },
  {
    name: 'Leo Patel',
    email: 'leo@cs.edu',
    note: 'Unpublished draft (/u/leo-patel)',
  },
];

export function AuthView({ onSuccess, onCancel }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await loginUser(email, password)
          : await registerUser(name, email, password);
      onSuccess(res.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setError(null);
    setFieldErrors({});
    setMode('login');
    setEmail(demoEmail);
    setPassword('PortfolioDemo2026!');
    setLoading(true);
    try {
      const res = await loginUser(demoEmail, 'PortfolioDemo2026!');
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg mb-6 w-fit">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setFieldErrors({});
            }}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setFieldErrors({});
            }}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Create Account
          </button>
        </div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-950">
          {mode === 'login' ? 'Sign in to your portfolio workspace' : 'Create a student freelancer account'}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          {mode === 'login'
            ? 'Access your private editor, draft preview, and publishing controls.'
            : 'Start with a clean private workspace and publish whenever your portfolio is ready.'}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-zinc-800 mb-1.5">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Jordan Kim"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600"
              />
              {fieldErrors.name && (
                <p className="mt-1.5 text-xs text-red-700">{fieldErrors.name}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-zinc-800 mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600"
            />
            {fieldErrors.email && (
              <p className="mt-1.5 text-xs text-red-700">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-zinc-800 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600"
            />
            {fieldErrors.password && (
              <p className="mt-1.5 text-xs text-red-700">{fieldErrors.password}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {mode === 'login' ? (
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              ) : (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Directory
            </button>
          </div>
        </form>
      </section>

      {/* Seeded Demo Accounts for Immediate Testing */}
      <aside className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6">
        <h2 className="font-display text-lg font-semibold text-zinc-950">
          Seeded Sample Accounts
        </h2>
        <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
          Use any seeded student account below to inspect owner editing, unpublished drafts, or
          duplicate-slug protection.
        </p>
        <p className="mt-2 font-mono text-xs text-zinc-500">
          Demo password: PortfolioDemo2026!
        </p>

        <div className="mt-5 divide-y divide-zinc-200 border-t border-zinc-200">
          {DEMO_ACCOUNTS.map((acct) => (
            <div key={acct.email} className="py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-950 truncate">{acct.name}</p>
                <p className="text-xs text-zinc-500 truncate">
                  {acct.email} · {acct.note}
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(acct.email)}
                className="px-3.5 py-2 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Account
              </button>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
