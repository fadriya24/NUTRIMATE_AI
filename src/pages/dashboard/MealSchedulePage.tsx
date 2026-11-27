import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { generateBalancedMealSuggestions } from '../../services/mealSuggestionApi';
import type { MealScheduleRecord } from '../../types/database';
import { getTodayDateString } from '../../utils/date';
import {
  addDaysToDateString,
  DEFAULT_SLOT_TIMES,
  formatDateHeading,
  formatShortDayLabel,
  formatWeekRangeLabel,
  getWeekDates,
  groupSchedulesBySlot,
  normalizeSlotForDisplay,
  SCHEDULE_SLOTS,
  validateMealScheduleInput,
  type ScheduleSlot,
  type SuggestedScheduledMeal,
} from '../../utils/mealScheduler';

type ViewMode = 'daily' | 'weekly';

export const MealSchedulePage: React.FC = () => {
  const { profile, session } = useAuth();
  const {
    meals,
    mealSchedules,
    ingredients,
    loading: loadingSchedules,
    error: contextError,
    addMeal,
    removeMeal,
    addMealSchedule,
    addMealSchedulesBatch,
    updateMealSchedule,
    toggleMealScheduleCompleted,
    removeMealSchedule,
  } = useNutritionData();

  const today = getTodayDateString();

  // View & calendar navigation state
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(today);

  // Add / Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] =
    useState<MealScheduleRecord | null>(null);
  const [mealType, setMealType] = useState<ScheduleSlot>('Breakfast');
  const [mealName, setMealName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [scheduledTime, setScheduledTime] = useState(
    DEFAULT_SLOT_TIMES.Breakfast
  );
  const [notes, setNotes] = useState('');
  const [saveAsReusableMeal, setSaveAsReusableMeal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    mealName?: string;
    scheduledDate?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Balanced AI suggestions state
  const [generatingSuggestions, setGeneratingSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedScheduledMeal[]>([]);
  const [guidanceNote, setGuidanceNote] = useState<string | null>(null);
  const [savingSuggestionId, setSavingSuggestionId] = useState<string | null>(
    null
  );
  const [savingAllSuggestions, setSavingAllSuggestions] = useState(false);

  const suggestAbortRef = useRef<AbortController | null>(null);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekRangeLabel = useMemo(
    () => formatWeekRangeLabel(weekDates),
    [weekDates]
  );

  const dailySlots = useMemo(
    () => groupSchedulesBySlot(mealSchedules, selectedDate),
    [mealSchedules, selectedDate]
  );

  const weeklySchedulesCount = useMemo(
    () =>
      mealSchedules.filter((item) => weekDates.includes(item.scheduled_date))
        .length,
    [mealSchedules, weekDates]
  );

  const dailySchedulesCount = useMemo(
    () =>
      mealSchedules.filter((item) => item.scheduled_date === selectedDate)
        .length,
    [mealSchedules, selectedDate]
  );

  const resetForm = () => {
    setEditingSchedule(null);
    setMealType('Breakfast');
    setMealName('');
    setScheduledDate(selectedDate);
    setScheduledTime(DEFAULT_SLOT_TIMES.Breakfast);
    setNotes('');
    setSaveAsReusableMeal(false);
    setFieldErrors({});
  };

  const openAddForm = (
    slot: ScheduleSlot = 'Breakfast',
    dateForSlot: string = selectedDate
  ) => {
    resetForm();
    setMealType(slot);
    setScheduledDate(dateForSlot);
    setScheduledTime(DEFAULT_SLOT_TIMES[slot]);
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const openEditForm = (item: MealScheduleRecord) => {
    resetForm();
    const displaySlot = normalizeSlotForDisplay(item.meal_type);
    setEditingSchedule(item);
    setMealType(displaySlot);
    setMealName(item.meal_name);
    setScheduledDate(item.scheduled_date);
    setScheduledTime(item.scheduled_time ?? DEFAULT_SLOT_TIMES[displaySlot]);
    setNotes(item.notes ?? '');
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const handleSlotChange = (nextSlot: ScheduleSlot) => {
    setMealType(nextSlot);
    if (!editingSchedule) {
      setScheduledTime(DEFAULT_SLOT_TIMES[nextSlot]);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const validation = validateMealScheduleInput({
      mealName,
      scheduledDate,
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    if (editingSchedule) {
      const { error } = await updateMealSchedule(editingSchedule.id, {
        meal_type: mealType,
        meal_name: mealName.trim(),
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        notes,
      });

      setSubmitting(false);
      if (error) {
        setActionError(error);
        return;
      }

      setActionSuccess(`Updated "${mealName.trim()}" on ${scheduledDate}.`);
    } else {
      const scheduleResult = await addMealSchedule({
        meal_type: mealType,
        meal_name: mealName.trim(),
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        notes,
      });

      if (scheduleResult.error) {
        setActionError(scheduleResult.error);
        setSubmitting(false);
        return;
      }

      if (saveAsReusableMeal) {
        const mealResult = await addMeal({
          name: mealName.trim(),
          meal_type: mealType,
          description: notes,
        });
        if (mealResult.error) {
          setActionError(mealResult.error);
        }
      }

      setSubmitting(false);
      setActionSuccess(`Scheduled "${mealName.trim()}" for ${scheduledDate}.`);
    }

    resetForm();
    setShowForm(false);
  };

  const handleDeleteSchedule = async (item: MealScheduleRecord) => {
    setActionError(null);
    setActionSuccess(null);
    const { error } = await removeMealSchedule(item.id);
    if (error) {
      setActionError(error);
      return;
    }
    if (editingSchedule?.id === item.id) {
      resetForm();
      setShowForm(false);
    }
    setActionSuccess(`Removed "${item.meal_name}" from schedule.`);
  };

  const handleNavigatePrev = () => {
    setSelectedDate((prev) =>
      addDaysToDateString(prev, viewMode === 'weekly' ? -7 : -1)
    );
  };

  const handleNavigateNext = () => {
    setSelectedDate((prev) =>
      addDaysToDateString(prev, viewMode === 'weekly' ? 7 : 1)
    );
  };

  const handleGenerateSuggestions = async (scope: 'daily' | 'weekly') => {
    setSuggestionError(null);
    setActionError(null);
    setActionSuccess(null);
    setGeneratingSuggestions(true);

    suggestAbortRef.current?.abort();
    const controller = new AbortController();
    suggestAbortRef.current = controller;

    try {
      const targetDates = scope === 'weekly' ? weekDates : [selectedDate];
      const availableIngredientNames = ingredients
        .map((item) => item.name.trim())
        .filter(Boolean);

      const response = await generateBalancedMealSuggestions(
        {
          scope,
          dates: targetDates,
          availableIngredients: availableIngredientNames.slice(0, 40),
          dietaryPreference: profile?.dietary_preference || undefined,
          allergies: profile?.allergies ?? [],
        },
        session?.access_token,
        controller.signal
      );

      setSuggestions(response.suggestions);
      setGuidanceNote(response.guidance_note);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setSuggestions([]);
      setGuidanceNote(null);
      setSuggestionError(
        err instanceof Error
          ? err.message
          : 'Unable to generate balanced meal suggestions right now.'
      );
    } finally {
      setGeneratingSuggestions(false);
    }
  };

  const handleAcceptSuggestion = async (suggestion: SuggestedScheduledMeal) => {
    setActionError(null);
    setActionSuccess(null);
    setSavingSuggestionId(suggestion.id);

    const { error } = await addMealSchedule({
      meal_type: suggestion.meal_type,
      meal_name: suggestion.meal_name,
      scheduled_date: suggestion.scheduled_date,
      scheduled_time: suggestion.scheduled_time,
      notes: suggestion.notes,
    });

    setSavingSuggestionId(null);

    if (error) {
      setActionError(error);
      return;
    }

    setSuggestions((prev) => prev.filter((item) => item.id !== suggestion.id));
    setActionSuccess(
      `Added "${suggestion.meal_name}" to ${suggestion.meal_type} on ${suggestion.scheduled_date}.`
    );
  };

  const handleAcceptAllSuggestions = async () => {
    if (suggestions.length === 0) return;
    setActionError(null);
    setActionSuccess(null);
    setSavingAllSuggestions(true);

    const { error } = await addMealSchedulesBatch(
      suggestions.map((item) => ({
        meal_type: item.meal_type,
        meal_name: item.meal_name,
        scheduled_date: item.scheduled_date,
        scheduled_time: item.scheduled_time,
        notes: item.notes,
      }))
    );

    setSavingAllSuggestions(false);

    if (error) {
      setActionError(error);
      return;
    }

    const savedCount = suggestions.length;
    setSuggestions([]);
    setActionSuccess(
      `Saved ${savedCount} balanced meal${savedCount === 1 ? '' : 's'} to your schedule.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & View Switcher */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
            Daily &amp; Weekly Meal Scheduler
          </h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Plan balanced meals across Breakfast, Lunch, Evening Snack, and
            Dinner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Schedule view mode"
            className="inline-flex rounded-full border border-warm-border bg-cream-50 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'daily'
                  ? 'bg-sage-600 text-warm-white shadow-soft'
                  : 'text-charcoal-700 hover:text-charcoal-900'
              }`}
            >
              Daily View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-sage-600 text-warm-white shadow-soft'
                  : 'text-charcoal-700 hover:text-charcoal-900'
              }`}
            >
              Weekly View
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                openAddForm('Breakfast', selectedDate);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            {showForm ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {showForm ? 'Close Form' : 'Add Meal'}
          </button>
        </div>
      </div>

      {/* Calendar Navigation Bar */}
      <section
        aria-label="Calendar navigation"
        className="rounded-3xl border border-warm-border bg-warm-card p-5 shadow-soft"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNavigatePrev}
              aria-label={
                viewMode === 'weekly' ? 'Previous week' : 'Previous day'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-warm-border bg-cream-50 text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="px-2">
              <p className="text-sm font-bold text-charcoal-900 sm:text-base">
                {viewMode === 'weekly'
                  ? weekRangeLabel
                  : formatDateHeading(selectedDate)}
              </p>
              <p className="text-xs text-charcoal-500">
                {viewMode === 'weekly'
                  ? `${weeklySchedulesCount} scheduled meal${weeklySchedulesCount === 1 ? '' : 's'} this week`
                  : `${dailySchedulesCount} scheduled meal${dailySchedulesCount === 1 ? '' : 's'} this day`}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNavigateNext}
              aria-label={viewMode === 'weekly' ? 'Next week' : 'Next day'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-warm-border bg-cream-50 text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedDate === today
                  ? 'border-sage-500 bg-sage-50 text-sage-800'
                  : 'border-warm-border bg-warm-white text-charcoal-700 hover:bg-cream-100'
              }`}
            >
              Today
            </button>

            <label className="inline-flex items-center gap-2 rounded-xl border border-warm-border bg-warm-white px-3 py-1.5 text-xs font-medium text-charcoal-700">
              <Calendar className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" />
              <input
                type="date"
                aria-label="Jump to date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-transparent text-xs font-medium text-charcoal-900 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* 7-Day Interactive Strip */}
        <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDates.map((dateStr) => {
            const { weekday, dayNumber } = formatShortDayLabel(dateStr);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today;
            const countForDay = mealSchedules.filter(
              (m) => m.scheduled_date === dateStr
            ).length;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`flex flex-col items-center rounded-2xl border px-1 py-2 text-center transition-all ${
                  isSelected
                    ? 'border-sage-600 bg-sage-600 text-warm-white shadow-soft'
                    : 'border-warm-border bg-cream-50/70 text-charcoal-800 hover:border-sage-300 hover:bg-cream-100'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase ${
                    isSelected ? 'text-sage-100' : 'text-charcoal-500'
                  }`}
                >
                  {weekday}
                </span>
                <span className="mt-0.5 text-sm font-bold">{dayNumber}</span>
                <span
                  className={`mt-1 text-[10px] font-medium ${
                    isSelected
                      ? 'text-sage-100'
                      : isToday
                        ? 'text-sage-700'
                        : 'text-charcoal-400'
                  }`}
                >
                  {countForDay > 0 ? `${countForDay}•` : isToday ? 'Today' : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Error & Success Feedback */}
      {(contextError || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError ?? contextError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-sage-200 bg-sage-50 p-4 text-xs text-sage-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-sage-700"
            aria-hidden="true"
          />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Add / Edit Meal Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl border border-sage-200 bg-warm-card p-6 shadow-soft"
        >
          <h2 className="text-base font-semibold text-charcoal-900">
            {editingSchedule
              ? `Edit "${editingSchedule.meal_name}"`
              : 'Schedule a meal'}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="meal-category"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Meal Slot
              </label>
              <select
                id="meal-category"
                value={mealType}
                onChange={(e) =>
                  handleSlotChange(e.target.value as ScheduleSlot)
                }
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              >
                {SCHEDULE_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="meal-name"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Meal Name
              </label>
              <input
                id="meal-name"
                type="text"
                required
                value={mealName}
                onChange={(e) => {
                  setMealName(e.target.value);
                  if (fieldErrors.mealName) {
                    setFieldErrors((prev) => ({ ...prev, mealName: undefined }));
                  }
                }}
                placeholder="e.g., Idli with vegetable sambar"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.mealName && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.mealName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="meal-date"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Date
              </label>
              <input
                id="meal-date"
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => {
                  setScheduledDate(e.target.value);
                  if (fieldErrors.scheduledDate) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      scheduledDate: undefined,
                    }));
                  }
                }}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.scheduledDate && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.scheduledDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="meal-time"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Planned Time
              </label>
              <input
                id="meal-time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="meal-notes"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Notes (optional)
            </label>
            <input
              id="meal-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Side dish, prep reminder, or balanced pairing note"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {!editingSchedule ? (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal-700">
                <input
                  type="checkbox"
                  checked={saveAsReusableMeal}
                  onChange={(e) => setSaveAsReusableMeal(e.target.checked)}
                  className="h-4 w-4 rounded border-warm-border text-sage-600 focus:ring-sage-500"
                />
                Also save to my reusable Meals library
              </label>
            ) : (
              <span className="text-xs text-charcoal-500">
                Updating existing scheduled meal
              </span>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="rounded-full border border-warm-border px-4 py-2 text-xs font-semibold text-charcoal-700 transition-colors hover:bg-cream-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-5 py-2 text-xs font-semibold text-warm-white transition-colors hover:bg-sage-700 disabled:opacity-60"
              >
                {submitting && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {submitting
                  ? 'Saving...'
                  : editingSchedule
                    ? 'Save Changes'
                    : 'Save Meal'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Balanced AI Meal Suggestions Panel */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-charcoal-900">
                Balanced Meal Suggestions
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-charcoal-600">
                Uses your saved ingredients ({ingredients.length}) and profile
                preferences
                {profile?.dietary_preference
                  ? ` (${profile.dietary_preference})`
                  : ''}
                . Focuses on nourishing all four daily meals without
                restrictive dieting or meal skipping.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={generatingSuggestions}
              onClick={() => void handleGenerateSuggestions('daily')}
              className="inline-flex items-center gap-2 rounded-full border border-sage-300 bg-sage-50 px-4 py-2 text-xs font-semibold text-sage-800 transition-colors hover:bg-sage-100 disabled:opacity-60"
            >
              {generatingSuggestions ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Suggest Day ({selectedDate})
            </button>

            <button
              type="button"
              disabled={generatingSuggestions}
              onClick={() => void handleGenerateSuggestions('weekly')}
              className="inline-flex items-center gap-2 rounded-full bg-charcoal-800 px-4 py-2 text-xs font-semibold text-warm-white transition-colors hover:bg-charcoal-900 disabled:opacity-60"
            >
              {generatingSuggestions ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Suggest Full Week
            </button>
          </div>
        </div>

        {generatingSuggestions && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2.5 rounded-2xl border border-warm-border bg-cream-50 p-4 text-xs font-medium text-charcoal-700"
          >
            <Loader2
              className="h-4 w-4 animate-spin text-sage-600"
              aria-hidden="true"
            />
            Generating balanced Breakfast, Lunch, Evening Snack, and Dinner
            suggestions...
          </div>
        )}

        {!generatingSuggestions && suggestionError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{suggestionError}</span>
          </div>
        )}

        {!generatingSuggestions && suggestions.length > 0 && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-sage-200 bg-sage-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-medium text-sage-900">
                {guidanceNote ??
                  'Review these balanced suggestions and add them to your schedule.'}
              </p>
              <button
                type="button"
                disabled={savingAllSuggestions}
                onClick={() => void handleAcceptAllSuggestions()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-sage-600 px-4 py-2 text-xs font-semibold text-warm-white hover:bg-sage-700 disabled:opacity-60"
              >
                {savingAllSuggestions ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {savingAllSuggestions
                  ? 'Saving All...'
                  : `Add All (${suggestions.length}) to Schedule`}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {suggestions.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-warm-border bg-warm-white p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-800">
                        {item.meal_type}
                      </span>
                      <span className="text-[11px] font-medium text-charcoal-500">
                        {item.scheduled_date} &bull; {item.scheduled_time}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-charcoal-900">
                      {item.meal_name}
                    </p>
                    <p className="mt-1 text-xs text-charcoal-600">
                      {item.notes}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSuggestions((prev) =>
                          prev.filter((s) => s.id !== item.id)
                        )
                      }
                      className="rounded-full border border-warm-border px-3 py-1 text-xs font-medium text-charcoal-600 hover:bg-cream-100"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={savingSuggestionId === item.id}
                      onClick={() => void handleAcceptSuggestion(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-sage-600 px-3.5 py-1 text-xs font-semibold text-warm-white hover:bg-sage-700 disabled:opacity-60"
                    >
                      {savingSuggestionId === item.id ? (
                        <Loader2
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      )}
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Loading Indicator */}
      {loadingSchedules && (
        <div
          role="status"
          className="flex items-center gap-2.5 text-xs font-medium text-charcoal-600"
        >
          <Loader2
            className="h-4 w-4 animate-spin text-sage-600"
            aria-hidden="true"
          />
          Loading meal schedules from Supabase...
        </div>
      )}

      {/* Daily View (4 Canonical Slots) */}
      {viewMode === 'daily' && (
        <section className="space-y-4">
          {dailySchedulesCount === 0 && !loadingSchedules && (
            <div className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
              <EmptyState
                icon={CalendarDays}
                title={`No meals scheduled for ${formatDateHeading(selectedDate)}`}
                description="Add meals to Breakfast, Lunch, Evening Snack, or Dinner—or generate balanced suggestions above."
                actionLabel="Schedule Breakfast"
                onAction={() => openAddForm('Breakfast', selectedDate)}
              />
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {SCHEDULE_SLOTS.map((slot) => {
              const slotMeals = dailySlots[slot];
              return (
                <div
                  key={slot}
                  className="flex flex-col justify-between rounded-3xl border border-warm-border bg-warm-card p-5 shadow-soft"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-warm-border pb-3">
                      <div>
                        <h3 className="text-base font-bold text-charcoal-900">
                          {slot}
                        </h3>
                        <p className="text-[11px] text-charcoal-500">
                          Suggested window: {DEFAULT_SLOT_TIMES[slot]}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openAddForm(slot, selectedDate)}
                        className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-cream-50 px-3 py-1 text-xs font-semibold text-charcoal-700 transition-colors hover:border-sage-300 hover:bg-cream-100"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>

                    {slotMeals.length === 0 ? (
                      <p className="py-6 text-center text-xs text-charcoal-400">
                        Nothing scheduled for {slot.toLowerCase()} yet.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5">
                        {slotMeals.map((meal) => (
                          <li
                            key={meal.id}
                            className="flex items-start justify-between gap-3 rounded-2xl border border-warm-border bg-cream-50/70 p-3.5"
                          >
                            <div className="flex min-w-0 items-start gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleMealScheduleCompleted(
                                    meal.id,
                                    !meal.is_completed
                                  )
                                }
                                aria-label={
                                  meal.is_completed
                                    ? `Mark ${meal.meal_name} as not completed`
                                    : `Mark ${meal.meal_name} as completed`
                                }
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                  meal.is_completed
                                    ? 'border-sage-600 bg-sage-600 text-warm-white'
                                    : 'border-charcoal-400 bg-warm-white hover:border-sage-600'
                                }`}
                              >
                                {meal.is_completed && (
                                  <Check
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>

                              <div className="min-w-0">
                                <p
                                  className={`break-words text-sm font-semibold ${
                                    meal.is_completed
                                      ? 'text-charcoal-400 line-through'
                                      : 'text-charcoal-900'
                                  }`}
                                >
                                  {meal.meal_name}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-charcoal-500">
                                  {meal.scheduled_time && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock
                                        className="h-3 w-3 text-sage-600"
                                        aria-hidden="true"
                                      />
                                      {meal.scheduled_time}
                                    </span>
                                  )}
                                  {meal.notes && <span>{meal.notes}</span>}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditForm(meal)}
                                aria-label={`Edit ${meal.meal_name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-warm-border bg-warm-card text-charcoal-600 transition-colors hover:border-sage-300 hover:text-sage-800"
                              >
                                <Pencil
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteSchedule(meal)}
                                aria-label={`Delete ${meal.meal_name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-warm-border bg-warm-card text-charcoal-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Weekly View */}
      {viewMode === 'weekly' && (
        <section className="space-y-4">
          {weeklySchedulesCount === 0 && !loadingSchedules && (
            <div className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
              <EmptyState
                icon={CalendarDays}
                title={`No meals scheduled for ${weekRangeLabel}`}
                description="Use Suggest Full Week above to generate balanced meal ideas for all 7 days, or add meals to any day below."
                actionLabel="Add a meal this week"
                onAction={() => openAddForm('Breakfast', selectedDate)}
              />
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {weekDates.map((dateStr) => {
              const slots = groupSchedulesBySlot(mealSchedules, dateStr);
              const isToday = dateStr === today;

              return (
                <article
                  key={dateStr}
                  className={`flex flex-col rounded-3xl border bg-warm-card p-4 shadow-soft ${
                    dateStr === selectedDate
                      ? 'border-sage-400'
                      : 'border-warm-border'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-warm-border pb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(dateStr);
                        setViewMode('daily');
                      }}
                      className="text-left hover:text-sage-700"
                    >
                      <p className="text-xs font-bold text-charcoal-900">
                        {formatDateHeading(dateStr).split(',')[0]} &bull;{' '}
                        {dateStr.slice(5)}
                      </p>
                      {isToday && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-sage-600">
                          Today
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openAddForm('Breakfast', dateStr)}
                      aria-label={`Add meal on ${dateStr}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-warm-border bg-cream-50 text-charcoal-700 hover:bg-cream-100"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {SCHEDULE_SLOTS.map((slot) => (
                      <div
                        key={`${dateStr}-${slot}`}
                        className="rounded-2xl bg-cream-50/70 p-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-sage-800">
                            {slot}
                          </span>
                          <button
                            type="button"
                            onClick={() => openAddForm(slot, dateStr)}
                            aria-label={`Add ${slot} on ${dateStr}`}
                            className="text-[10px] font-semibold text-sage-700 hover:underline"
                          >
                            + Add
                          </button>
                        </div>

                        {slots[slot].length === 0 ? (
                          <p className="mt-1 text-[11px] text-charcoal-400">
                            Empty
                          </p>
                        ) : (
                          <ul className="mt-1.5 space-y-1.5">
                            {slots[slot].map((meal) => (
                              <li
                                key={meal.id}
                                className="flex items-start justify-between gap-1.5 rounded-xl bg-warm-white px-2.5 py-2 text-xs ring-1 ring-warm-border"
                              >
                                <button
                                  type="button"
                                  onClick={() => openEditForm(meal)}
                                  className={`min-w-0 flex-1 text-left font-medium ${
                                    meal.is_completed
                                      ? 'text-charcoal-400 line-through'
                                      : 'text-charcoal-900 hover:text-sage-700'
                                  }`}
                                >
                                  {meal.meal_name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDeleteSchedule(meal)
                                  }
                                  aria-label={`Delete ${meal.meal_name}`}
                                  className="shrink-0 text-charcoal-400 hover:text-red-600"
                                >
                                  <Trash2
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Reusable Meals Library */}
      {meals.length > 0 && (
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
          <div className="mb-4 flex items-center gap-2">
            <Utensils className="h-4 w-4 text-sage-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-charcoal-900">
              Saved Meals Library
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {meals.map((meal) => (
              <div
                key={meal.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-warm-border bg-warm-white p-4"
              >
                <div>
                  <span className="rounded-full bg-cream-100 px-2.5 py-0.5 text-[11px] font-semibold text-charcoal-700">
                    {normalizeSlotForDisplay(meal.meal_type)}
                  </span>
                  <p className="mt-1.5 text-sm font-semibold text-charcoal-900">
                    {meal.name}
                  </p>
                  {meal.description && (
                    <p className="mt-1 text-xs text-charcoal-600">
                      {meal.description}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setActionError(null);
                      setActionSuccess(null);
                      const slot = normalizeSlotForDisplay(meal.meal_type);
                      const { error } = await addMealSchedule({
                        meal_type: slot,
                        meal_name: meal.name,
                        scheduled_date: selectedDate,
                        scheduled_time: DEFAULT_SLOT_TIMES[slot],
                        notes: meal.description ?? undefined,
                        meal_id: meal.id,
                      });
                      if (error) {
                        setActionError(error);
                        return;
                      }
                      setActionSuccess(
                        `Scheduled "${meal.name}" for ${slot} on ${selectedDate}.`
                      );
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sage-700 hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Schedule for {selectedDate}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setActionError(null);
                    setActionSuccess(null);
                    const { error } = await removeMeal(meal.id);
                    if (error) {
                      setActionError(error);
                      return;
                    }
                    setActionSuccess(
                      `Deleted "${meal.name}" from your saved meals library.`
                    );
                  }}
                  aria-label={`Delete saved meal ${meal.name}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-warm-border text-charcoal-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
