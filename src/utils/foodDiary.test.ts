import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  createUserFoodHistory,
  deleteUserFoodHistory,
  fetchUserFoodHistory,
  updateUserFoodHistory,
  type FoodHistoryDbClient,
} from '../services/foodHistoryRepository.ts';
import type { FoodHistoryRecord } from '../types/database.ts';
import {
  filterFoodHistoryByDate,
  summarizeRecordedNutrition,
  validateFoodDiaryInput,
} from './foodDiary.ts';

function createRlsEnforcingFoodHistoryDb(
  authenticatedUserId: string | null,
  initialRows: FoodHistoryRecord[] = []
): {
  client: FoodHistoryDbClient;
  rows: FoodHistoryRecord[];
} {
  const rows = [...initialRows];

  const client: FoodHistoryDbClient = {
    from: () => ({
      select: () => ({
        eq: (_col, requestedUserId) => ({
          order: () => ({
            order: async () => {
              if (!authenticatedUserId) {
                return { data: [], error: null };
              }
              // Simulates RLS: SELECT only returns rows where auth.uid() = user_id
              return {
                data: rows.filter(
                  (r) =>
                    r.user_id === authenticatedUserId &&
                    r.user_id === requestedUserId
                ),
                error: null,
              };
            },
          }),
        }),
      }),
      insert: (payload) => ({
        select: () => ({
          single: async () => {
            // Simulates RLS INSERT WITH CHECK (auth.uid() = user_id)
            if (
              !authenticatedUserId ||
              payload.user_id !== authenticatedUserId
            ) {
              return {
                data: null,
                error: {
                  message:
                    'new row violates row-level security policy for table "food_history"',
                },
              };
            }

            const newRow: FoodHistoryRecord = {
              id: `fh-${rows.length + 1}`,
              user_id: String(payload.user_id),
              meal_type: payload.meal_type as FoodHistoryRecord['meal_type'],
              food_name: String(payload.food_name),
              portion: String(payload.portion),
              calories: (payload.calories as number | null) ?? null,
              carbs_g: (payload.carbs_g as number | null) ?? null,
              protein_g: (payload.protein_g as number | null) ?? null,
              fat_g: (payload.fat_g as number | null) ?? null,
              fiber_g: (payload.fiber_g as number | null) ?? null,
              data_source: (payload.data_source as string | null) ?? null,
              notes: (payload.notes as string | null) ?? null,
              logged_date: String(payload.logged_date),
              logged_at: '2026-11-27T12:30:00Z',
              created_at: '2026-11-27T12:30:00Z',
            };
            rows.unshift(newRow);
            return { data: newRow, error: null };
          },
        }),
      }),
      update: (payload) => ({
        eq: (_col1, id) => ({
          eq: (_col2, userId) => ({
            select: () => ({
              single: async () => {
                // Simulates RLS UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)
                const idx = rows.findIndex(
                  (r) =>
                    r.id === id &&
                    r.user_id === userId &&
                    r.user_id === authenticatedUserId
                );
                if (idx === -1) {
                  return {
                    data: null,
                    error: {
                      message:
                        'JSON object requested, multiple (or no) rows returned',
                    },
                  };
                }
                const updated: FoodHistoryRecord = {
                  ...rows[idx],
                  ...(payload as Partial<FoodHistoryRecord>),
                };
                rows[idx] = updated;
                return { data: updated, error: null };
              },
            }),
          }),
        }),
      }),
      delete: () => ({
        eq: (_col1, id) => ({
          eq: async (_col2, userId) => {
            // Simulates RLS DELETE USING (auth.uid() = user_id)
            const idx = rows.findIndex(
              (r) =>
                r.id === id &&
                r.user_id === userId &&
                r.user_id === authenticatedUserId
            );
            if (idx === -1) {
              return { error: { message: 'Row not visible or forbidden by RLS' } };
            }
            rows.splice(idx, 1);
            return { error: null };
          },
        }),
      }),
    }),
  };

  return { client, rows };
}

describe('validateFoodDiaryInput', () => {
  it('validates food name, portion, date, and optional non-negative nutrition values', () => {
    const invalid = validateFoodDiaryInput({
      foodName: 'a',
      portion: '',
      loggedDate: '2026-02-30',
      calories: '-10',
      carbsG: 'abc',
      proteinG: '',
      fatG: '',
      fiberG: '',
    });

    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.foodName);
    assert.ok(invalid.errors.portion);
    assert.ok(invalid.errors.loggedDate);
    assert.ok(invalid.errors.calories);
    assert.ok(invalid.errors.carbsG);

    const validWithoutMacros = validateFoodDiaryInput({
      foodName: 'Curd Rice',
      portion: '1 bowl',
      loggedDate: '2026-11-27',
      calories: '',
      carbsG: '',
      proteinG: '',
      fatG: '',
      fiberG: '',
    });

    assert.equal(validWithoutMacros.valid, true);
    assert.equal(validWithoutMacros.parsedValues?.calories, null);
    assert.equal(validWithoutMacros.parsedValues?.carbs_g, null);
  });
});

describe('filterFoodHistoryByDate & summarizeRecordedNutrition', () => {
  it('filters by date and computes totals strictly from recorded values without inventing zeros', () => {
    const sample: FoodHistoryRecord[] = [
      {
        id: '1',
        user_id: 'u1',
        meal_type: 'Breakfast',
        food_name: 'Pongal',
        portion: '1 bowl',
        calories: 320,
        carbs_g: 48,
        protein_g: 9,
        fat_g: 10,
        fiber_g: null,
        data_source: 'Open Food Facts',
        notes: null,
        logged_date: '2026-11-27',
        logged_at: '2026-11-27T08:30:00Z',
        created_at: '2026-11-27T08:30:00Z',
      },
      {
        id: '2',
        user_id: 'u1',
        meal_type: 'Lunch',
        food_name: 'Sambar Rice',
        portion: '1 plate',
        calories: null,
        carbs_g: null,
        protein_g: null,
        fat_g: null,
        fiber_g: null,
        data_source: null,
        notes: null,
        logged_date: '2026-11-26',
        logged_at: '2026-11-26T13:00:00Z',
        created_at: '2026-11-26T13:00:00Z',
      },
    ];

    const filteredToday = filterFoodHistoryByDate(sample, '2026-11-27');
    assert.equal(filteredToday.length, 1);

    const summaryToday = summarizeRecordedNutrition(filteredToday);
    assert.equal(summaryToday.caloriesTotal, 320);
    assert.equal(summaryToday.fiberTotal, null);

    const summaryPreviousDay = summarizeRecordedNutrition(
      filterFoodHistoryByDate(sample, '2026-11-26')
    );
    assert.equal(summaryPreviousDay.caloriesTotal, null);
  });
});

describe('Food History CRUD & RLS permissions', () => {
  it('enforces user isolation for SELECT, INSERT, UPDATE, and DELETE', async () => {
    const userA = 'user-a';
    const userB = 'user-b';

    const store: FoodHistoryRecord[] = [];
    const dbAsUserA = createRlsEnforcingFoodHistoryDb(userA, store);

    // 1. User A creates a record
    const created = await createUserFoodHistory(dbAsUserA.client, userA, {
      meal_type: 'Evening Snack',
      food_name: 'Roasted Peanuts',
      portion: '30 g',
      calories: 170,
      protein_g: 7.5,
      logged_date: '2026-11-27',
    });
    assert.equal(created.error, null);
    assert.ok(created.data);
    assert.equal(created.data.user_id, userA);

    // 2. Spoofed insert for User B while authenticated as User A is blocked by RLS
    const spoofedInsert = await createUserFoodHistory(dbAsUserA.client, userB, {
      meal_type: 'Dinner',
      food_name: 'Spoofed Meal',
      portion: '1 serving',
      logged_date: '2026-11-27',
    });
    assert.ok(spoofedInsert.error);

    // 3. User B cannot see, update, or delete User A's record
    const dbAsUserB = createRlsEnforcingFoodHistoryDb(userB, dbAsUserA.rows);
    const listAsB = await fetchUserFoodHistory(dbAsUserB.client, userB);
    assert.equal(listAsB.data.length, 0);

    const updateAsB = await updateUserFoodHistory(
      dbAsUserB.client,
      userB,
      created.data.id,
      {
        meal_type: 'Dinner',
        food_name: 'Tampered',
        portion: '1 serving',
        logged_date: '2026-11-27',
      }
    );
    assert.ok(updateAsB.error);

    const deleteAsB = await deleteUserFoodHistory(
      dbAsUserB.client,
      userB,
      created.data.id
    );
    assert.ok(deleteAsB.error);

    // 4. User A can read, edit, and delete their own record
    const listAsA = await fetchUserFoodHistory(dbAsUserA.client, userA);
    assert.equal(listAsA.data.length, 1);

    const updatedAsA = await updateUserFoodHistory(
      dbAsUserA.client,
      userA,
      created.data.id,
      {
        meal_type: 'Evening Snack',
        food_name: 'Masala Sundal',
        portion: '1 cup',
        calories: 195,
        protein_g: 9.2,
        logged_date: '2026-11-27',
      }
    );
    assert.equal(updatedAsA.error, null);
    assert.equal(updatedAsA.data?.food_name, 'Masala Sundal');
    assert.equal(updatedAsA.data?.portion, '1 cup');

    const deletedAsA = await deleteUserFoodHistory(
      dbAsUserA.client,
      userA,
      created.data.id
    );
    assert.equal(deletedAsA.error, null);

    const afterDelete = await fetchUserFoodHistory(dbAsUserA.client, userA);
    assert.equal(afterDelete.data.length, 0);
  });

  it('verifies SQL migration enables RLS and all 4 auth.uid() policies on food_history', () => {
    const rlsSql = readFileSync(
      new URL('../../supabase/migrations/0002_rls_policies.sql', import.meta.url),
      'utf8'
    );
    assert.match(
      rlsSql,
      /alter table public\.food_history enable row level security/i
    );
    assert.match(
      rlsSql,
      /on public\.food_history[\s\S]*for select[\s\S]*auth\.uid\(\)\s*=\s*user_id/i
    );
    assert.match(
      rlsSql,
      /on public\.food_history[\s\S]*for insert[\s\S]*with check\s*\(\s*auth\.uid\(\)\s*=\s*user_id\s*\)/i
    );
    assert.match(
      rlsSql,
      /on public\.food_history[\s\S]*for update[\s\S]*auth\.uid\(\)\s*=\s*user_id/i
    );
    assert.match(
      rlsSql,
      /on public\.food_history[\s\S]*for delete[\s\S]*auth\.uid\(\)\s*=\s*user_id/i
    );
  });
});
