# NutriMate AI

Personalized nutrition companion built with React, TypeScript, Tailwind CSS, Vite, Supabase (Auth, PostgreSQL with RLS, Private Storage), and Vercel Serverless Functions powered by Google Gemini (`gemini-2.5-flash`).

## Project Structure

- `api/` — Vercel Serverless Functions (Node.js ESM):
  - `api/_auth.ts` — Shared Supabase JWT verification helper (`Authorization: Bearer <token>`)
  - `api/assistant.ts` — Authenticated NutriMate AI conversational assistant
  - `api/generate-recipes.ts` — Authenticated Tamil / South Indian / Indian recipe generator
  - `api/identify-ingredients.ts` — Authenticated Gemini Vision ingredient identifier
  - `api/suggest-meal-plan.ts` — Authenticated balanced daily/weekly meal suggestions
  - `api/nutrition.ts` — Nutrition database proxy (USDA FoodData Central / Open Food Facts)
- `src/` — React + TypeScript frontend (`components/`, `context/`, `pages/`, `services/`, `types/`, `utils/`)
- `supabase/migrations/` — Ordered PostgreSQL & Storage RLS migrations (`0001`–`0007`)
- `vercel.json` — Vite build config and SPA rewrite (excluding `/api/*`)

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** in your Supabase dashboard and run the migrations in exact order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_food_history_macros.sql`
   - `supabase/migrations/0004_ingredients_manager.sql`
   - `supabase/migrations/0005_saved_recipes_ai_fields.sql`
   - `supabase/migrations/0006_meal_schedule_evening_snack.sql`
   - `supabase/migrations/0007_food_history_evening_snack.sql`
3. Under **Authentication → Providers → Email**, verify Email sign-in is enabled.
4. Under **Authentication → URL Configuration**, add your local URL (`http://localhost:5173`) and your eventual Vercel URL (`https://your-app.vercel.app`) to **Site URL** and **Redirect URLs**.
5. Copy `.env.example` to `.env.local` and fill in your public Supabase credentials:

```env
VITE_APP_NAME=NutriMate AI
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

> **Security Rule:** Never expose `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `USDA_FDC_API_KEY` in `.env.local` with a `VITE_` prefix or in frontend files.

### 3. Run Locally

```bash
# Frontend only (auth + Supabase CRUD + Open Food Facts calculator)
npm run dev

# Full stack including /api/* serverless functions
npx vercel dev
```

### 4. Tests & Production Build

```bash
npx tsc -b
npm test
npm run build
```

## Production Deployment (GitHub + Vercel)

### Step 1: Push to GitHub

1. Create a new empty repository on GitHub (do not initialize it with a README if pushing an existing repo).
2. Confirm `.env*` files (except `.env.example`) are ignored (`git status` should never list `.env` or `.env.local`).
3. Add your GitHub remote and push:

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

### Step 2: Import into Vercel

1. Sign in to [Vercel](https://vercel.com/) and click **Add New… → Project**.
2. Import your GitHub repository (`NutriMate AI`).
3. Vercel detects Vite via `vercel.json` (`Build Command: npm run build`, `Output Directory: dist`).

### Step 3: Configure Vercel Environment Variables

In Vercel **Project → Settings → Environment Variables** (for Production and Preview):

| Variable | Scope | Notes |
| :--- | :--- | :--- |
| `VITE_APP_NAME` | Client (`VITE_`) | `NutriMate AI` |
| `VITE_SUPABASE_URL` | Client (`VITE_`) | Your Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | Client (`VITE_`) | Your Supabase `anon` public key |
| `SUPABASE_URL` | Server-only | Same Supabase Project URL (used by `/api/*`) |
| `SUPABASE_ANON_KEY` | Server-only | Same Supabase `anon` public key (used by `/api/*`) |
| `GEMINI_API_KEY` | Server-only | Google AI Studio / Gemini API key |
| `GEMINI_MODEL` | Server-only *(optional)* | Defaults to `gemini-2.5-flash` |
| `USDA_FDC_API_KEY` | Server-only *(optional)* | Enables USDA FoodData Central in `/api/nutrition` |

### Step 4: Deploy & Connect Supabase Production URL

1. Click **Deploy** in Vercel.
2. Copy your live deployment URL (`https://<project>.vercel.app`) and add it to Supabase **Authentication → URL Configuration → Site URL & Redirect URLs**.
3. Verify the live site:
   - Landing page (`/`), Login (`/login`), Signup (`/signup`), and Protected Route redirect (`/dashboard` → `/login`).
   - Sign up, log in, profile update, Home Ingredients CRUD + photo upload + Gemini Vision, Nutrition Calculator, AI Recipe Generator, Meal Scheduler, Food Diary, and AI Assistant.
