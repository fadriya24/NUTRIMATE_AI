import React from 'react';
import { FEATURES } from '../data/landingContent';

export const Features: React.FC = () => {
  return (
    <section
      id="features"
      className="border-t border-warm-border/70 bg-warm-white py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-sage-600">
            Features
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-4xl">
            Designed to make everyday nutrition feel simple
          </h2>
          <p className="mt-4 text-base leading-relaxed text-charcoal-600 sm:text-lg">
            Every capability in NutriMate AI centers on clarity, flexibility,
            and realistic daily habits.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                className="group flex flex-col rounded-2xl border border-warm-border bg-warm-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-sage-300 hover:shadow-card"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-50 text-sage-600 ring-1 ring-sage-200/70 transition-colors duration-200 group-hover:bg-sage-600 group-hover:text-warm-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-medium text-charcoal-600">
                    {feature.tag}
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-semibold text-charcoal-900">
                  {feature.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-charcoal-600">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
