import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseAndValidateGeminiRecipes,
  RecipeRequestSchema,
} from './recipeSchema.ts';

describe('RecipeRequestSchema', () => {
  it('rejects empty ingredients list', () => {
    const res = RecipeRequestSchema.safeParse({
      ingredients: [],
      mealType: 'Lunch',
      cuisineFocus: 'Tamil & South Indian',
    });
    assert.equal(res.success, false);
  });

  it('accepts valid Tamil & South Indian recipe generation request', () => {
    const res = RecipeRequestSchema.safeParse({
      ingredients: ['Toor dal', 'Drumstick', 'Tomato'],
      mealType: 'Lunch',
      cuisineFocus: 'Tamil & South Indian',
      dietaryPreference: 'Vegetarian',
      maxCookingTime: 'Under 35 mins',
    });
    assert.equal(res.success, true);
  });
});

describe('parseAndValidateGeminiRecipes', () => {
  it('validates properly structured Tamil home-cooking Gemini JSON output', () => {
    const sampleJson = JSON.stringify({
      recipes: [
        {
          id: 'murungakkai-sambar',
          title: 'Murungakkai Sambar',
          cuisine: 'Tamil Home Cooking',
          cooking_time: '30 mins',
          summary: 'Classic comforting Tamil lentil and drumstick stew.',
          ingredients: [
            { item: 'Toor dal', quantity: '1/2 cup' },
            { item: 'Drumstick', quantity: '1 medium, cut into pieces' },
          ],
          steps: [
            'Pressure cook toor dal with turmeric until soft.',
            'Simmer drumstick in tamarind water with sambar powder and combine with dal.',
          ],
          nutrition_estimate: {
            calories_kcal: 210,
            carbs_g: 32,
            protein_g: 10,
            fat_g: 4.5,
            fiber_g: 7,
            basis: 'Per serving (approximate AI estimate)',
          },
          substitutions: [
            {
              original: 'Drumstick',
              substitute: 'Brinjal or Carrot',
              note: 'Similar simmering time in sambar',
            },
          ],
        },
      ],
    });

    const parsed = parseAndValidateGeminiRecipes(sampleJson, 'gemini-2.5-flash');
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.recipes.length, 1);
      assert.equal(parsed.data.recipes[0].title, 'Murungakkai Sambar');
      assert.equal(parsed.data.model, 'gemini-2.5-flash');
    }
  });

  it('accepts markdown-fenced JSON and rejects malformed or schema-invalid output', () => {
    const invalid = parseAndValidateGeminiRecipes('not valid json', 'gemini-2.5-flash');
    assert.equal(invalid.ok, false);

    const missingSteps = parseAndValidateGeminiRecipes(
      '```json\n{"recipes":[{"id":"1","title":"Rasam","cuisine":"Tamil","cooking_time":"15m","summary":"Tangy","ingredients":[{"item":"Tomato","quantity":"2"}],"steps":[],"nutrition_estimate":{"calories_kcal":80,"carbs_g":12,"protein_g":2,"fat_g":2,"fiber_g":2,"basis":"Per serving"},"substitutions":[]}]}\n```',
      'gemini-2.5-flash'
    );
    assert.equal(missingSteps.ok, false);

    const negativeCalories = parseAndValidateGeminiRecipes(
      JSON.stringify({
        recipes: [
          {
            id: '1',
            title: 'Rasam',
            cuisine: 'Tamil',
            cooking_time: '15 mins',
            summary: 'Tangy',
            ingredients: [{ item: 'Tomato', quantity: '2' }],
            steps: ['Boil and temper'],
            nutrition_estimate: {
              calories_kcal: -50,
              carbs_g: 10,
              protein_g: 2,
              fat_g: 2,
              fiber_g: 2,
              basis: 'Per serving',
            },
            substitutions: [],
          },
        ],
      }),
      'gemini-2.5-flash'
    );
    assert.equal(negativeCalories.ok, false);
  });
});
