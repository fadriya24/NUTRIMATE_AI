import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { askNutriMateAssistant } from '../../services/assistantApi';
import {
  type AssistantResponse,
  type ProposedAssistantAction,
} from '../../utils/assistantSchema';
import { getTodayDateString } from '../../utils/date';
import { addDaysToDateString } from '../../utils/mealScheduler';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structured?: AssistantResponse;
}

type ActionExecutionState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; message: string }
  | { status: 'failed'; message: string };

const STARTER_PROMPTS = [
  'What can I cook with rice, eggs and tomatoes?',
  'Suggest a balanced breakfast.',
  'What ingredients are available at home?',
  "Help organize tomorrow's meals.",
  'Explain the nutrition of idli and sambar.',
];

function describeProposedAction(action: ProposedAssistantAction): {
  badge: string;
  title: string;
  detail: string;
} {
  switch (action.type) {
    case 'schedule_meal':
      return {
        badge: 'Schedule Meal',
        title: `${action.meal_name} (${action.meal_type})`,
        detail: `${action.scheduled_date} at ${action.scheduled_time}${action.notes ? ` • ${action.notes}` : ''}`,
      };
    case 'add_ingredient':
      return {
        badge: 'Add Ingredient',
        title: `${action.name} (${action.quantity_value} ${action.unit})`,
        detail: `${action.category}${action.expiry_date ? ` • Exp: ${action.expiry_date}` : ''}`,
      };
    case 'log_food_history':
      return {
        badge: 'Log Food Diary',
        title: `${action.food_name} (${action.portion})`,
        detail: `${action.meal_type} • ${action.logged_date}${action.calories !== null ? ` • ~${action.calories} kcal (est.)` : ''}`,
      };
    case 'save_recipe':
      return {
        badge: 'Save Favorite Recipe',
        title: action.title,
        detail: `${action.cuisine} • ${action.prep_time}`,
      };
  }
}

export const AssistantPage: React.FC = () => {
  const { session } = useAuth();
  const {
    ingredients,
    savedRecipes,
    mealSchedules,
    foodHistory,
    addMealSchedule,
    addIngredient,
    addFoodHistory,
    addSavedRecipe,
  } = useNutritionData();

  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionStates, setActionStates] = useState<
    Record<string, ActionExecutionState>
  >({});

  const abortRef = useRef<AbortController | null>(null);

  const todayDate = getTodayDateString();
  const tomorrowDate = useMemo(
    () => addDaysToDateString(todayDate, 1),
    [todayDate]
  );

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userTurnId = `user-${Date.now()}`;
    const userTurn: ChatTurn = {
      id: userTurnId,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...turns, userTurn].slice(-12).map((t) => ({
      role: t.role,
      content: t.content,
    }));

    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setLoading(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await askNutriMateAssistant(
        {
          message: trimmed,
          todayDate,
          tomorrowDate,
          history: nextHistory.slice(0, -1),
        },
        session?.access_token,
        controller.signal
      );

      const assistantTurn: ChatTurn = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        structured: response,
      };
      setTurns((prev) => [...prev, assistantTurn]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach NutriMate AI assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendPrompt(input);
  };

  const executeProposedAction = async (
    turnId: string,
    action: ProposedAssistantAction
  ) => {
    const key = `${turnId}:${action.id}`;
    setActionStates((prev) => ({ ...prev, [key]: { status: 'saving' } }));

    let dbError: string | null = null;
    let successMsg = '';

    switch (action.type) {
      case 'schedule_meal': {
        const res = await addMealSchedule({
          meal_type: action.meal_type,
          meal_name: action.meal_name,
          scheduled_date: action.scheduled_date,
          scheduled_time: action.scheduled_time,
          notes: action.notes || undefined,
        });
        dbError = res.error;
        successMsg = `Confirmed in database: Scheduled "${action.meal_name}" for ${action.meal_type} on ${action.scheduled_date}.`;
        break;
      }
      case 'add_ingredient': {
        const res = await addIngredient({
          name: action.name,
          quantity_value: action.quantity_value,
          unit: action.unit,
          category: action.category,
          expiry_date: action.expiry_date,
        });
        dbError = res.error;
        successMsg = `Confirmed in database: Added "${action.name}" (${action.quantity_value} ${action.unit}).`;
        break;
      }
      case 'log_food_history': {
        const res = await addFoodHistory({
          meal_type: action.meal_type,
          food_name: action.food_name,
          portion: action.portion,
          logged_date: action.logged_date,
          calories: action.calories,
          data_source:
            action.calories !== null ? 'NutriMate Assistant (Est.)' : null,
          notes: action.notes || null,
        });
        dbError = res.error;
        successMsg = `Confirmed in database: Logged "${action.food_name}" to your food diary.`;
        break;
      }
      case 'save_recipe': {
        const res = await addSavedRecipe({
          title: action.title,
          cuisine: action.cuisine,
          prep_time: action.prep_time,
          summary: action.summary,
          ingredients_list: action.ingredients_list,
          instructions: action.instructions,
          source: 'assistant',
        });
        dbError = res.error;
        successMsg = `Confirmed in database: Saved "${action.title}" to favorite recipes.`;
        break;
      }
    }

    if (dbError) {
      setActionStates((prev) => ({
        ...prev,
        [key]: {
          status: 'failed',
          message: `Database operation failed: ${dbError}`,
        },
      }));
      return;
    }

    setActionStates((prev) => ({
      ...prev,
      [key]: { status: 'saved', message: successMsg },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Live Data Context Strip */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
              NutriMate AI Assistant
            </h1>
            <p className="mt-1 text-sm text-charcoal-600">
              Ask natural-language questions grounded in your real ingredients,
              saved recipes, meal schedules, and food history.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-medium text-charcoal-700">
              <span className="rounded-full bg-cream-100 px-2.5 py-1">
                {ingredients.length} ingredients
              </span>
              <span className="rounded-full bg-cream-100 px-2.5 py-1">
                {savedRecipes.length} saved recipes
              </span>
              <span className="rounded-full bg-cream-100 px-2.5 py-1">
                {mealSchedules.length} scheduled meals
              </span>
              <span className="rounded-full bg-cream-100 px-2.5 py-1">
                {foodHistory.length} food diary entries
              </span>
            </div>
          </div>
        </div>

        {turns.length > 0 && (
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              setTurns([]);
              setError(null);
              setActionStates({});
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-4 py-2 text-xs font-semibold text-charcoal-700 transition-colors hover:bg-cream-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New Chat
          </button>
        )}
      </div>

      {/* Starter Prompt Chips */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-5 shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
          Try asking
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => void sendPrompt(prompt)}
              className="rounded-full border border-warm-border bg-cream-50 px-3.5 py-1.5 text-left text-xs font-medium text-charcoal-800 transition-colors hover:border-sage-300 hover:bg-sage-50 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Thread */}
      <section className="space-y-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        {turns.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sage-200 bg-cream-50/70 px-5 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-sm font-semibold text-charcoal-900">
              Start a conversation with NutriMate AI
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-charcoal-600">
              Ask what to cook, review what is in your home pantry, organize
              tomorrow&apos;s meals, or get an explanation of a food&apos;s
              nutrition. Any suggested database actions require your confirmation
              and report real Supabase results.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex ${
                turn.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-3xl rounded-2xl p-4 sm:p-5 ${
                  turn.role === 'user'
                    ? 'bg-sage-600 text-warm-white shadow-soft'
                    : 'w-full border border-warm-border bg-cream-50/70 text-charcoal-900'
                }`}
              >
                <p className="whitespace-pre-line text-sm leading-relaxed">
                  {turn.content}
                </p>

                {turn.structured && turn.structured.highlights.length > 0 && (
                  <ul className="mt-3 space-y-1.5 rounded-xl border border-warm-border bg-warm-white p-3 text-xs text-charcoal-700">
                    {turn.structured.highlights.map((item, idx) => (
                      <li key={`${turn.id}-hl-${idx}`}>&bull; {item}</li>
                    ))}
                  </ul>
                )}

                {turn.structured &&
                  turn.structured.proposed_actions.length > 0 && (
                    <div className="mt-4 space-y-2.5 border-t border-warm-border pt-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600">
                        Proposed Actions (Confirm to Save in Database)
                      </p>

                      {turn.structured.proposed_actions.map((action) => {
                        const key = `${turn.id}:${action.id}`;
                        const execState = actionStates[key] ?? {
                          status: 'idle',
                        };
                        const info = describeProposedAction(action);

                        return (
                          <div
                            key={key}
                            className="rounded-xl border border-warm-border bg-warm-white p-3.5"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <span className="inline-block rounded-full bg-sage-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sage-800">
                                  {info.badge}
                                </span>
                                <p className="mt-1 text-xs font-semibold text-charcoal-900">
                                  {info.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-charcoal-600">
                                  {info.detail}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={
                                  execState.status === 'saving' ||
                                  execState.status === 'saved'
                                }
                                onClick={() =>
                                  void executeProposedAction(turn.id, action)
                                }
                                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                                  execState.status === 'saved'
                                    ? 'bg-sage-100 text-sage-800'
                                    : 'bg-sage-600 text-warm-white hover:bg-sage-700 disabled:opacity-60'
                                }`}
                              >
                                {execState.status === 'saving' ? (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : execState.status === 'saved' ? (
                                  <Check
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                ) : null}
                                {execState.status === 'saving'
                                  ? 'Saving...'
                                  : execState.status === 'saved'
                                    ? 'Saved'
                                    : 'Confirm & Save'}
                              </button>
                            </div>

                            {execState.status === 'saved' && (
                              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-sage-800">
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                {execState.message}
                              </p>
                            )}

                            {execState.status === 'failed' && (
                              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-red-700">
                                <AlertCircle
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                {execState.message}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                {turn.structured && (
                  <p className="mt-3 text-[11px] text-charcoal-500">
                    {turn.structured.disclaimer}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {loading && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-warm-border bg-cream-50 p-4 text-xs font-medium text-charcoal-700"
          >
            <Loader2
              className="h-4 w-4 animate-spin text-sage-600"
              aria-hidden="true"
            />
            Consulting your real kitchen &amp; nutrition records...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="flex flex-col gap-3 border-t border-warm-border pt-4 sm:flex-row"
        >
          <label htmlFor="assistant-input" className="sr-only">
            Ask NutriMate AI
          </label>
          <input
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about recipes, home ingredients, tomorrow's meals, or food nutrition..."
            maxLength={1500}
            className="flex-1 rounded-full border border-warm-border bg-warm-white px-5 py-3 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-6 py-3 text-sm font-semibold text-warm-white shadow-soft transition-colors hover:bg-sage-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            Send
          </button>
        </form>
      </section>
    </div>
  );
};
