import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createUserIngredient,
  deleteUserIngredient,
  fetchUserIngredients,
  updateUserIngredient,
  type IngredientsDbClient,
} from '../services/ingredientsRepository.ts';
import type { IngredientRecord } from '../types/database.ts';
import {
  getExpiryStatus,
  parseGeminiIngredientSuggestions,
  validateIngredientImage,
  validateIngredientInput,
} from './ingredientsManager.ts';

function createMockIngredientsDb(initialRows: IngredientRecord[] = []): {
  client: IngredientsDbClient;
  rows: IngredientRecord[];
  removedStoragePaths: string[];
} {
  const rows = [...initialRows];
  const removedStoragePaths: string[] = [];

  const client: IngredientsDbClient = {
    from: () => ({
      select: () => ({
        eq: (_col, userId) => ({
          order: async () => ({
            data: rows.filter((r) => r.user_id === userId),
            error: null,
          }),
        }),
      }),
      insert: (payload) => ({
        select: () => ({
          single: async () => {
            const newRow: IngredientRecord = {
              id: `ing-${rows.length + 1}`,
              user_id: String(payload.user_id),
              name: String(payload.name),
              quantity: String(payload.quantity),
              quantity_value: Number(payload.quantity_value),
              unit: String(payload.unit),
              category: String(payload.category),
              expiry_date: (payload.expiry_date as string | null) ?? null,
              photo_path: (payload.photo_path as string | null) ?? null,
              created_at: '2026-11-27T10:00:00Z',
              updated_at: '2026-11-27T10:00:00Z',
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
                const idx = rows.findIndex(
                  (r) => r.id === id && r.user_id === userId
                );
                if (idx === -1) {
                  return { data: null, error: { message: 'Record not found' } };
                }
                const updated: IngredientRecord = {
                  ...rows[idx],
                  ...(payload as Partial<IngredientRecord>),
                  updated_at: '2026-11-27T11:00:00Z',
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
            const idx = rows.findIndex(
              (r) => r.id === id && r.user_id === userId
            );
            if (idx === -1) {
              return { error: { message: 'Record not found' } };
            }
            rows.splice(idx, 1);
            return { error: null };
          },
        }),
      }),
    }),
    storage: {
      from: () => ({
        remove: async (paths) => {
          removedStoragePaths.push(...paths);
          return { error: null };
        },
      }),
    },
  };

  return { client, rows, removedStoragePaths };
}

describe('validateIngredientInput', () => {
  it('validates required name, positive quantity, unit, and optional expiry date', () => {
    const invalid = validateIngredientInput({
      name: 'a',
      quantityValue: '0',
      unit: '',
      category: 'Produce',
      expiryDate: 'not-a-date',
    });

    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.name);
    assert.ok(invalid.errors.quantityValue);
    assert.ok(invalid.errors.unit);
    assert.ok(invalid.errors.expiryDate);

    const valid = validateIngredientInput({
      name: 'Baby Spinach',
      quantityValue: '250',
      unit: 'g',
      category: 'Produce',
      expiryDate: '2026-12-01',
    });

    assert.equal(valid.valid, true);
    assert.equal(valid.parsedQuantityValue, 250);
  });
});

describe('validateIngredientImage', () => {
  it('accepts JPEG, PNG, and WebP files under 5 MB', () => {
    assert.equal(
      validateIngredientImage({ type: 'image/jpeg', size: 1024 * 500 }).valid,
      true
    );
    assert.equal(
      validateIngredientImage({ type: 'image/png', size: 1024 * 1024 }).valid,
      true
    );
    assert.equal(
      validateIngredientImage({ type: 'image/webp', size: 1000 }).valid,
      true
    );
  });

  it('rejects unsupported MIME types, empty files, and oversized files', () => {
    const svg = validateIngredientImage({ type: 'image/svg+xml', size: 500 });
    assert.equal(svg.valid, false);

    const empty = validateIngredientImage({ type: 'image/jpeg', size: 0 });
    assert.equal(empty.valid, false);

    const tooLarge = validateIngredientImage({
      type: 'image/png',
      size: 5 * 1024 * 1024 + 1,
    });
    assert.equal(tooLarge.valid, false);
  });
});

describe('getExpiryStatus', () => {
  it('classifies expired, expiring-soon, fresh, and none', () => {
    assert.equal(getExpiryStatus(null, '2026-11-27'), 'none');
    assert.equal(getExpiryStatus('2026-11-26', '2026-11-27'), 'expired');
    assert.equal(getExpiryStatus('2026-11-29', '2026-11-27'), 'expiring-soon');
    assert.equal(getExpiryStatus('2026-12-10', '2026-11-27'), 'fresh');
  });
});

describe('parseGeminiIngredientSuggestions', () => {
  it('parses valid fenced or plain JSON arrays and skips invalid entries', () => {
    const fenced = '```json\n[{"name":"Tomato","quantity":3,"unit":"piece","category":"Produce","note":"Red"},{"name":"x","quantity":-1}]\n```';
    const suggestions = parseGeminiIngredientSuggestions(fenced);
    assert.equal(suggestions.length, 1);
    assert.equal(suggestions[0].name, 'Tomato');
    assert.equal(suggestions[0].suggestedQuantity, 3);
    assert.equal(suggestions[0].suggestedUnit, 'piece');
    assert.equal(suggestions[0].suggestedCategory, 'Produce');
  });

  it('returns empty array on malformed output', () => {
    assert.deepEqual(parseGeminiIngredientSuggestions('not json'), []);
  });
});

describe('Ingredients CRUD repository', () => {
  it('creates, reads, updates, and deletes user-scoped ingredients and cleans up photos', async () => {
    const { client, removedStoragePaths } = createMockIngredientsDb();
    const userId = 'user-123';

    // CREATE
    const created = await createUserIngredient(client, userId, {
      name: 'Greek Yogurt',
      quantity_value: 500,
      unit: 'g',
      category: 'Dairy & Alternatives',
      expiry_date: '2026-12-05',
      photo_path: 'user-123/yogurt.jpg',
    });
    assert.equal(created.error, null);
    assert.ok(created.data);
    assert.equal(created.data.user_id, userId);
    assert.equal(created.data.quantity, '500 g');

    // READ (scoped to userId)
    const listOwn = await fetchUserIngredients(client, userId);
    assert.equal(listOwn.data.length, 1);

    const listOther = await fetchUserIngredients(client, 'other-user');
    assert.equal(listOther.data.length, 0);

    // UPDATE (fails for another user, succeeds for owner)
    const unauthorizedUpdate = await updateUserIngredient(
      client,
      'other-user',
      created.data.id,
      { name: 'Hacked' }
    );
    assert.ok(unauthorizedUpdate.error);

    const updated = await updateUserIngredient(client, userId, created.data.id, {
      name: 'Plain Greek Yogurt',
      quantity_value: 400,
      unit: 'g',
      expiry_date: '2026-12-08',
    });
    assert.equal(updated.error, null);
    assert.equal(updated.data?.name, 'Plain Greek Yogurt');
    assert.equal(updated.data?.quantity, '400 g');

    // DELETE (removes DB record + private storage photo)
    const deleted = await deleteUserIngredient(
      client,
      userId,
      created.data.id,
      created.data.photo_path
    );
    assert.equal(deleted.error, null);
    assert.deepEqual(removedStoragePaths, ['user-123/yogurt.jpg']);

    const afterDelete = await fetchUserIngredients(client, userId);
    assert.equal(afterDelete.data.length, 0);
  });
});
