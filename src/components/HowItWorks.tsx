import React, { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { WORKFLOW_STEPS } from '../data/landingContent';

export const HowItWorks: React.FC = () => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const activeStep = WORKFLOW_STEPS[activeStepIndex];
  const ActiveIcon = activeStep.icon;

  return (
    <section
      id="how-it-works"
      className="border-y border-warm-border bg-cream-100 py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sage-700">
            How It Works
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-4xl">
            Three calm steps from intention to daily routine
          </h2>
          <p className="mt-4 text-base leading-relaxed text-charcoal-600 sm:text-lg">
            Select any step below to see how NutriMate AI turns your goals into
            practical, approachable guidance.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Interactive step selector */}
          <div
            role="tablist"
            aria-label="NutriMate AI workflow steps"
            className="space-y-4 lg:col-span-6"
          >
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isSelected = index === activeStepIndex;

              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`step-panel-${step.id}`}
                  id={`step-tab-${step.id}`}
                  onClick={() => setActiveStepIndex(index)}
                  className={`flex w-full items-start gap-4 rounded-2xl border p-5 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 ${
                    isSelected
                      ? 'border-sage-400 bg-warm-card shadow-card'
                      : 'border-warm-border bg-warm-white/80 hover:border-sage-300 hover:bg-warm-card hover:shadow-soft'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                      isSelected
                        ? 'bg-sage-600 text-warm-white'
                        : 'bg-cream-100 text-sage-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-sage-600">
                        Step {step.number}
                      </span>
                      <ChevronRight
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isSelected
                            ? 'translate-x-0.5 text-sage-600'
                            : 'text-charcoal-400'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-charcoal-900 sm:text-lg">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-charcoal-600">
                      {step.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active step detail panel */}
          <div
            role="tabpanel"
            id={`step-panel-${activeStep.id}`}
            aria-labelledby={`step-tab-${activeStep.id}`}
            className="rounded-3xl border border-warm-border bg-warm-card p-7 shadow-card transition-all duration-300 sm:p-8 lg:col-span-6"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
                <ActiveIcon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-sage-600">
                  Step {activeStep.number} Overview
                </p>
                <h3 className="text-xl font-bold text-charcoal-900">
                  {activeStep.title}
                </h3>
              </div>
            </div>

            <p className="mt-5 text-base leading-relaxed text-charcoal-600">
              {activeStep.detail}
            </p>

            <div className="mt-6 rounded-2xl border border-sage-100 bg-sage-50/70 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-sage-800">
                What happens here
              </p>
              <ul className="mt-3 space-y-2.5">
                {activeStep.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-charcoal-700"
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-sage-600"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-warm-border pt-5">
              <button
                type="button"
                onClick={() =>
                  setActiveStepIndex((prev) =>
                    prev === 0 ? WORKFLOW_STEPS.length - 1 : prev - 1
                  )
                }
                className="rounded-full border border-warm-border px-4 py-2 text-sm font-medium text-charcoal-700 transition-colors duration-200 hover:bg-cream-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                Previous Step
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveStepIndex((prev) =>
                    prev === WORKFLOW_STEPS.length - 1 ? 0 : prev + 1
                  )
                }
                className="rounded-full bg-sage-600 px-5 py-2 text-sm font-semibold text-warm-white transition-colors duration-200 hover:bg-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                Next Step
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
