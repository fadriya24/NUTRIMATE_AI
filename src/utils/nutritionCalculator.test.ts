import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateScaledNutrients,
  convertToGrams,
  normalizeOpenFoodFactsProducts,
  validateCalculatorInput,
} from './nutritionCalculator.ts';

describe('validateCalculatorInput', () => {
  it('rejects empty, short, non-numeric, out-of-range, and zero quantities', () => {
    const empty = validateCalculatorInput('', '');
    assert.equal(empty.valid, false);
    assert.ok(empty.foodNameError);
    assert.ok(empty.quantityError);

    const shortName = validateCalculatorInput('a', '-5');
    assert.equal(shortName.valid, false);
    assert.ok(shortName.foodNameError);
    assert.ok(shortName.quantityError);

    const zeroQty = validateCalculatorInput('banana', '0');
    assert.equal(zeroQty.valid, false);
    assert.equal(zeroQty.foodNameError, undefined);
    assert.ok(zeroQty.quantityError);

    const overMax = validateCalculatorInput('banana', '10001');
    assert.equal(overMax.valid, false);
    assert.ok(overMax.quantityError);

    const nonNumeric = validateCalculatorInput('banana', 'abc');
    assert.equal(nonNumeric.valid, false);
    assert.ok(nonNumeric.quantityError);
  });

  it('accepts valid food names and positive boundary quantities', () => {
    const valid = validateCalculatorInput('Rolled oats', '45.5');
    assert.equal(valid.valid, true);
    assert.equal(valid.parsedQuantity, 45.5);

    const maxBoundary = validateCalculatorInput('Water', '10000');
    assert.equal(maxBoundary.valid, true);
    assert.equal(maxBoundary.parsedQuantity, 10000);
  });
});

describe('convertToGrams', () => {
  it('converts exact weight units accurately', () => {
    const grams = convertToGrams(150, 'g', null);
    assert.equal(grams.grams, 150);
    assert.equal(grams.isApproximate, false);

    const ounces = convertToGrams(2, 'oz', null);
    assert.equal(ounces.grams, 56.7);
    assert.equal(ounces.isApproximate, false);
  });

  it('marks volume units as approximate estimates', () => {
    const cup = convertToGrams(1, 'cup', null);
    assert.equal(cup.grams, 240);
    assert.equal(cup.isApproximate, true);
  });

  it('handles serving unit with and without source serving weight', () => {
    const withServing = convertToGrams(2, 'serving', 40);
    assert.equal(withServing.grams, 80);
    assert.equal(withServing.unavailableReason, undefined);

    const withoutServing = convertToGrams(1, 'serving', null);
    assert.equal(withoutServing.grams, null);
    assert.ok(withoutServing.unavailableReason);
  });
});

describe('calculateScaledNutrients', () => {
  it('scales present nutrients and preserves unavailable nulls without inventing zeros', () => {
    const scaled = calculateScaledNutrients(
      {
        calories: 375,
        carbs_g: 66.2,
        protein_g: 13.5,
        fat_g: 6.9,
        fiber_g: null,
      },
      40
    );

    assert.equal(scaled.calories, 150);
    assert.equal(scaled.carbs_g, 26.5);
    assert.equal(scaled.protein_g, 5.4);
    assert.equal(scaled.fat_g, 2.8);
    assert.equal(scaled.fiber_g, null);
  });

  it('returns all nulls when grams is null', () => {
    const scaled = calculateScaledNutrients(
      {
        calories: 375,
        carbs_g: 66.2,
        protein_g: 13.5,
        fat_g: 6.9,
        fiber_g: 10,
      },
      null
    );

    assert.deepEqual(scaled, {
      calories: null,
      carbs_g: null,
      protein_g: null,
      fat_g: null,
      fiber_g: null,
    });
  });
});

describe('normalizeOpenFoodFactsProducts', () => {
  it('normalizes valid products and excludes entries lacking any nutrients', () => {
    const normalized = normalizeOpenFoodFactsProducts([
      {
        code: '12345',
        product_name: 'Organic Rolled Oats',
        brands: 'Example Brand',
        serving_quantity: 40,
        serving_size: '40 g',
        nutriments: {
          'energy-kcal_100g': 380,
          carbohydrates_100g: 67,
          proteins_100g: 13,
          fat_100g: 7,
        },
      },
      {
        code: '99999',
        product_name: 'Empty Nutrition Entry',
        nutriments: {},
      },
    ]);

    assert.equal(normalized.length, 1);
    assert.equal(normalized[0].name, 'Organic Rolled Oats');
    assert.equal(normalized[0].servingWeightGrams, 40);
    assert.equal(normalized[0].per100g.calories, 380);
    assert.equal(normalized[0].per100g.fiber_g, null);
  });
});
