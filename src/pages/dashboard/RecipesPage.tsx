import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Carrot,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Heart,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { generateAiRecipes } from '../../services/recipeGeneratorApi';
import type {
  GeneratedRecipe,
  RecipeNutritionEstimate,
  RecipeRequestInput,
} from '../../utils/recipeSchema';

function formatNutrientApprox(value: number | null, unit: string): string {
  if (value === null) return 'Unavailable';
  return `~${value} ${unit}`;
}

const NutritionEstimateGrid: React.FC<{
  estimate: RecipeNutritionEstimate;
}> = ({ estimate }) => (
  <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
        <Info className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
        Approximate Nutritional Estimate
      </span>
      <span className="text-[11px] font-medium text-amber-800">
        {estimate.basis}
      </span>
    </div>

    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
      <div className="rounded-xl bg-warm-white px-3 py-2 ring-1 ring-amber-200/70">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
          Calories
        </p>
        <p className="mt-0.5 text-xs font-bold text-charcoal-900">
          {formatNutrientApprox(estimate.calories_kcal, 'kcal')}
        </p>
      </div>
      <div className="rounded-xl bg-warm-white px-3 py-2 ring-1 ring-amber-200/70">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
          Carbs
        </p>
        <p className="mt-0.5 text-xs font-bold text-charcoal-900">
          {formatNutrientApprox(estimate.carbs_g, 'g')}
        </p>
      </div>
      <div className="rounded-xl bg-warm-white px-3 py-2 ring-1 ring-amber-200/70">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
          Protein
        </p>
        <p className="mt-0.5 text-xs font-bold text-charcoal-900">
          {formatNutrientApprox(estimate.protein_g, 'g')}
        </p>
      </div>
      <div className="rounded-xl bg-warm-white px-3 py-2 ring-1 ring-amber-200/70">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
          Fat
        </p>
        <p className="mt-0.5 text-xs font-bold text-charcoal-900">
          {formatNutrientApprox(estimate.fat_g, 'g')}
        </p>
      </div>
      <div className="col-span-2 rounded-xl bg-warm-white px-3 py-2 ring-1 ring-amber-200/70 sm:col-span-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
          Fiber
        </p>
        <p className="mt-0.5 text-xs font-bold text-charcoal-900">
          {formatNutrientApprox(estimate.fiber_g, 'g')}
        </p>
      </div>
    </div>
  </div>
);

export const RecipesPage: React.FC = () => {
  const { profile, session } = useAuth();
  const { ingredients, savedRecipes, addSavedRecipe, removeSavedRecipe } =
    useNutritionData();

  // Ingredient selection & generator form state
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<string[]>(
    []
  );
  const [extraIngredientsText, setExtraIngredientsText] = useState('');
  const [cuisineFocus, setCuisineFocus] =
    useState<RecipeRequestInput['cuisineFocus']>('Tamil & South Indian');
  const [mealType, setMealType] =
    useState<RecipeRequestInput['mealType']>('Any');
  const [maxCookingTime, setMaxCookingTime] = useState('');

  // Gemini generation state
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedRecipes, setGeneratedRecipes] = useState<GeneratedRecipe[]>(
    []
  );
  const [generatedModel, setGeneratedModel] = useState<string | null>(null);
  const [generatedDisclaimer, setGeneratedDisclaimer] = useState<string | null>(
    null
  );
  const [savedGeneratedIds, setSavedGeneratedIds] = useState<string[]>([]);
  const [savingRecipeId, setSavingRecipeId] = useState<string | null>(null);

  // Manual favorite save state
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualPrepTime, setManualPrepTime] = useState('');
  const [manualSummary, setManualSummary] = useState('');
  const [submittingManual, setSubmittingManual] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const combinedIngredientNames = useMemo(() => {
    const fromPantry = ingredients
      .filter((item) => selectedIngredientIds.includes(item.id))
      .map((item) => item.name.trim());

    const fromExtra = extraIngredientsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    return Array.from(new Set([...fromPantry, ...fromExtra]));
  }, [extraIngredientsText, ingredients, selectedIngredientIds]);

  const toggleIngredientSelection = (id: string) => {
    setSelectedIngredientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runRecipeGeneration = async () => {
    setGenerateError(null);
    setActionError(null);
    setActionSuccess(null);

    if (combinedIngredientNames.length === 0) {
      setGenerateError(
        'Select at least one ingredient from your pantry or enter ingredients below before requesting recipes.'
      );
      return;
    }

    setGenerating(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await generateAiRecipes(
        {
          ingredients: combinedIngredientNames.slice(0, 30),
          mealType,
          cuisineFocus,
          dietaryPreference: profile?.dietary_preference || undefined,
          maxCookingTime: maxCookingTime || undefined,
        },
        session?.access_token,
        controller.signal
      );

      setGeneratedRecipes(result.recipes);
      setGeneratedModel(result.model);
      setGeneratedDisclaimer(result.disclaimer);
      setSavedGeneratedIds([]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setGeneratedRecipes([]);
      setGenerateError(
        err instanceof Error
          ? err.message
          : 'Unable to generate recipes right now. Please try again.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateRecipes = (event: React.FormEvent) => {
    event.preventDefault();
    void runRecipeGeneration();
  };

  const handleSaveGeneratedRecipe = async (recipe: GeneratedRecipe) => {
    setActionError(null);
    setActionSuccess(null);
    setSavingRecipeId(recipe.id);

    const formattedIngredients = recipe.ingredients.map(
      (item) => `${item.item} — ${item.quantity}`
    );

    const { error } = await addSavedRecipe({
      title: recipe.title,
      cuisine: recipe.cuisine,
      summary: recipe.summary,
      prep_time: recipe.cooking_time,
      ingredients_list: formattedIngredients,
      instructions: recipe.steps,
      nutrition_estimate: recipe.nutrition_estimate,
      substitutions: recipe.substitutions,
      source: generatedModel ? `gemini:${generatedModel}` : 'gemini',
    });

    setSavingRecipeId(null);

    if (error) {
      setActionError(error);
      return;
    }

    setSavedGeneratedIds((prev) => [...prev, recipe.id]);
    setActionSuccess(`Saved "${recipe.title}" to your favorite recipes.`);
  };

  const handleManualSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = manualTitle.trim();
    if (!trimmedTitle) return;

    setActionError(null);
    setActionSuccess(null);
    setSubmittingManual(true);

    const { error } = await addSavedRecipe({
      title: trimmedTitle,
      prep_time: manualPrepTime,
      summary: manualSummary,
      source: 'manual',
    });

    setSubmittingManual(false);

    if (error) {
      setActionError(error);
      return;
    }

    setManualTitle('');
    setManualPrepTime('');
    setManualSummary('');
    setShowManualForm(false);
    setActionSuccess(`Saved "${trimmedTitle}" to your favorite recipes.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
            <ChefHat className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
              AI Recipe Generator
            </h1>
            <p className="mt-1 text-sm text-charcoal-600">
              Select your available ingredients to generate Tamil, South Indian,
              and Indian home-cooked recipes using Gemini AI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/dashboard/ingredients"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-4 py-2 text-xs font-semibold text-charcoal-800 transition-colors hover:border-sage-300 hover:bg-cream-100 sm:text-sm"
          >
            <Carrot className="h-4 w-4 text-sage-600" aria-hidden="true" />
            Pantry ({ingredients.length})
          </Link>

          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-warm-white px-4 py-2 text-xs font-semibold text-charcoal-800 transition-colors hover:bg-cream-100 sm:text-sm"
          >
            <Plus className="h-4 w-4 text-sage-600" aria-hidden="true" />
            {showManualForm ? 'Close Manual Form' : 'Add Manual Recipe'}
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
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

      {/* Optional Manual Recipe Form */}
      {showManualForm && (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-3xl border border-sage-200 bg-warm-card p-6 shadow-soft"
        >
          <h2 className="text-base font-semibold text-charcoal-900">
            Save a personal favorite recipe
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="recipe-title"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Recipe Title
              </label>
              <input
                id="recipe-title"
                type="text"
                required
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="e.g., Murungakkai Sambar"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-prep"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Cooking Time (optional)
              </label>
              <input
                id="recipe-prep"
                type="text"
                value={manualPrepTime}
                onChange={(e) => setManualPrepTime(e.target.value)}
                placeholder="e.g., 25 mins"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-summary"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Summary / Notes (optional)
              </label>
              <input
                id="recipe-summary"
                type="text"
                value={manualSummary}
                onChange={(e) => setManualSummary(e.target.value)}
                placeholder="Serving notes or key spices"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="rounded-full border border-warm-border px-4 py-2 text-xs font-semibold text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingManual}
              className="rounded-full bg-sage-600 px-5 py-2 text-xs font-semibold text-warm-white transition-colors hover:bg-sage-700 disabled:opacity-60"
            >
              {submittingManual ? 'Saving...' : 'Save Recipe'}
            </button>
          </div>
        </form>
      )}

      {/* AI Recipe Generator Request Form */}
      <form
        onSubmit={handleGenerateRecipes}
        className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              1. Select Available Ingredients
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-600">
              Pick from your saved home ingredients or type additional items.
            </p>
          </div>

          {ingredients.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedIngredientIds(ingredients.map((item) => item.id))
                }
                className="rounded-full border border-warm-border bg-cream-50 px-3 py-1 text-xs font-medium text-charcoal-700 hover:bg-cream-100"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedIngredientIds([])}
                className="rounded-full border border-warm-border bg-warm-white px-3 py-1 text-xs font-medium text-charcoal-600 hover:bg-cream-100"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {ingredients.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-sage-200 bg-cream-50/70 p-4 text-xs text-charcoal-600">
            Your saved home ingredients list is empty.{' '}
            <Link
              to="/dashboard/ingredients"
              className="font-semibold text-sage-700 hover:underline"
            >
              Add ingredients to your pantry
            </Link>{' '}
            or type available ingredients below to request Tamil &amp; Indian
            home-cooked recipes.
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {ingredients.map((item) => {
              const selected = selectedIngredientIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleIngredientSelection(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                    selected
                      ? 'border-sage-600 bg-sage-600 text-warm-white shadow-soft'
                      : 'border-warm-border bg-cream-50 text-charcoal-700 hover:border-sage-300 hover:bg-cream-100'
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{item.name}</span>
                  <span
                    className={
                      selected ? 'text-sage-100' : 'text-charcoal-400'
                    }
                  >
                    ({item.quantity})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label
              htmlFor="extra-ingredients"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Additional Ingredients (comma-separated, optional)
            </label>
            <input
              id="extra-ingredients"
              type="text"
              value={extraIngredientsText}
              onChange={(e) => setExtraIngredientsText(e.target.value)}
              placeholder="e.g., toor dal, drumstick, tomato, curry leaves"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="cuisine-focus"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Cooking Focus
            </label>
            <select
              id="cuisine-focus"
              value={cuisineFocus}
              onChange={(e) =>
                setCuisineFocus(
                  e.target.value as RecipeRequestInput['cuisineFocus']
                )
              }
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            >
              <option value="Tamil & South Indian">Tamil &amp; South Indian</option>
              <option value="South Indian">South Indian</option>
              <option value="Indian Home Cooking">Indian Home Cooking</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="recipe-meal-type"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Meal Slot
            </label>
            <select
              id="recipe-meal-type"
              value={mealType}
              onChange={(e) =>
                setMealType(e.target.value as RecipeRequestInput['mealType'])
              }
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            >
              <option value="Any">Any</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Evening Snack">Evening Snack</option>
              <option value="Dinner">Dinner</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="max-cook-time"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Time Limit
            </label>
            <select
              id="max-cook-time"
              value={maxCookingTime}
              onChange={(e) => setMaxCookingTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            >
              <option value="">Any</option>
              <option value="Under 20 mins">Under 20 mins</option>
              <option value="Under 35 mins">Under 35 mins</option>
              <option value="Under 60 mins">Under 60 mins</option>
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-charcoal-500">
            Selected: {combinedIngredientNames.length} ingredient
            {combinedIngredientNames.length === 1 ? '' : 's'}
            {profile?.dietary_preference
              ? ` • Profile preference: ${profile.dietary_preference}`
              : ''}
          </p>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-6 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {generating ? 'Generating Recipes...' : 'Generate Recipes'}
          </button>
        </div>
      </form>

      {/* Loading State */}
      {generating && (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-3xl border border-warm-border bg-warm-card p-10 text-sm font-medium text-charcoal-700 shadow-soft"
        >
          <Loader2
            className="h-5 w-5 animate-spin text-sage-600"
            aria-hidden="true"
          />
          Generating Tamil &amp; South Indian home-style recipes with Gemini...
        </div>
      )}

      {/* Error State (Zero fake fallback recipes) */}
      {!generating && generateError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <div className="flex-1">
            <p className="font-semibold">Unable to generate AI recipes</p>
            <p className="mt-1 text-xs leading-relaxed text-red-800">
              {generateError}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runRecipeGeneration()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Generated Recipes */}
      {!generating && generatedRecipes.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-charcoal-900">
                Generated Recipes
              </h2>
              {generatedDisclaimer && (
                <p className="text-xs text-charcoal-600">
                  {generatedDisclaimer}
                </p>
              )}
            </div>
            {generatedModel && (
              <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-charcoal-700">
                Model: {generatedModel}
              </span>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {generatedRecipes.map((recipe) => {
              const isSaved = savedGeneratedIds.includes(recipe.id);
              const isSaving = savingRecipeId === recipe.id;

              return (
                <article
                  key={recipe.id}
                  className="flex flex-col justify-between gap-5 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-full bg-sage-100 px-3 py-1 text-[11px] font-semibold text-sage-800">
                          {recipe.cuisine}
                        </span>
                        <h3 className="mt-2 text-xl font-bold text-charcoal-900">
                          {recipe.title}
                        </h3>
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-cream-50 px-3 py-1 text-xs font-semibold text-charcoal-700">
                        <Clock
                          className="h-3.5 w-3.5 text-sage-600"
                          aria-hidden="true"
                        />
                        {recipe.cooking_time}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-charcoal-600">
                      {recipe.summary}
                    </p>

                    {/* Ingredients */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                        Ingredients
                      </h4>
                      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {recipe.ingredients.map((ing, idx) => (
                          <li
                            key={`${recipe.id}-ing-${idx}`}
                            className="rounded-xl bg-cream-50 px-3 py-2 text-xs text-charcoal-800"
                          >
                            <span className="font-semibold">{ing.item}</span> —{' '}
                            <span className="text-charcoal-600">
                              {ing.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Preparation Steps */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                        Preparation Steps
                      </h4>
                      <ol className="mt-2 space-y-2">
                        {recipe.steps.map((step, idx) => (
                          <li
                            key={`${recipe.id}-step-${idx}`}
                            className="flex items-start gap-2.5 text-xs leading-relaxed text-charcoal-700"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage-100 text-[11px] font-bold text-sage-800">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* Approximate Nutritional Values */}
                    <NutritionEstimateGrid estimate={recipe.nutrition_estimate} />

                    {/* Ingredient Substitutions */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                        Ingredient Substitutions
                      </h4>
                      {recipe.substitutions.length === 0 ? (
                        <p className="mt-1.5 text-xs text-charcoal-500">
                          No substitutions needed for your selected ingredients.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {recipe.substitutions.map((sub, idx) => (
                            <li
                              key={`${recipe.id}-sub-${idx}`}
                              className="rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-700"
                            >
                              <span className="font-semibold">
                                {sub.original}
                              </span>{' '}
                              &rarr;{' '}
                              <span className="font-semibold text-sage-700">
                                {sub.substitute}
                              </span>{' '}
                              <span className="text-charcoal-500">
                                ({sub.note})
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end border-t border-warm-border pt-4">
                    <button
                      type="button"
                      disabled={isSaved || isSaving}
                      onClick={() => void handleSaveGeneratedRecipe(recipe)}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors ${
                        isSaved
                          ? 'bg-sage-100 text-sage-800'
                          : 'bg-sage-600 text-warm-white hover:bg-sage-700 disabled:opacity-60'
                      }`}
                    >
                      {isSaving ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {isSaved
                        ? 'Saved to Favorites'
                        : isSaving
                          ? 'Saving...'
                          : 'Save Favorite Recipe'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Favorite Recipes */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-charcoal-900">
            Saved Favorite Recipes ({savedRecipes.length})
          </h2>
        </div>

        {savedRecipes.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No saved favorite recipes yet"
            description="Generate Tamil, South Indian, or Indian home-cooking recipes above and save your favorites—or add a personal recipe manually."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {savedRecipes.map((recipe) => (
              <article
                key={recipe.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-warm-border bg-cream-50/70 p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {recipe.cuisine && (
                        <span className="inline-block rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-800">
                          {recipe.cuisine}
                        </span>
                      )}
                      <h3 className="mt-1.5 text-base font-bold text-charcoal-900">
                        {recipe.title}
                      </h3>
                      {recipe.prep_time && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sage-700">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {recipe.prep_time}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeSavedRecipe(recipe.id)}
                      aria-label={`Remove ${recipe.title}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-card text-charcoal-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {recipe.summary && (
                    <p className="text-xs leading-relaxed text-charcoal-600">
                      {recipe.summary}
                    </p>
                  )}

                  {recipe.ingredients_list?.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-700">
                        Ingredients
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-charcoal-700">
                        {recipe.ingredients_list.map((ing, idx) => (
                          <li key={`${recipe.id}-saved-ing-${idx}`}>
                            &bull; {ing}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {recipe.instructions?.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-700">
                        Preparation Steps
                      </p>
                      <ol className="mt-1.5 space-y-1 text-xs text-charcoal-700">
                        {recipe.instructions.map((step, idx) => (
                          <li key={`${recipe.id}-saved-step-${idx}`}>
                            {idx + 1}. {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {recipe.nutrition_estimate && (
                    <NutritionEstimateGrid estimate={recipe.nutrition_estimate} />
                  )}

                  {recipe.substitutions?.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-700">
                        Substitutions
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-charcoal-600">
                        {recipe.substitutions.map((sub, idx) => (
                          <li key={`${recipe.id}-saved-sub-${idx}`}>
                            <span className="font-semibold text-charcoal-800">
                              {sub.original}
                            </span>{' '}
                            &rarr; {sub.substitute} ({sub.note})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
