import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Leaf,
  Salad,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Hero: React.FC = () => {
  const { user } = useAuth();
  return (
    <section
      id="top"
      className="relative overflow-hidden bg-warm-white pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20"
    >
      {/* Subtle organic background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sage-100/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-cream-200/80 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Hero copy */}
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-sage-50 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-sage-700">
            <Sparkles className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" />
            Thoughtful AI Nutrition Companion
          </div>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-charcoal-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
            Clear, balanced nutrition guidance built around{' '}
            <span className="text-sage-600">your everyday life.</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-charcoal-600 sm:text-lg">
            NutriMate AI helps you move past guesswork and rigid rules. Discover
            practical meal ideas, clear nutrient balance, and sustainable daily
            habits tailored to your preferences.
          </p>

          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <Link
              to={user ? '/dashboard' : '/signup'}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-7 py-3.5 text-base font-semibold text-warm-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 focus-visible:ring-offset-2"
            >
              {user ? 'Open Dashboard' : 'Get Started'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-warm-card px-7 py-3.5 text-base font-semibold text-charcoal-800 shadow-soft transition-all duration-200 hover:border-sage-300 hover:bg-cream-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 focus-visible:ring-offset-2"
            >
              See How It Works
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-charcoal-600">
            <li className="inline-flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-sage-600"
                aria-hidden="true"
              />
              Personalized meal structure
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-sage-600"
                aria-hidden="true"
              />
              Plain-language nutrient clarity
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-sage-600"
                aria-hidden="true"
              />
              Flexible daily routines
            </li>
          </ul>
        </div>

        {/* Visual framework preview card */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-card transition-shadow duration-300 hover:shadow-lift sm:p-7">
            <div className="flex items-center justify-between border-b border-warm-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
                  <Salad className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-charcoal-900">
                    Balanced Plate Framework
                  </p>
                  <p className="text-xs text-charcoal-400">
                    Core NutriMate AI Guidance Model
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-medium text-charcoal-700">
                Daily Rhythm
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              <div className="rounded-2xl border border-sage-100 bg-sage-50/70 p-4 transition-colors duration-200 hover:bg-sage-50">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-charcoal-900">
                    1. Whole-Food Foundation
                  </span>
                  <Leaf className="h-4 w-4 text-sage-600" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal-600">
                  Pairs fiber-rich vegetables, quality protein, and wholesome
                  fats for steady nourishment.
                </p>
              </div>

              <div className="rounded-2xl border border-warm-border bg-cream-50 p-4 transition-colors duration-200 hover:bg-cream-100/70">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-charcoal-900">
                    2. Context-Aware Swaps
                  </span>
                  <Sparkles
                    className="h-4 w-4 text-sage-600"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal-600">
                  Adapts suggestions around your dietary preferences, prep time,
                  and available ingredients.
                </p>
              </div>

              <div className="rounded-2xl border border-warm-border bg-warm-white p-4 transition-colors duration-200 hover:bg-cream-50">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-charcoal-900">
                    3. Calm Consistency
                  </span>
                  <CheckCircle2
                    className="h-4 w-4 text-sage-600"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal-600">
                  Focuses on sustainable weekly patterns rather than restrictive
                  all-or-nothing rules.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
