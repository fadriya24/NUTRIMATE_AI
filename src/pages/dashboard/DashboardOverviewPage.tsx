import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  Calculator,
  CalendarDays,
  Carrot,
  Clock,
  Loader2,
  NotebookPen,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { getTodayDateString } from '../../utils/date';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFormattedToday(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export const DashboardOverviewPage: React.FC = () => {
  const { user, profile } = useAuth();
  const {
    mealSchedules,
    ingredients,
    foodHistory,
    savedRecipes,
    loading,
    error,
  } = useNutritionData();

  const today = getTodayDateString();
  const todaysMeals = mealSchedules.filter(
    (meal) => meal.scheduled_date === today
  );
  const todaysDiary = foodHistory.filter((entry) => entry.logged_date === today);

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || '';
  const greetingName = firstName || user?.email || '';

  const quickActions = [
    {
      label: 'AI Assistant',
      to: '/dashboard/assistant',
      icon: Bot,
      primary: true,
    },
    {
      label: 'Schedule Meal',
      to: '/dashboard/meals',
      icon: CalendarDays,
      primary: false,
    },
    {
      label: 'Calculator',
      to: '/dashboard/calculator',
      icon: Calculator,
      primary: false,
    },
    {
      label: 'Log Food Diary',
      to: '/dashboard/diary',
      icon: NotebookPen,
      primary: false,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Section + Quick Action Buttons */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-sage-50 px-3 py-1 text-xs font-semibold text-sage-700 ring-1 ring-sage-200/80">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {getFormattedToday()}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">
              {getGreeting()}
              {greetingName ? `, ${greetingName}` : ''}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-charcoal-600 sm:text-base">
              Your personal nutrition workspace—manage today&apos;s meal
              schedule, kitchen ingredients, saved recipes, and food diary.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap lg:justify-end">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 sm:text-sm ${
                    action.primary
                      ? 'bg-sage-600 text-warm-white shadow-soft hover:-translate-y-0.5 hover:bg-sage-700 hover:shadow-card'
                      : 'border border-warm-border bg-cream-50 text-charcoal-800 hover:border-sage-300 hover:bg-cream-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{action.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>Unable to load records from Supabase: {error}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-xs font-medium text-charcoal-500">
          <Loader2 className="h-4 w-4 animate-spin text-sage-600" aria-hidden="true" />
          Syncing your personal records...
        </div>
      )}

      {/* Main Dashboard Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Today's Meal Schedule */}
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-100 text-sage-700">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-charcoal-900">
                  Today&apos;s Meal Schedule
                </h2>
                <p className="text-xs text-charcoal-600">
                  {todaysMeals.length === 0
                    ? 'No meals scheduled yet'
                    : `${todaysMeals.length} meal${todaysMeals.length === 1 ? '' : 's'} planned for today`}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/meals"
              className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {todaysMeals.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Your meal schedule for today is empty"
              description="Add breakfast, lunch, dinner, or snack plans to structure your day without guesswork."
              actionLabel="Plan a meal"
              actionTo="/dashboard/meals"
            />
          ) : (
            <ul className="space-y-3">
              {todaysMeals.map((meal) => (
                <li
                  key={meal.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-warm-border bg-cream-50/60 p-4 transition-colors hover:bg-cream-50"
                >
                  <div>
                    <span className="inline-block rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-800">
                      {meal.meal_type}
                    </span>
                    <p
                      className={`mt-1.5 text-sm font-semibold ${
                        meal.is_completed
                          ? 'text-charcoal-400 line-through'
                          : 'text-charcoal-900'
                      }`}
                    >
                      {meal.meal_name}
                    </p>
                    {meal.notes && (
                      <p className="mt-1 text-xs text-charcoal-600">
                        {meal.notes}
                      </p>
                    )}
                  </div>
                  {meal.scheduled_time && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-charcoal-600">
                      <Clock className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" />
                      {meal.scheduled_time}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Ingredient Overview */}
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream-100 text-sage-700">
                <Carrot className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-charcoal-900">
                  Ingredient Overview
                </h2>
                <p className="text-xs text-charcoal-600">
                  {ingredients.length === 0
                    ? 'No pantry ingredients tracked'
                    : `${ingredients.length} ingredient${ingredients.length === 1 ? '' : 's'} saved`}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/ingredients"
              className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Link>
          </div>

          {ingredients.length === 0 ? (
            <EmptyState
              icon={Carrot}
              title="No ingredients added yet"
              description="List the fresh produce, grains, and staples you currently have on hand."
              actionLabel="Add ingredients"
              actionTo="/dashboard/ingredients"
            />
          ) : (
            <ul className="space-y-2.5">
              {ingredients.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl border border-warm-border bg-warm-white px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-charcoal-900">{item.name}</p>
                    <p className="text-xs text-charcoal-500">{item.category}</p>
                  </div>
                  <span className="rounded-full bg-cream-100 px-2.5 py-1 text-xs font-medium text-charcoal-700">
                    {item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recipe Suggestions / Saved Recipes */}
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-50 text-sage-700 ring-1 ring-sage-200/70">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-charcoal-900">
                  Recipe Suggestions
                </h2>
                <p className="text-xs text-charcoal-600">
                  {savedRecipes.length === 0
                    ? 'No saved recipes yet'
                    : `${savedRecipes.length} saved recipe${savedRecipes.length === 1 ? '' : 's'}`}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/recipes"
              className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              Open
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {savedRecipes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No recipe suggestions or saved recipes yet"
              description={
                ingredients.length === 0
                  ? 'Add ingredients to your pantry or save your favorite recipes in your personal collection.'
                  : 'Your ingredients are saved. Open Recipes to add a favorite recipe or prepare for AI recipe suggestions.'
              }
              actionLabel={
                ingredients.length === 0
                  ? 'Add ingredients first'
                  : 'Open recipes view'
              }
              actionTo={
                ingredients.length === 0
                  ? '/dashboard/ingredients'
                  : '/dashboard/recipes'
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {savedRecipes.slice(0, 4).map((recipe) => (
                <li
                  key={recipe.id}
                  className="rounded-2xl border border-warm-border bg-cream-50/70 p-4"
                >
                  <p className="text-sm font-semibold text-charcoal-900">
                    {recipe.title}
                  </p>
                  {recipe.summary && (
                    <p className="mt-1 text-xs text-charcoal-600">
                      {recipe.summary}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Food Diary Summary */}
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream-100 text-sage-700">
                <NotebookPen className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-charcoal-900">
                  Food Diary Summary
                </h2>
                <p className="text-xs text-charcoal-600">
                  {todaysDiary.length === 0
                    ? 'No entries logged today'
                    : `${todaysDiary.length} entr${todaysDiary.length === 1 ? 'y' : 'ies'} logged today`}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/diary"
              className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-warm-white px-3.5 py-1.5 text-xs font-semibold text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
            >
              Log entry
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {todaysDiary.length === 0 ? (
            <EmptyState
              icon={NotebookPen}
              title="No food diary entries for today"
              description="Record meals and snacks as you go to keep a clear, judgment-free view of your daily habits."
              actionLabel="Open food diary"
              actionTo="/dashboard/diary"
            />
          ) : (
            <ul className="space-y-2.5">
              {todaysDiary.slice(0, 4).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-warm-border bg-warm-white px-4 py-3 text-sm"
                >
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-sage-700">
                      {entry.meal_type}
                    </span>
                    <p className="font-medium text-charcoal-900">
                      {entry.food_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-charcoal-700">
                      {entry.portion}
                    </p>
                    <p className="text-[11px] text-charcoal-400">
                      {new Date(entry.logged_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
