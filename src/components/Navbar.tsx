import React, { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NAV_LINKS } from '../data/landingContent';
import { Logo } from './Logo';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-warm-border/80 bg-warm-white/90 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <a
          href="#top"
          className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 focus-visible:ring-offset-2 focus-visible:ring-offset-warm-white"
        >
          <Logo />
        </a>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-7 md:flex">
          <ul className="flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-md px-1 py-1 text-sm font-medium text-charcoal-600 transition-colors duration-200 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3">
            {!user && (
              <Link
                to="/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-charcoal-700 transition-colors hover:bg-cream-100 hover:text-charcoal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                Log In
              </Link>
            )}

            <Link
              to={user ? '/dashboard' : '/signup'}
              className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 focus-visible:ring-offset-2"
            >
              {user ? 'Dashboard' : 'Get Started'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          aria-label={
            mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
          }
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-card text-charcoal-800 shadow-soft transition-colors duration-200 hover:bg-cream-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </nav>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-warm-border bg-warm-white px-4 pb-5 pt-3 shadow-card md:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={closeMobileMenu}
                  className="block rounded-xl px-3.5 py-2.5 text-base font-medium text-charcoal-700 transition-colors duration-200 hover:bg-cream-100 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-warm-border pt-4">
            {!user && (
              <Link
                to="/login"
                onClick={closeMobileMenu}
                className="flex w-full items-center justify-center rounded-full border border-warm-border bg-warm-card px-5 py-2.5 text-sm font-semibold text-charcoal-800 transition-colors hover:bg-cream-100"
              >
                Log In
              </Link>
            )}
            <Link
              to={user ? '/dashboard' : '/signup'}
              onClick={closeMobileMenu}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-3 text-sm font-semibold text-warm-white shadow-soft transition-colors duration-200 hover:bg-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              {user ? 'Dashboard' : 'Get Started'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
