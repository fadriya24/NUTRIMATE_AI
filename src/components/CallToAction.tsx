import React from 'react';
import { ArrowRight, ArrowUp, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const CallToAction: React.FC = () => {
  const { user } = useAuth();
  return (
    <section
      id="get-started"
      className="bg-warm-white pb-16 pt-4 sm:pb-20 lg:pb-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-charcoal-800 px-6 py-12 text-warm-white shadow-card sm:px-10 sm:py-14 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sage-600/25 blur-3xl"
          />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-sage-600/25 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-sage-200 ring-1 ring-sage-400/30">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Start With Clarity
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-warm-white sm:text-3xl lg:text-4xl">
                Ready to bring calm structure to your daily nutrition?
              </h2>
              <p className="mt-3 text-base leading-relaxed text-charcoal-200">
                Explore the three-step NutriMate AI workflow or revisit our
                core features to see how thoughtful meal guidance fits your
                day.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
              <Link
                to={user ? '/dashboard' : '/signup'}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-500 px-6 py-3.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300"
              >
                {user ? 'Open Dashboard' : 'Get Started'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#top"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-charcoal-600 bg-charcoal-700/60 px-6 py-3.5 text-sm font-semibold text-warm-white transition-colors duration-200 hover:bg-charcoal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300"
              >
                Back to Top
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
