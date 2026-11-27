import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AssistantRequestSchema,
  extractBearerToken,
  parseAndValidateAssistantResponse,
} from './assistantSchema.ts';

describe('extractBearerToken', () => {
  it('extracts valid bearer tokens and rejects missing or malformed headers', () => {
    assert.equal(extractBearerToken(undefined), null);
    assert.equal(extractBearerToken(''), null);
    assert.equal(extractBearerToken('Basic abc123'), null);
    assert.equal(extractBearerToken('Bearer   '), null);
    assert.equal(extractBearerToken('Bearer jwt-token-123'), 'jwt-token-123');
  });
});

describe('AssistantRequestSchema', () => {
  it('validates prompt message and YYYY-MM-DD date fields', () => {
    const invalid = AssistantRequestSchema.safeParse({
      message: '   ',
      todayDate: '27-11-2026',
      tomorrowDate: '2026-11-28',
    });
    assert.equal(invalid.success, false);

    const valid = AssistantRequestSchema.safeParse({
      message: 'What can I cook with rice, eggs and tomatoes?',
      todayDate: '2026-11-27',
      tomorrowDate: '2026-11-28',
      history: [{ role: 'user', content: 'Hi' }],
    });
    assert.equal(valid.success, true);
  });
});

describe('parseAndValidateAssistantResponse', () => {
  it('validates structured reply with proposed_actions', () => {
    const raw = JSON.stringify({
      reply:
        'With rice, eggs, and tomatoes, you can make South Indian Tomato Egg Thokku served with steamed rice. Confirm below to save this recipe or schedule it.',
      category: 'cooking_ideas',
      highlights: [
        'Uses rice, eggs, and tomatoes',
        'Approx. ~420 kcal per serving (estimate)',
      ],
      proposed_actions: [
        {
          id: 'act-1',
          type: 'schedule_meal',
          meal_type: 'Lunch',
          meal_name: 'Tomato Egg Thokku with Rice',
          scheduled_date: '2026-11-28',
          scheduled_time: '13:00',
          notes: 'Balanced protein and carbs',
        },
        {
          id: 'act-2',
          type: 'save_recipe',
          title: 'South Indian Tomato Egg Thokku',
          cuisine: 'Tamil & South Indian',
          prep_time: '20 mins',
          summary: 'Spiced tomato onion gravy folded with boiled or scrambled eggs.',
          ingredients_list: ['Cooked rice — 1 cup', 'Eggs — 2', 'Tomatoes — 2'],
          instructions: [
            'Sauté onions, curry leaves, and tomatoes with spices.',
            'Fold in eggs and serve with steamed rice.',
          ],
        },
      ],
      disclaimer:
        'Nutritional details are approximate estimates for guidance only.',
    });

    const parsed = parseAndValidateAssistantResponse(raw, 'gemini-2.5-flash');
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.category, 'cooking_ideas');
      assert.equal(parsed.data.proposed_actions.length, 2);
      assert.equal(parsed.data.proposed_actions[0].type, 'schedule_meal');
    }
  });

  it('rejects invalid JSON or malformed proposed action payloads', () => {
    assert.equal(
      parseAndValidateAssistantResponse('plain text', 'gemini-2.5-flash').ok,
      false
    );

    const badAction = JSON.stringify({
      reply: 'Here is a schedule.',
      category: 'schedule_planning',
      highlights: [],
      proposed_actions: [
        {
          id: 'bad-1',
          type: 'schedule_meal',
          meal_type: 'Midnight', // invalid enum
          meal_name: 'Test',
          scheduled_date: '2026-11-28',
          scheduled_time: '13:00',
        },
      ],
    });
    assert.equal(
      parseAndValidateAssistantResponse(badAction, 'gemini-2.5-flash').ok,
      false
    );
  });
});
