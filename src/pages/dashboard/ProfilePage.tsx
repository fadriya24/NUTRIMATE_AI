import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  Save,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const DIETARY_OPTIONS = [
  'Balanced',
  'Vegetarian',
  'Vegan',
  'Mediterranean',
  'High-Protein',
  'Gluten-Free',
  'Dairy-Free',
];

export const ProfilePage: React.FC = () => {
  const { user, profile, updateProfile, signOut } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [dietaryPreference, setDietaryPreference] = useState(
    profile?.dietary_preference ?? ''
  );
  const [calorieGoal, setCalorieGoal] = useState(
    profile?.daily_calorie_goal ? String(profile.daily_calorie_goal) : ''
  );
  const [allergiesText, setAllergiesText] = useState(
    profile?.allergies?.join(', ') ?? ''
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? '');
      setDietaryPreference(profile.dietary_preference ?? '');
      setCalorieGoal(
        profile.daily_calorie_goal ? String(profile.daily_calorie_goal) : ''
      );
      setAllergiesText(profile.allergies?.join(', ') ?? '');
    }
  }, [profile]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus(null);

    const parsedGoal = calorieGoal.trim() ? Number(calorieGoal.trim()) : null;
    if (parsedGoal !== null && (!Number.isFinite(parsedGoal) || parsedGoal <= 0)) {
      setStatus({
        type: 'error',
        message: 'Daily calorie goal must be a positive number.',
      });
      return;
    }

    const parsedAllergies = allergiesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    setSaving(true);
    const { error } = await updateProfile({
      full_name: fullName.trim() || null,
      dietary_preference: dietaryPreference || null,
      daily_calorie_goal: parsedGoal,
      allergies: parsedAllergies,
    });
    setSaving(false);

    if (error) {
      setStatus({ type: 'error', message: error });
      return;
    }

    setStatus({
      type: 'success',
      message: 'Your profile has been saved.',
    });
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
            <User className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
              Your Profile
            </h1>
            <p className="text-sm text-charcoal-600">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-warm-border bg-cream-50 px-5 py-2.5 text-sm font-semibold text-charcoal-800 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Log Out
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:p-8"
      >
        <h2 className="text-lg font-semibold text-charcoal-900">
          Nutrition Preferences &amp; Details
        </h2>
        <p className="mt-1 text-xs text-charcoal-600">
          Stored privately in your PostgreSQL profile record under Row Level
          Security.
        </p>

        {status && (
          <div
            role="status"
            className={`mt-5 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs leading-relaxed ${
              status.type === 'success'
                ? 'border-sage-200 bg-sage-50 text-sage-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-sage-700"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
            )}
            <span>{status.message}</span>
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>

          <div>
            <label
              htmlFor="profile-diet"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Dietary Preference
            </label>
            <select
              id="profile-diet"
              value={dietaryPreference}
              onChange={(e) => setDietaryPreference(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            >
              <option value="">Not specified</option>
              {DIETARY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-calories"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Daily Calorie Target (optional)
            </label>
            <input
              id="profile-calories"
              type="number"
              min={1}
              value={calorieGoal}
              onChange={(e) => setCalorieGoal(e.target.value)}
              placeholder="e.g., 2000"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>

          <div>
            <label
              htmlFor="profile-allergies"
              className="block text-xs font-semibold text-charcoal-700"
            >
              Allergies / Foods to Avoid (comma-separated)
            </label>
            <input
              id="profile-allergies"
              type="text"
              value={allergiesText}
              onChange={(e) => setAllergiesText(e.target.value)}
              placeholder="e.g., peanuts, shellfish"
              className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-6 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-colors hover:bg-sage-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
