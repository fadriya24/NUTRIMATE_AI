import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BENEFITS } from '../data/landingContent';

export const Benefits: React.FC = () => {
  return (
    <section id="benefits" className="bg-warm-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Editorial summary */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-sage-600">
              Benefits
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-4xl">
              Nutrition support that respects your time and well-being
            </h2>
            <p className="mt-4 text-base leading-relaxed text-charcoal-600">
              Healthy eating shouldn&apos;t feel like a second full-time job.
              NutriMate AI pairs calm visual design with structured guidance so
              you can stay nourished with less friction.
            </p>

            <div className="mt-8 rounded-2xl border border-sage-200 bg-sage-50 p-5">
              <p className="text-sm font-semibold text-sage-900">
                Built around sustainable habits
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-charcoal-600">
                Rather than short-term extremes, NutriMate AI helps you build
                repeatable meal patterns tailored to your energy, preferences,
                and schedule.
              </p>
              <a
                href="#features"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 transition-colors duration-200 hover:text-sage-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                Review all features
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Benefit cards */}
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article
                  key={benefit.id}
                  className="rounded-2xl border border-warm-border bg-warm-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-sage-300 hover:shadow-card"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cream-100 text-sage-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-charcoal-900">
                    {benefit.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal-600">
                    {benefit.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
