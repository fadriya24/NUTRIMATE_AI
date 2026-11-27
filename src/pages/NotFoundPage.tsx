import React from 'react';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-warm-white px-4 text-center text-charcoal-800">
      <Link to="/" className="group mb-6">
        <Logo />
      </Link>
      <div className="max-w-md rounded-3xl border border-warm-border bg-warm-card p-8 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-widest text-sage-600">
          404 &bull; Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-charcoal-900">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-charcoal-600">
          Return to the landing page or open your NutriMate AI dashboard to
          continue.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-5 py-2.5 text-sm font-semibold text-charcoal-800 transition-colors hover:bg-cream-100"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-sage-700"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};
