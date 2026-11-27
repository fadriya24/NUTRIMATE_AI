import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, LogIn } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { user, loading, isConfigured, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    const { error } = await signIn(email.trim(), password);
    setSubmitting(false);

    if (error) {
      setErrorMessage(error);
      return;
    }

    navigate(fromPath, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-warm-white px-4 py-12 text-charcoal-800 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link
            to="/"
            className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <Logo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-600 transition-colors hover:text-sage-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>

        <div className="rounded-3xl border border-warm-border bg-warm-card p-7 shadow-card sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-charcoal-600">
            Sign in to access your NutriMate AI dashboard and personal records.
          </p>

          {!isConfigured && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>
                Supabase environment variables are not set yet. Add{' '}
                <code className="font-semibold">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="font-semibold">.env.local</code> to enable
                sign-in.
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-3 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:bg-sage-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Signing in...' : 'Log In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-charcoal-600">
            Don&apos;t have an account?{' '}
            <Link
              to="/signup"
              className="font-semibold text-sage-700 hover:text-sage-800 hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
