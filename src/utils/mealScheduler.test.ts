import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MealScheduleRecord } from '../types/database.ts';
import {
  addDaysToDateString,
  containsRestrictiveDietLanguage,
  getWeekDates,
  groupSchedulesBySlot,
  parseAndValidateMealSuggestions,
  validateMealScheduleInput,
} from './mealScheduler.ts';

describe('Calendar utilities', () => {
  it('computes Monday-Sunday week dates and shifts days cleanly', () => {
    // 2026-11-27 is a Friday -> Monday is 2026-11-23, Sunday is 2026-11-29
    const week = getWeekDates('2026-11-27');
    assert.deepEqual(week, [
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ]);

    assert.equal(addDaysToDateString('2026-11-27', 7), '2026-12-04');
    assert.equal(addDaysToDateString('2026-11-27', -1), '2026-11-26');
  });

  it('groups schedules into Breakfast, Lunch, Evening Snack, and Dinner', () => {
    const records: MealScheduleRecord[] = [
      {
        id: '1',
        user_id: 'u1',
        meal_id: null,
        meal_name: 'Idli & Sambar',
        meal_type: 'Breakfast',
        scheduled_date: '2026-11-27',
        scheduled_time: '08:30',
        notes: null,
        is_completed: false,
        created_at: '',
        updated_at: '',
      },
      {
        id: '2',
        user_id: 'u1',
        meal_id: null,
        meal_name: 'Sundal',
        meal_type: 'Snack',
        scheduled_date: '2026-11-27',
        scheduled_time: '16:30',
        notes: null,
        is_completed: false,
        created_at: '',
        updated_at: '',
      },
      {
        id: '3',
        user_id: 'u1',
        meal_id: null,
        meal_name: 'Different Day Meal',
        meal_type: 'Dinner',
        scheduled_date: '2026-11-28',
        scheduled_time: '20:00',
        notes: null,
        is_completed: false,
        created_at: '',
        updated_at: '',
      },
    ];

    const grouped = groupSchedulesBySlot(records, '2026-11-27');
    assert.equal(grouped.Breakfast.length, 1);
    assert.equal(grouped.Lunch.length, 0);
    assert.equal(grouped['Evening Snack'].length, 1);
    assert.equal(grouped['Evening Snack'][0].meal_name, 'Sundal');
    assert.equal(grouped.Dinner.length, 0);
  });
});

describe('validateMealScheduleInput', () => {
  it('validates meal name and YYYY-MM-DD date', () => {
    const invalid = validateMealScheduleInput({
      mealName: 'a',
      scheduledDate: '2026-02-30',
    });
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.mealName);
    assert.ok(invalid.errors.scheduledDate);

    const valid = validateMealScheduleInput({
      mealName: 'Millet Pongal',
      scheduledDate: '2026-11-27',
    });
    assert.equal(valid.valid, true);
  });
});

describe('Balanced meal suggestion guardrails', () => {
  it('flags restrictive diet or meal-skipping language', () => {
    assert.equal(
      containsRestrictiveDietLanguage('Skip breakfast to cut calories'),
      true
    );
    assert.equal(
      containsRestrictiveDietLanguage('Crash diet under 900 kcal'),
      true
    );
    assert.equal(
      containsRestrictiveDietLanguage('Ragi dosa with peanut chutney'),
      false
    );
  });

  it('validates balanced 4-slot suggestions and strips unsafe entries', () => {
    const raw = JSON.stringify({
      guidance_note: 'Nourishing South Indian home meals.',
      suggestions: [
        {
          id: 's1',
          scheduled_date: '2026-11-27',
          meal_type: 'Breakfast',
          meal_name: 'Pesarattu with ginger chutney',
          scheduled_time: '08:30',
          notes: 'Protein and fiber rich start.',
        },
        {
          id: 's2',
          scheduled_date: '2026-11-27',
          meal_type: 'Dinner',
          meal_name: 'Skip dinner for intermittent fasting',
          scheduled_time: '20:00',
          notes: 'Stay under 800 kcal daily.',
        },
      ],
    });

    const parsed = parseAndValidateMealSuggestions(raw, 'gemini-2.5-flash');
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.suggestions.length, 1);
      assert.equal(parsed.data.suggestions[0].meal_type, 'Breakfast');
    }
  });
});
