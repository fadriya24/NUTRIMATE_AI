import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Calculator,
  CalendarDays,
  Carrot,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { DashboardNavItem } from '../../types/dashboard';
import { Logo } from '../Logo';

const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    label: 'AI Assistant',
    to: '/dashboard/assistant',
    icon: Bot,
  },
  {
    label: 'Meal Schedule',
    to: '/dashboard/meals',
    icon: CalendarDays,
  },
  {
    label: 'Calculator',
    to: '/dashboard/calculator',
    icon: Calculator,
  },
  {
    label: 'Ingredients',
    to: '/dashboard/ingredients',
    icon: Carrot,
  },
  {
    label: 'Recipes',
    to: '/dashboard/recipes',
    icon: BookOpen,
  },
  {
    label: 'Food Diary',
    to: '/dashboard/diary',
    icon: NotebookPen,
  },
  {
    label: 'Profile',
    to: '/dashboard/profile',
    icon: User,
  },
];

const MOBILE_BOTTOM_ITEMS = [
  DASHBOARD_NAV_ITEMS[0],
  DASHBOARD_NAV_ITEMS[1],
  DASHBOARD_NAV_ITEMS[2],
  DASHBOARD_NAV_ITEMS[3],
  DASHBOARD_NAV_ITEMS[6],
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/assistant': 'AI Assistant',
  '/dashboard/meals': 'Meal Schedule',
  '/dashboard/calculator': 'Nutrition Calculator',
  '/dashboard/ingredients': 'Ingredients',
  '/dashboard/recipes': 'Recipes',
  '/dashboard/diary': 'Food Diary',
  '/dashboard/profile': 'Profile',
};

export const DashboardLayout: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Dashboard';

  const displayName = profile?.full_name?.trim() || user?.email || 'Account';

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 ${
      isActive
        ? 'bg-sage-600 text-warm-white shadow-soft'
        : 'text-charcoal-700 hover:bg-cream-100 hover:text-sage-800'
    }`;

  return (
    <div className="min-h-screen bg-warm-white text-charcoal-800">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Dashboard sidebar navigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-warm-border lg:bg-warm-card"
      >
        <div className="flex h-16 items-center border-b border-warm-border px-5">
          <Link
            to="/"
            className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 px-3.5 py-5">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-charcoal-400">
            Workspace
          </p>
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-warm-border p-3.5">
          <div className="rounded-xl bg-cream-50 px-3 py-2">
            <p className="truncate text-xs font-semibold text-charcoal-900">
              {displayName}
            </p>
            {profile?.full_name && user?.email && (
              <p className="truncate text-[11px] text-charcoal-500">
                {user.email}
              </p>
            )}
          </div>

          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-charcoal-600 transition-colors duration-200 hover:bg-cream-100 hover:text-charcoal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-charcoal-600 transition-colors duration-200 hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Top Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-warm-border bg-warm-white/95 px-4 backdrop-blur-md sm:px-6 lg:hidden">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <Logo />
          </Link>
          <span className="hidden text-xs font-medium text-charcoal-400 sm:inline">
            / {currentTitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/dashboard/profile"
            aria-label="Open profile"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-card text-charcoal-700 shadow-soft transition-colors hover:bg-cream-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-controls="mobile-dashboard-drawer"
            aria-label={
              drawerOpen ? 'Close dashboard menu' : 'Open dashboard menu'
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-card text-charcoal-800 shadow-soft transition-colors duration-200 hover:bg-cream-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            {drawerOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Slide-over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-charcoal-900/35 backdrop-blur-sm"
          />
          <nav
            id="mobile-dashboard-drawer"
            aria-label="Mobile dashboard navigation"
            className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-warm-border bg-warm-card shadow-lift"
          >
            <div className="flex h-16 items-center justify-between border-b border-warm-border px-5">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                <Logo />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close dashboard menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-charcoal-600 transition-colors hover:bg-cream-100 hover:text-charcoal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-1.5 px-3.5 py-5">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-charcoal-400">
                Workspace
              </p>
              {DASHBOARD_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={navLinkClass}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-warm-border p-3.5">
              <div className="rounded-xl bg-cream-50 px-3 py-2">
                <p className="truncate text-xs font-semibold text-charcoal-900">
                  {displayName}
                </p>
              </div>
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-charcoal-600 transition-colors duration-200 hover:bg-cream-100 hover:text-charcoal-900"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Back to Home</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-charcoal-600 transition-colors duration-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:py-8 sm:pb-12 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-warm-border bg-warm-card/95 backdrop-blur-md sm:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors duration-200 ${
                    isActive
                      ? 'text-sage-700'
                      : 'text-charcoal-500 hover:text-charcoal-800'
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="truncate px-1">
                  {item.label === 'Meal Schedule'
                    ? 'Meals'
                    : item.label === 'Food Diary'
                      ? 'Diary'
                      : item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
