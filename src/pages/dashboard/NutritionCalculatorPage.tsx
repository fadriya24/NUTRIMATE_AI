import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Info,
  Loader2,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { searchNutritionDatabase } from '../../services/nutritionApi';
import type { MealCategory } from '../../types/database';
import {
  calculateScaledNutrients,
  convertToGrams,
  MEASUREMENT_UNITS,
  validateCalculatorInput,
  type MeasurementUnit,
  type NutritionFoodMatch,
} from '../../utils/nutritionCalculator';

const MEAL_CATEGORIES: MealCategory[] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
];

function formatEstimate(value: number | null, unit: string): string {
  if (value === null) return 'Unavailable';
  return `~${value} ${unit}`;
}

export const NutritionCalculatorPage: React.FC = () => {
  const { session } = useAuth();
  const { addFoodHistory } = useNutritionData();

  const [foodQuery, setFoodQuery] = useState('');
  const [quantityInput, setQuantityInput] = useState('100');
  const [unit, setUnit] = useState<MeasurementUnit>('g');

  const [fieldErrors, setFieldErrors] = useState<{
    foodName?: string;
    quantity?: string;
  }>({});

  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<NutritionFoodMatch[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [providerName, setProviderName] = useState<string | null>(null);

  const [mealType, setMealType] = useState<MealCategory>('Lunch');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) ?? matches[0] ?? null,
    [matches, selectedMatchId]
  );

  const quantityValidation = useMemo(
    () => validateCalculatorInput('placeholder', quantityInput),
    [quantityInput]
  );

  const parsedQuantity = quantityValidation.parsedQuantity ?? null;

  const conversion = useMemo(() => {
    if (!selectedMatch || parsedQuantity === null) return null;
    return convertToGrams(
      parsedQuantity,
      unit,
      selectedMatch.servingWeightGrams
    );
  }, [selectedMatch, parsedQuantity, unit]);

  const scaledNutrients = useMemo(() => {
    if (!selectedMatch || !conversion) return null;
    return calculateScaledNutrients(selectedMatch.per100g, conversion.grams);
  }, [selectedMatch, conversion]);

  const handleReset = () => {
    abortRef.current?.abort();
    setFoodQuery('');
    setQuantityInput('100');
    setUnit('g');
    setFieldErrors({});
    setSearching(false);
    setHasSearched(false);
    setSearchError(null);
    setMatches([]);
    setSelectedMatchId(null);
    setProviderName(null);
    setSaveNotes('');
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const validation = validateCalculatorInput(foodQuery, quantityInput);
    if (!validation.valid) {
      setFieldErrors({
        foodName: validation.foodNameError,
        quantity: validation.quantityError,
      });
      return;
    }

    setFieldErrors({});
    setSearchError(null);
    setSearching(true);
    setHasSearched(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await searchNutritionDatabase(
        foodQuery,
        session?.access_token,
        controller.signal
      );
      setMatches(result.matches);
      setSelectedMatchId(result.matches[0]?.id ?? null);
      setProviderName(result.provider);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setMatches([]);
      setSelectedMatchId(null);
      setSearchError(
        err instanceof Error
          ? err.message
          : 'Unable to look up nutrition information right now.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleQuantityChange = (value: string) => {
    setQuantityInput(value);
    setSaveSuccess(null);
    setSaveError(null);
    if (fieldErrors.quantity || hasSearched) {
      const check = validateCalculatorInput('placeholder', value);
      setFieldErrors((prev) => ({ ...prev, quantity: check.quantityError }));
    }
  };

  const handleSaveToHistory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !selectedMatch ||
      !conversion ||
      conversion.unavailableReason ||
      !scaledNutrients ||
      parsedQuantity === null
    ) {
      return;
    }

    setSaveError(null);
    setSaveSuccess(null);
    setSaving(true);

    const portionLabel = conversion.basisLabel;
    const displayFoodName = selectedMatch.brand
      ? `${selectedMatch.name} (${selectedMatch.brand})`
      : selectedMatch.name;

    const { error } = await addFoodHistory({
      meal_type: mealType,
      food_name: displayFoodName,
      portion: portionLabel,
      calories: scaledNutrients.calories,
      carbs_g: scaledNutrients.carbs_g,
      protein_g: scaledNutrients.protein_g,
      fat_g: scaledNutrients.fat_g,
      fiber_g: scaledNutrients.fiber_g,
      data_source: selectedMatch.source,
      notes: saveNotes.trim() || undefined,
    });

    setSaving(false);

    if (error) {
      setSaveError(error);
      return;
    }

    setSaveNotes('');
    setSaveSuccess(
      `Saved "${selectedMatch.name}" (${portionLabel}) to your ${mealType} food history.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
              Nutrition Calculator
            </h1>
            <p className="mt-1 text-sm text-charcoal-600">
              Look up food database records to estimate calories,
              carbohydrates, protein, fat, and fiber, then save meals to your
              food history.
            </p>
          </div>
        </div>

        {(hasSearched || foodQuery.trim() !== '') && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-4 py-2 text-xs font-semibold text-charcoal-700 transition-colors hover:bg-cream-100 sm:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSearch}
        noValidate
        className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft"
      >
        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label
              htmlFor="calc-food-name"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Food Name
            </label>
            <input
              id="calc-food-name"
              type="text"
              value={foodQuery}
              onChange={(e) => {
                setFoodQuery(e.target.value);
                if (fieldErrors.foodName) {
                  const check = validateCalculatorInput(
                    e.target.value,
                    quantityInput
                  );
                  setFieldErrors((prev) => ({
                    ...prev,
                    foodName: check.foodNameError,
                  }));
                }
              }}
              placeholder="e.g., rolled oats, banana, greek yogurt"
              aria-invalid={Boolean(fieldErrors.foodName)}
              className={`mt-1.5 w-full rounded-xl border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 ${
                fieldErrors.foodName
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                  : 'border-warm-border focus:border-sage-500 focus:ring-sage-200'
              }`}
            />
            {fieldErrors.foodName && (
              <p className="mt-1.5 text-xs text-red-700">
                {fieldErrors.foodName}
              </p>
            )}
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="calc-quantity"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Serving Quantity
            </label>
            <input
              id="calc-quantity"
              type="number"
              step="any"
              min="0.01"
              max="10000"
              value={quantityInput}
              onChange={(e) => handleQuantityChange(e.target.value)}
              aria-invalid={Boolean(fieldErrors.quantity)}
              className={`mt-1.5 w-full rounded-xl border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:outline-none focus:ring-2 ${
                fieldErrors.quantity
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                  : 'border-warm-border focus:border-sage-500 focus:ring-sage-200'
              }`}
            />
            {fieldErrors.quantity && (
              <p className="mt-1.5 text-xs text-red-700">
                {fieldErrors.quantity}
              </p>
            )}
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="calc-unit"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Measurement Unit
            </label>
            <select
              id="calc-unit"
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value as MeasurementUnit);
                setSaveSuccess(null);
                setSaveError(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            >
              {MEASUREMENT_UNITS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-charcoal-500">
            Weight units (g, oz, kg, lb) scale directly from database per-100 g
            records; volume units use approximate equivalents.
          </p>

          <button
            type="submit"
            disabled={searching}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-6 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {searching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            {searching ? 'Searching...' : 'Calculate Nutrition'}
          </button>
        </div>
      </form>

      {/* Loading State */}
      {searching && (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-3xl border border-warm-border bg-warm-card p-10 text-sm font-medium text-charcoal-700 shadow-soft"
        >
          <Loader2
            className="h-5 w-5 animate-spin text-sage-600"
            aria-hidden="true"
          />
          Searching nutrition database for &ldquo;{foodQuery.trim()}&rdquo;...
        </div>
      )}

      {/* Error State */}
      {!searching && searchError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Nutrition lookup failed</p>
            <p className="mt-1 text-xs leading-relaxed text-red-800">
              {searchError}
            </p>
          </div>
        </div>
      )}

      {/* Initial Empty State */}
      {!searching && !searchError && !hasSearched && (
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
          <EmptyState
            icon={Calculator}
            title="Enter a food to estimate its nutrition"
            description="Search any food name, enter your serving quantity and unit, and review real database values before saving to your food history."
          />
        </section>
      )}

      {/* No Matches Empty State */}
      {!searching && !searchError && hasSearched && matches.length === 0 && (
        <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
          <EmptyState
            icon={Search}
            title={`No database matches found for "${foodQuery.trim()}"`}
            description="Try a simpler or more generic food term (for example, 'oats' instead of a long brand phrase). NutriMate AI never fabricates nutrition values when no match exists."
          />
        </section>
      )}

      {/* Results View */}
      {!searching && !searchError && selectedMatch && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Matched Food Selector */}
          <section className="min-w-0 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-charcoal-900">
                Database Matches
              </h2>
              {providerName && (
                <span className="rounded-full bg-cream-100 px-2.5 py-1 text-[11px] font-semibold text-charcoal-700">
                  {providerName}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-charcoal-600">
              Select the closest match for your food item.
            </p>

            <ul className="mt-4 space-y-2.5">
              {matches.map((match) => {
                const isSelected = match.id === selectedMatch.id;
                return (
                  <li key={match.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMatchId(match.id);
                        setSaveSuccess(null);
                        setSaveError(null);
                      }}
                      className={`w-full rounded-2xl border p-3.5 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 ${
                        isSelected
                          ? 'border-sage-500 bg-sage-50 shadow-soft'
                          : 'border-warm-border bg-warm-white hover:border-sage-300 hover:bg-cream-50'
                      }`}
                    >
                      <p className="break-words text-sm font-semibold text-charcoal-900">
                        {match.name}
                      </p>
                      <p className="mt-0.5 break-words text-xs text-charcoal-600">
                        {match.brand ? `${match.brand} • ` : ''}
                        {match.per100g.calories !== null
                          ? `~${Math.round(match.per100g.calories)} kcal / 100 g`
                          : 'Calories unavailable per 100 g'}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Nutrition Breakdown & Save to Food History */}
          <section className="min-w-0 space-y-5 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-sage-800">
                  Estimated Values &bull; {selectedMatch.source}
                </span>
                {conversion && (
                  <span className="text-xs font-medium text-charcoal-600">
                    Basis: {conversion.basisLabel}
                  </span>
                )}
              </div>

              <h2 className="mt-3 break-words text-xl font-bold text-charcoal-900">
                {selectedMatch.name}
              </h2>
              {selectedMatch.brand && (
                <p className="break-words text-xs text-charcoal-500">
                  Brand: {selectedMatch.brand}
                </p>
              )}
            </div>

            {!conversion || !scaledNutrients ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <span>
                  {quantityValidation.quantityError ??
                    'Enter a valid serving quantity greater than 0 to calculate nutrition estimates.'}
                </span>
              </div>
            ) : conversion.unavailableReason ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>{conversion.unavailableReason}</span>
              </div>
            ) : (
              <>
                {conversion.isApproximate && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      Approximate estimate: {unit} uses a standard volume/serving
                      equivalent. Switch to grams (g) or ounces (oz) for closer
                      scaling.
                    </span>
                  </div>
                )}

                {/* Nutrient Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="col-span-2 rounded-2xl border border-sage-200 bg-sage-50 p-4 sm:col-span-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-800">
                      Est. Calories
                    </p>
                    <p className="mt-1.5 text-lg font-bold text-charcoal-900">
                      {formatEstimate(scaledNutrients.calories, 'kcal')}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-warm-border bg-cream-50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
                      Carbs
                    </p>
                    <p className="mt-1.5 text-base font-bold text-charcoal-900">
                      {formatEstimate(scaledNutrients.carbs_g, 'g')}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-warm-border bg-cream-50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
                      Protein
                    </p>
                    <p className="mt-1.5 text-base font-bold text-charcoal-900">
                      {formatEstimate(scaledNutrients.protein_g, 'g')}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-warm-border bg-cream-50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
                      Fat
                    </p>
                    <p className="mt-1.5 text-base font-bold text-charcoal-900">
                      {formatEstimate(scaledNutrients.fat_g, 'g')}
                    </p>
                  </div>

                  <div className="col-span-2 rounded-2xl border border-warm-border bg-cream-50 p-4 sm:col-span-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
                      Fiber
                    </p>
                    <p className="mt-1.5 text-base font-bold text-charcoal-900">
                      {formatEstimate(scaledNutrients.fiber_g, 'g')}
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-charcoal-500">
                  Values are estimates scaled from reported per-100 g records.
                  Any field marked &ldquo;Unavailable&rdquo; was not reported by
                  this food entry.
                </p>

                {/* Save to Food History */}
                <form
                  onSubmit={handleSaveToHistory}
                  className="rounded-2xl border border-warm-border bg-warm-white p-4 sm:p-5"
                >
                  <h3 className="text-sm font-semibold text-charcoal-900">
                    Save meal to food history
                  </h3>

                  {saveError && (
                    <div
                      role="alert"
                      className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{saveError}</span>
                    </div>
                  )}

                  {saveSuccess && (
                    <div
                      role="status"
                      className="mt-3 flex flex-col gap-2 rounded-xl border border-sage-200 bg-sage-50 p-3 text-xs text-sage-900 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-sage-700"
                          aria-hidden="true"
                        />
                        {saveSuccess}
                      </span>
                      <Link
                        to="/dashboard/diary"
                        className="inline-flex shrink-0 items-center gap-1 font-semibold text-sage-700 hover:underline"
                      >
                        View Food Diary
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="calc-meal-slot"
                        className="block text-xs font-semibold text-charcoal-700"
                      >
                        Meal Slot
                      </label>
                      <select
                        id="calc-meal-slot"
                        value={mealType}
                        onChange={(e) => {
                          setMealType(e.target.value as MealCategory);
                          setSaveSuccess(null);
                        }}
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-card px-3 py-2 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
                      >
                        {MEAL_CATEGORIES.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="calc-save-notes"
                        className="block text-xs font-semibold text-charcoal-700"
                      >
                        Notes (optional)
                      </label>
                      <input
                        id="calc-save-notes"
                        type="text"
                        value={saveNotes}
                        onChange={(e) => {
                          setSaveNotes(e.target.value);
                          setSaveSuccess(null);
                        }}
                        placeholder="e.g., Post-workout snack"
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-card px-3 py-2 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-xs font-semibold text-warm-white shadow-soft transition-colors hover:bg-sage-700 disabled:opacity-60 sm:w-auto"
                    >
                      {saving ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                      )}
                      {saving ? 'Saving...' : 'Save to Food History'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
