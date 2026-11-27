-- Phase 7: Extend public.saved_recipes for AI-generated recipe metadata,
-- ingredient substitutions, and clearly marked approximate nutrition estimates.

alter table public.saved_recipes
  add column if not exists cuisine text,
  add column if not exists nutrition_estimate jsonb,
  add column if not exists substitutions jsonb not null default '[]'::jsonb;
