import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useNutritionData } from '../../context/NutritionDataContext';
import type { FoodHistoryRecord } from '../../types/database';
import { getTodayDateString } from '../../utils/date';
import {
  DIARY_SLOTS,
  filterFoodHistoryByDate,
  normalizeDiarySlot,
  summarizeRecordedNutrition,
  validateFoodDiaryInput,
  type DiaryMealSlot,
} from '../../utils/foodDiary';
import {
  addDaysToDateString,
  formatDateHeading,
} from '../../utils/mealScheduler';

export const FoodDiaryPage: React.FC = () => {
  const {
    foodHistory,
    loading: loadingHistory,
    error: contextError,
    addFoodHistory,
    updateFoodHistory,
    removeFoodHistory,
  } = useNutritionData();

  const today = getTodayDateString();

  // Date filter state ('YYYY-MM-DD' or 'all')
  const [dateFilter, setDateFilter] = useState<string | 'all'>(today);

  // Add / Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FoodHistoryRecord | null>(
    null
  );
  const [mealType, setMealType] = useState<DiaryMealSlot>('Breakfast');
  const [foodName, setFoodName] = useState('');
  const [portion, setPortion] = useState('');
  const [loggedDate, setLoggedDate] = useState(today);
  const [calories, setCalories] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [fatG, setFatG] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const filteredEntries = useMemo(
    () => filterFoodHistoryByDate(foodHistory, dateFilter),
    [dateFilter, foodHistory]
  );

  const nutritionSummary = useMemo(
    () => summarizeRecordedNutrition(filteredEntries),
    [filteredEntries]
  );

  const resetForm = () => {
    setEditingEntry(null);
    setMealType('Breakfast');
    setFoodName('');
    setPortion('');
    setLoggedDate(dateFilter === 'all' ? today : dateFilter);
    setCalories('');
    setCarbsG('');
    setProteinG('');
    setFatG('');
    setFiberG('');
    setNotes('');
    setFieldErrors({});
  };

  const openAddForm = () => {
    resetForm();
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const openEditForm = (entry: FoodHistoryRecord) => {
    resetForm();
    setEditingEntry(entry);
    setMealType(normalizeDiarySlot(entry.meal_type));
    setFoodName(entry.food_name);
    setPortion(entry.portion);
    setLoggedDate(entry.logged_date);
    setCalories(entry.calories !== null ? String(entry.calories) : '');
    setCarbsG(entry.carbs_g !== null ? String(entry.carbs_g) : '');
    setProteinG(entry.protein_g !== null ? String(entry.protein_g) : '');
    setFatG(entry.fat_g !== null ? String(entry.fat_g) : '');
    setFiberG(entry.fiber_g !== null ? String(entry.fiber_g) : '');
    setNotes(entry.notes ?? '');
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const validation = validateFoodDiaryInput({
      foodName,
      portion,
      loggedDate,
      calories,
      carbsG,
      proteinG,
      fatG,
      fiberG,
    });

    if (!validation.valid || !validation.parsedValues) {
      setFieldErrors(validation.errors as Record<string, string>);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    if (editingEntry) {
      const { error } = await updateFoodHistory(editingEntry.id, {
        meal_type: mealType,
        food_name: foodName.trim(),
        portion: portion.trim(),
        logged_date: loggedDate,
        calories: validation.parsedValues.calories,
        carbs_g: validation.parsedValues.carbs_g,
        protein_g: validation.parsedValues.protein_g,
        fat_g: validation.parsedValues.fat_g,
        fiber_g: validation.parsedValues.fiber_g,
        notes: notes.trim() || null,
      });

      setSubmitting(false);

      if (error) {
        setActionError(error);
        return;
      }

      setActionSuccess(`Updated "${foodName.trim()}" in your food diary.`);
    } else {
      const hasManualMacros = Object.values(validation.parsedValues).some(
        (v) => v !== null
      );

      const { error } = await addFoodHistory({
        meal_type: mealType,
        food_name: foodName.trim(),
        portion: portion.trim(),
        logged_date: loggedDate,
        calories: validation.parsedValues.calories,
        carbs_g: validation.parsedValues.carbs_g,
        protein_g: validation.parsedValues.protein_g,
        fat_g: validation.parsedValues.fat_g,
        fiber_g: validation.parsedValues.fiber_g,
        data_source: hasManualMacros ? 'User entry' : null,
        notes: notes.trim() || null,
      });

      setSubmitting(false);

      if (error) {
        setActionError(error);
        return;
      }

      setActionSuccess(`Recorded "${foodName.trim()}" on ${loggedDate}.`);
    }

    if (dateFilter !== 'all' && dateFilter !== loggedDate) {
      setDateFilter(loggedDate);
    }

    resetForm();
    setShowForm(false);
  };

  const handleDelete = async (entry: FoodHistoryRecord) => {
    setActionError(null);
    setActionSuccess(null);
    const { error } = await removeFoodHistory(entry.id);
    if (error) {
      setActionError(error);
      return;
    }
    if (editingEntry?.id === entry.id) {
      resetForm();
      setShowForm(false);
    }
    setActionSuccess(`Deleted "${entry.food_name}" from your food diary.`);
  };

  const shiftFilterDate = (delta: number) => {
    const base = dateFilter === 'all' ? today : dateFilter;
    setDateFilter(addDaysToDateString(base, delta));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
            Personal Food Diary
          </h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Record meals, serving quantities, and estimated nutritional
            information—filtered by date and stored privately to your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/dashboard/calculator"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-4 py-2.5 text-sm font-semibold text-charcoal-800 transition-colors hover:border-sage-300 hover:bg-cream-100"
          >
            <Calculator className="h-4 w-4 text-sage-600" aria-hidden="true" />
            Nutrition Calculator
          </Link>

          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                openAddForm();
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
          >
            {showForm ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {showForm ? 'Close Form' : 'Record Meal'}
          </button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <section
        aria-label="Filter food diary by date"
        className="rounded-3xl border border-warm-border bg-warm-card p-5 shadow-soft"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftFilterDate(-1)}
              aria-label="Previous day"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-warm-border bg-cream-50 text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="px-2">
              <p className="text-sm font-bold text-charcoal-900 sm:text-base">
                {dateFilter === 'all'
                  ? 'All Recorded Dates'
                  : formatDateHeading(dateFilter)}
              </p>
              <p className="text-xs text-charcoal-500">
                {filteredEntries.length} recorded entr
                {filteredEntries.length === 1 ? 'y' : 'ies'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => shiftFilterDate(1)}
              aria-label="Next day"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-warm-border bg-cream-50 text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDateFilter(today)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                dateFilter === today
                  ? 'border-sage-600 bg-sage-600 text-warm-white'
                  : 'border-warm-border bg-warm-white text-charcoal-700 hover:bg-cream-100'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setDateFilter('all')}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                dateFilter === 'all'
                  ? 'border-sage-600 bg-sage-600 text-warm-white'
                  : 'border-warm-border bg-warm-white text-charcoal-700 hover:bg-cream-100'
              }`}
            >
              All Dates ({foodHistory.length})
            </button>

            <label className="inline-flex items-center gap-2 rounded-xl border border-warm-border bg-warm-white px-3 py-1.5 text-xs font-medium text-charcoal-700">
              <Calendar className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" />
              <input
                type="date"
                aria-label="Filter by specific date"
                value={dateFilter === 'all' ? '' : dateFilter}
                onChange={(e) => {
                  if (e.target.value) setDateFilter(e.target.value);
                }}
                className="bg-transparent text-xs font-medium text-charcoal-900 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Recorded Nutrition Summary (strictly from actual user-recorded entries) */}
        {filteredEntries.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-warm-border pt-4 sm:grid-cols-5">
            <div className="col-span-2 rounded-2xl bg-sage-50 px-3.5 py-2.5 ring-1 ring-sage-200 sm:col-span-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-800">
                Est. Calories
              </p>
              <p className="mt-1 text-sm font-bold text-charcoal-900">
                {nutritionSummary.caloriesTotal !== null
                  ? `~${nutritionSummary.caloriesTotal} kcal`
                  : 'Not recorded'}
              </p>
            </div>
            <div className="rounded-2xl bg-cream-50 px-3.5 py-2.5 ring-1 ring-warm-border">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                Carbs
              </p>
              <p className="mt-1 text-sm font-bold text-charcoal-900">
                {nutritionSummary.carbsTotal !== null
                  ? `~${nutritionSummary.carbsTotal} g`
                  : 'Not recorded'}
              </p>
            </div>
            <div className="rounded-2xl bg-cream-50 px-3.5 py-2.5 ring-1 ring-warm-border">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                Protein
              </p>
              <p className="mt-1 text-sm font-bold text-charcoal-900">
                {nutritionSummary.proteinTotal !== null
                  ? `~${nutritionSummary.proteinTotal} g`
                  : 'Not recorded'}
              </p>
            </div>
            <div className="rounded-2xl bg-cream-50 px-3.5 py-2.5 ring-1 ring-warm-border">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                Fat
              </p>
              <p className="mt-1 text-sm font-bold text-charcoal-900">
                {nutritionSummary.fatTotal !== null
                  ? `~${nutritionSummary.fatTotal} g`
                  : 'Not recorded'}
              </p>
            </div>
            <div className="col-span-2 rounded-2xl bg-cream-50 px-3.5 py-2.5 ring-1 ring-warm-border sm:col-span-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                Fiber
              </p>
              <p className="mt-1 text-sm font-bold text-charcoal-900">
                {nutritionSummary.fiberTotal !== null
                  ? `~${nutritionSummary.fiberTotal} g`
                  : 'Not recorded'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Errors & Success Feedback */}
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

      {/* Record / Edit Entry Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl border border-sage-200 bg-warm-card p-6 shadow-soft"
        >
          <h2 className="text-base font-semibold text-charcoal-900">
            {editingEntry
              ? `Edit "${editingEntry.food_name}"`
              : 'Record a meal in your food diary'}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="diary-category"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Meal Slot
              </label>
              <select
                id="diary-category"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as DiaryMealSlot)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              >
                {DIARY_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="diary-item"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Food Name
              </label>
              <input
                id="diary-item"
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g., Lentil vegetable soup"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.foodName && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.foodName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="diary-portion"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Serving Quantity
              </label>
              <input
                id="diary-portion"
                type="text"
                required
                value={portion}
                onChange={(e) => setPortion(e.target.value)}
                placeholder="e.g., 1 bowl, 150 g"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.portion && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.portion}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="diary-date"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Date
              </label>
              <input
                id="diary-date"
                type="date"
                required
                value={loggedDate}
                onChange={(e) => setLoggedDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.loggedDate && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.loggedDate}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold text-charcoal-700">
              Estimated Nutritional Information (optional — leave blank if
              unknown)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label
                  htmlFor="diary-calories"
                  className="block text-[11px] font-medium text-charcoal-600"
                >
                  Calories (kcal)
                </label>
                <input
                  id="diary-calories"
                  type="number"
                  min="0"
                  step="any"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                />
                {fieldErrors.calories && (
                  <p className="mt-1 text-[11px] text-red-700">
                    {fieldErrors.calories}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="diary-carbs"
                  className="block text-[11px] font-medium text-charcoal-600"
                >
                  Carbs (g)
                </label>
                <input
                  id="diary-carbs"
                  type="number"
                  min="0"
                  step="any"
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                />
                {fieldErrors.carbsG && (
                  <p className="mt-1 text-[11px] text-red-700">
                    {fieldErrors.carbsG}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="diary-protein"
                  className="block text-[11px] font-medium text-charcoal-600"
                >
                  Protein (g)
                </label>
                <input
                  id="diary-protein"
                  type="number"
                  min="0"
                  step="any"
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                />
                {fieldErrors.proteinG && (
                  <p className="mt-1 text-[11px] text-red-700">
                    {fieldErrors.proteinG}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="diary-fat"
                  className="block text-[11px] font-medium text-charcoal-600"
                >
                  Fat (g)
                </label>
                <input
                  id="diary-fat"
                  type="number"
                  min="0"
                  step="any"
                  value={fatG}
                  onChange={(e) => setFatG(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                />
                {fieldErrors.fatG && (
                  <p className="mt-1 text-[11px] text-red-700">
                    {fieldErrors.fatG}
                  </p>
                )}
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="diary-fiber"
                  className="block text-[11px] font-medium text-charcoal-600"
                >
                  Fiber (g)
                </label>
                <input
                  id="diary-fiber"
                  type="number"
                  min="0"
                  step="any"
                  value={fiberG}
                  onChange={(e) => setFiberG(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                />
                {fieldErrors.fiberG && (
                  <p className="mt-1 text-[11px] text-red-700">
                    {fieldErrors.fiberG}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="diary-notes"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Notes (optional)
            </label>
            <input
              id="diary-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any context, pairing, or how you felt"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>

          <div className="mt-5 flex justify-end gap-3">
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
                : editingEntry
                  ? 'Save Changes'
                  : 'Save Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Loading Indicator */}
      {loadingHistory && (
        <div
          role="status"
          className="flex items-center gap-2.5 text-xs font-medium text-charcoal-600"
        >
          <Loader2
            className="h-4 w-4 animate-spin text-sage-600"
            aria-hidden="true"
          />
          Loading your food diary records...
        </div>
      )}

      {/* Entries List */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        {filteredEntries.length === 0 ? (
          <EmptyState
            icon={NotebookPen}
            title={
              dateFilter === 'all'
                ? 'Your food diary has no recorded meals yet'
                : `No meals recorded for ${formatDateHeading(dateFilter)}`
            }
            description={
              dateFilter === 'all'
                ? 'Record a meal manually or use the Nutrition Calculator to estimate macros and save directly to your history.'
                : 'Record a meal for this date, use the Nutrition Calculator, or switch to All Dates to inspect earlier entries.'
            }
            actionLabel="Record a meal"
            onAction={openAddForm}
          />
        ) : (
          <ul className="space-y-3">
            {filteredEntries.map((entry) => {
              const hasEstimateMetrics =
                entry.calories !== null ||
                entry.carbs_g !== null ||
                entry.protein_g !== null ||
                entry.fat_g !== null ||
                entry.fiber_g !== null;

              return (
                <li
                  key={entry.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-warm-border bg-cream-50/60 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs font-semibold text-sage-800">
                        {normalizeDiarySlot(entry.meal_type)}
                      </span>
                      <span className="text-xs text-charcoal-500">
                        {entry.logged_date} at{' '}
                        {new Date(entry.logged_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {entry.data_source && (
                        <span className="rounded-full bg-cream-100 px-2.5 py-0.5 text-[11px] font-medium text-charcoal-600">
                          Est. ({entry.data_source})
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 break-words text-base font-semibold text-charcoal-900">
                      {entry.food_name}
                    </p>
                    <p className="mt-0.5 text-xs text-charcoal-600">
                      Serving quantity: {entry.portion}
                    </p>
                    {hasEstimateMetrics && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-medium text-charcoal-700">
                        <span className="rounded-lg bg-warm-white px-2 py-1 ring-1 ring-warm-border">
                          Calories:{' '}
                          {entry.calories !== null
                            ? `~${entry.calories} kcal`
                            : 'Unavailable'}
                        </span>
                        <span className="rounded-lg bg-warm-white px-2 py-1 ring-1 ring-warm-border">
                          Carbs:{' '}
                          {entry.carbs_g !== null
                            ? `~${entry.carbs_g} g`
                            : 'Unavailable'}
                        </span>
                        <span className="rounded-lg bg-warm-white px-2 py-1 ring-1 ring-warm-border">
                          Protein:{' '}
                          {entry.protein_g !== null
                            ? `~${entry.protein_g} g`
                            : 'Unavailable'}
                        </span>
                        <span className="rounded-lg bg-warm-white px-2 py-1 ring-1 ring-warm-border">
                          Fat:{' '}
                          {entry.fat_g !== null
                            ? `~${entry.fat_g} g`
                            : 'Unavailable'}
                        </span>
                        <span className="rounded-lg bg-warm-white px-2 py-1 ring-1 ring-warm-border">
                          Fiber:{' '}
                          {entry.fiber_g !== null
                            ? `~${entry.fiber_g} g`
                            : 'Unavailable'}
                        </span>
                      </div>
                    )}
                    {entry.notes && (
                      <p className="mt-1.5 text-xs text-charcoal-500">
                        {entry.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => openEditForm(entry)}
                      aria-label={`Edit ${entry.food_name}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-warm-card px-3 py-1.5 text-xs font-medium text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(entry)}
                      aria-label={`Remove ${entry.food_name}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-warm-card px-3 py-1.5 text-xs font-medium text-charcoal-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
