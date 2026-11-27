import React from 'react';
import { ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NAV_LINKS } from '../data/landingContent';
import { Logo } from './Logo';

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-warm-border bg-cream-100 text-charcoal-700">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <a
              href="#top"
              className="group inline-flex rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              <Logo />
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-charcoal-600">
              Thoughtful, personalized nutrition guidance designed to support
              balanced meals and sustainable everyday habits.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 md:col-span-7 md:justify-items-end">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-900">
                Explore
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="text-charcoal-600 transition-colors duration-200 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-900">
                Navigation
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/dashboard"
                    className="text-charcoal-600 transition-colors duration-200 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
                  >
                    Dashboard
                  </Link>
                </li>
                <li>
                  <a
                    href="#top"
                    className="inline-flex items-center gap-1.5 text-charcoal-600 transition-colors duration-200 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
                  >
                    Back to top
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-warm-border pt-6 text-xs text-charcoal-600 sm:flex-row sm:items-center">
          <p>&copy; {currentYear} NutriMate AI. All rights reserved.</p>
          <p>
            General wellness &amp; nutrition guidance only; not a substitute for
            medical advice.
          </p>
        </div>
      </div>
    </footer>
  );
};
