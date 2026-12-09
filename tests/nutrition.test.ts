import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forGrams, macros, perServing, recipeTotals, goalStatus, kcalFromMacros } from '../src/domain/nutrition';
import { aggregateNeeds, buildShoppingRows } from '../src/domain/shopping';
import { addDays, startOfWeek, rangeDays, diffDays } from '../src/domain/dates';
import { fmt, parseNum } from '../src/utils/format';
import { close } from './helpers';

test('przykład z wymagań: 150 g produktu 200/20/10/5 na 100 g', () => {
  const r = forGrams(macros(200, 20, 10, 5), 150);
  assert.ok(close(r.kcal, 300));
  assert.ok(close(r.protein, 30));
  assert.ok(close(r.fat, 15));
  assert.ok(close(r.carbs, 7.5));
});

test('przepis sumuje wszystkie składniki, porcje dzielą wynik', () => {
  const t = recipeTotals([
    { per100: macros(250, 7.5, 3.5, 48), grams: 200 },
    { per100: macros(98, 21.5, 1.3, 0), grams: 150 },
  ]);
  assert.ok(close(t.kcal, 500 + 147));
  assert.ok(close(t.protein, 15 + 32.25));
  const p = perServing(t, 2);
  assert.ok(close(p.kcal, 323.5));
});

test('precyzja – brak zaokrągleń w obliczeniach', () => {
  const r = forGrams(macros(33.3, 1.11, 0.07, 2.22), 37);
  assert.ok(close(r.kcal, 12.321));
  assert.ok(close(r.fat, 0.0259));
});

test('status celu ±10%', () => {
  assert.equal(goalStatus(0, 2000), 'none');
  assert.equal(goalStatus(1800, 2000), 'met');
  assert.equal(goalStatus(2200, 2000), 'met');
  assert.equal(goalStatus(2201, 2000), 'over');
  assert.equal(goalStatus(1799, 2000), 'under');
  assert.equal(kcalFromMacros(10, 10, 10), 170);
});

test('agregacja zakupów sumuje ten sam produkt z wielu posiłków i uwzględnia porcje', () => {
  const pizza = { kind: 'meal' as const, portions: 1, servings: 1, ingredients: [{ productId: 1, grams: 150 }, { productId: 2, grams: 80 }] };
  const curry = { kind: 'meal' as const, portions: 2, servings: 4, ingredients: [{ productId: 1, grams: 600 }] };
  const needs = aggregateNeeds([pizza, pizza, pizza, curry, { kind: 'product', productId: 2, grams: 20 }]);
  assert.equal(needs.get(1), 450 + 300);
  assert.equal(needs.get(2), 260);
});

test('„Mam już w domu” odejmuje zapasy, ręczna ilość ma pierwszeństwo', () => {
  const needs = new Map([[1, 450], [2, 240], [3, 100]]);
  const products = new Map([1, 2, 3].map((id) => [id, { id, name: 'P' + id, category: 'mieso', unit_name: null, unit_grams: null }]));
  const rows = buildShoppingRows(needs, products, new Map([[1, 200], [3, 150]]), new Map([[2, { checked: true, hidden: false, customGrams: 500 }]]));
  const p1 = rows.toBuy.find((r) => r.productId === 1)!;
  assert.equal(p1.toBuy, 250);
  const p2 = rows.toBuy.find((r) => r.productId === 2)!;
  assert.equal(p2.toBuy, 500);
  assert.equal(p2.checked, true);
  assert.equal(rows.covered[0].productId, 3);
});

test('daty – tydzień zaczyna się w poniedziałek, przejście przez zmianę czasu', () => {
  assert.equal(startOfWeek('2026-12-09'), '2026-12-07');
  assert.equal(startOfWeek('2026-12-13'), '2026-12-07');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(rangeDays('2026-12-30', '2027-01-02').length, 4);
  assert.equal(diffDays('2027-01-01', '2026-12-25'), 7);
});

test('formatowanie liczb po polsku i parsowanie z przecinkiem', () => {
  assert.equal(fmt(7.5, 1), '7,5');
  assert.equal(fmt(7.04, 1), '7');
  assert.equal(parseNum('12,5'), 12.5);
  assert.equal(parseNum(' 3.25 '), 3.25);
  assert.equal(parseNum('abc'), null);
});
