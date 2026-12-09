/**
 * Testy integracyjne na prawdziwej bazie SQLite i prawdziwych repozytoriach –
 * odtwarzają najważniejszy scenariusz użytkowania z wymagań.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, testDb } from './helpers';
import { listProducts, saveProduct, archiveProduct, findProductByBarcode } from '../src/repo/products';
import { saveMeal, getMeal, listMeals, duplicateMeal, deleteMeal, toggleMealFavorite } from '../src/repo/meals';
import { addMealToDiary, addProductToDiary, addQuickEntry, dayTotals, listDiary, updateDiaryEntry, copyDiaryEntry, deleteDiaryEntry } from '../src/repo/diary';
import {
  addPlanEntry, listPlan, copyPlanDay, copyPlanWeek, deletePlanEntry, markPlanEaten, markPlanDayEaten, unmarkPlanEaten, copyDiaryDayToPlan, planTotals,
} from '../src/repo/plan';
import { buildShoppingList, setPantry, setChecked, setHidden, setCustomGrams, addManualItem, shoppingListText, resetShoppingState, moveCheckedToPantry } from '../src/repo/shopping';
import { getGoal, setGoal } from '../src/repo/goals';
import { summary, weeklyStats, monthlyStats } from '../src/repo/stats';
import { saveTemplateFromPlan, applyTemplate, listTemplates } from '../src/repo/templates';
import { exportBackup, parseBackup, restoreBackup, exportDiaryCsv } from '../src/repo/backup';
import { mapOffProduct } from '../src/services/openFoodFacts';
import type { Db } from '../src/db/types';

async function pid(db: Db, name: string) {
  const p = (await listProducts(db, { search: name }))[0];
  assert.ok(p, 'brak produktu ' + name);
  return p.id;
}

async function makePizza(db: Db) {
  return saveMeal(db, {
    name: 'Pizza z kurczakiem',
    servings: 1,
    tag: 'Obiad',
    ingredients: [
      { product_id: await pid(db, 'Ciasto na pizzę'), grams: 200 },
      { product_id: await pid(db, 'Pierś z kurczaka'), grams: 150 },
      { product_id: await pid(db, 'Mozzarella'), grams: 80 },
      { product_id: await pid(db, 'Sos pomidorowy do pizzy'), grams: 50 },
    ],
  });
}

test('baza startowa zawiera produkty i cel domyślny', async () => {
  const db = await testDb();
  assert.ok((await listProducts(db)).length > 80);
  const g = await getGoal(db, '2026-12-09');
  assert.equal(g.kcal, 2200);
});

test('scenariusz: posiłek → biblioteka → dziennik jednym kliknięciem, bez podwójnego liczenia', async () => {
  const db = await testDb();
  const id = await makePizza(db);
  const m = (await getMeal(db, id))!;
  // 200*2.5 + 150*0.98 + 80*2.45 + 50*0.45 = 500 + 147 + 196 + 22.5
  assert.ok(close(m.total.kcal, 865.5));
  assert.ok(close(m.total.protein, 15 + 32.25 + 14.4 + 0.75));

  // zmiana gramatury przelicza całość
  await saveMeal(db, { name: m.name, servings: 1, ingredients: m.ingredients.map((i) => ({ product_id: i.product_id, grams: i.product.name.startsWith('Mozzarella') ? 100 : i.grams })) }, id);
  const m2 = (await getMeal(db, id))!;
  assert.ok(close(m2.total.kcal, 865.5 + 20 * 2.45));

  // jedno kliknięcie = jeden wpis = jedno naliczenie
  await addMealToDiary(db, '2026-12-09', 'lunch', id, 1);
  const t = await dayTotals(db, '2026-12-09');
  assert.ok(close(t.kcal, m2.portion.kcal));
  assert.equal((await listDiary(db, '2026-12-09')).length, 1);

  // edycja przepisu później NIE zmienia historii
  await saveMeal(db, { name: m.name, servings: 2, ingredients: m2.ingredients.map((i) => ({ product_id: i.product_id, grams: i.grams })) }, id);
  assert.ok(close((await dayTotals(db, '2026-12-09')).kcal, m2.portion.kcal));
  // ale nowa porcja ma wartość połowy przepisu
  assert.ok(close((await getMeal(db, id))!.portion.kcal, m2.total.kcal / 2));
});

test('ręczna korekta wartości posiłku jest zapisywana i używana', async () => {
  const db = await testDb();
  const id = await saveMeal(db, { name: 'Pizza z restauracji', servings: 1, ingredients: [], manual: { kcal: 850, protein: 55, fat: 25, carbs: 95 } });
  const m = (await getMeal(db, id))!;
  assert.deepEqual(m.portion, { kcal: 850, protein: 55, fat: 25, carbs: 95 });
  await addMealToDiary(db, '2026-12-09', 'dinner', id, 1.5);
  const t = await dayTotals(db, '2026-12-09');
  assert.ok(close(t.kcal, 1275));
  assert.ok(close(t.carbs, 142.5));
  const list = await listMeals(db, { search: 'restaur' });
  assert.equal(list[0].portion.kcal, 850);
});

test('posiłki: duplikowanie, ulubione, wyszukiwanie po składniku, usuwanie', async () => {
  const db = await testDb();
  const id = await makePizza(db);
  const copy = await duplicateMeal(db, id);
  assert.equal((await getMeal(db, copy))!.ingredients.length, 4);
  await toggleMealFavorite(db, copy);
  const list = await listMeals(db, { search: 'mozzarella' });
  assert.equal(list.length, 2);
  assert.equal(list[0].id, copy); // ulubione pierwsze
  await addMealToDiary(db, '2026-12-01', 'lunch', id, 1);
  await addPlanEntry(db, { date: '2026-12-20', slot: 'lunch', kind: 'meal', refId: id, qty: 1 });
  await deleteMeal(db, id);
  assert.equal((await listPlan(db, '2026-12-20', '2026-12-20')).length, 0);
  const diary = await listDiary(db, '2026-12-01');
  assert.equal(diary.length, 1, 'historia zostaje');
  assert.ok(diary[0].kcal > 800);
});

test('dziennik: produkt w gramach, edycja ilości i ręczna korekta, kopiowanie', async () => {
  const db = await testDb();
  const id = await saveProduct(db, { name: 'Test', category: 'pozostale', kcal: 200, protein: 20, fat: 10, carbs: 5 });
  const e = await addProductToDiary(db, '2026-12-09', 'breakfast', id, 150);
  let t = await dayTotals(db, '2026-12-09');
  assert.deepEqual([t.kcal, t.protein, t.fat, t.carbs], [300, 30, 15, 7.5]);
  await updateDiaryEntry(db, e, { qty: 50 });
  t = await dayTotals(db, '2026-12-09');
  assert.ok(close(t.kcal, 100));
  await updateDiaryEntry(db, e, { totals: { kcal: 120, protein: 9, fat: 5, carbs: 10 } });
  t = await dayTotals(db, '2026-12-09');
  assert.equal(t.kcal, 120);
  await updateDiaryEntry(db, e, { qty: 100 }); // po korekcie skalowanie dalej działa
  assert.ok(close((await dayTotals(db, '2026-12-09')).kcal, 240));
  await copyDiaryEntry(db, e, '2026-12-10');
  assert.ok(close((await dayTotals(db, '2026-12-10')).kcal, 240));
  await addQuickEntry(db, '2026-12-10', 'snack', 'Lody', { kcal: 210, protein: 3, fat: 11, carbs: 24 });
  assert.ok(close((await dayTotals(db, '2026-12-10')).kcal, 450));
  await deleteDiaryEntry(db, e);
  assert.equal((await dayTotals(db, '2026-12-09')).kcal, 0);
});

test('plan: zjedzenie pozycji z planu liczy się dokładnie raz', async () => {
  const db = await testDb();
  const id = await makePizza(db);
  const p = await addPlanEntry(db, { date: '2026-12-09', slot: 'lunch', kind: 'meal', refId: id, qty: 1 });
  await markPlanEaten(db, p);
  await markPlanEaten(db, p);
  await markPlanDayEaten(db, '2026-12-09');
  assert.equal((await listDiary(db, '2026-12-09')).length, 1);
  const plan = await listPlan(db, '2026-12-09', '2026-12-09');
  assert.equal(plan[0].eaten, true);
  await unmarkPlanEaten(db, p);
  assert.equal((await listDiary(db, '2026-12-09')).length, 0);
});

test('plan: powtórz dzień, kopiuj tydzień, szablony, zaplanuj z dziennika', async () => {
  const db = await testDb();
  const pizza = await makePizza(db);
  const egg = await pid(db, 'Jajko');
  await addPlanEntry(db, { date: '2026-12-07', slot: 'breakfast', kind: 'product', refId: egg, qty: 168 });
  await addPlanEntry(db, { date: '2026-12-07', slot: 'lunch', kind: 'meal', refId: pizza, qty: 1 });
  const monTotal = planTotals(await listPlan(db, '2026-12-07', '2026-12-07'));
  await copyPlanDay(db, '2026-12-07', ['2026-12-09', '2026-12-11']);
  const w = await listPlan(db, '2026-12-07', '2026-12-13');
  assert.equal(w.length, 6);
  assert.ok(close(planTotals(w.filter((e) => e.date === '2026-12-11')).kcal, monTotal.kcal));
  // replace
  await copyPlanDay(db, '2026-12-07', ['2026-12-09'], 'replace');
  assert.equal((await listPlan(db, '2026-12-09', '2026-12-09')).length, 2);
  await copyPlanWeek(db, '2026-12-07', '2026-12-14');
  assert.equal((await listPlan(db, '2026-12-14', '2026-12-20')).length, 6);
  assert.equal((await listPlan(db, '2026-12-16', '2026-12-16')).length, 2);
  const tid = await saveTemplateFromPlan(db, 'Tydzień masa', 'week', '2026-12-07');
  assert.equal((await listTemplates(db))[0].items, 6);
  await applyTemplate(db, tid, '2027-01-04');
  assert.equal((await listPlan(db, '2027-01-04', '2027-01-10')).length, 6);
  await addMealToDiary(db, '2026-12-01', 'dinner', pizza, 2);
  await copyDiaryDayToPlan(db, '2026-12-01', '2026-12-25');
  const xmas = await listPlan(db, '2026-12-25', '2026-12-25');
  assert.equal(xmas[0].qty, 2);
});

test('lista zakupów: sumowanie, zakres dat, zapasy, aktualizacja po usunięciu z planu', async () => {
  const db = await testDb();
  const pizza = await makePizza(db);
  const oats = await pid(db, 'Płatki owsiane');
  const milk = await pid(db, 'Mleko 2%');
  const chicken = await pid(db, 'Pierś z kurczaka');
  const owsianka = await saveMeal(db, { name: 'Owsianka', servings: 1, ingredients: [{ product_id: oats, grams: 50 }, { product_id: milk, grams: 250 }] });
  const spaghetti = await saveMeal(db, {
    name: 'Spaghetti z kurczakiem', servings: 2,
    ingredients: [{ product_id: await pid(db, 'Makaron pszenny'), grams: 300 }, { product_id: chicken, grams: 300 }, { product_id: await pid(db, 'Passata'), grams: 500 }],
  });
  const planIds: number[] = [];
  for (let i = 0; i < 3; i++) planIds.push(await addPlanEntry(db, { date: `2026-12-1${4 + i}`, slot: 'lunch', kind: 'meal', refId: pizza, qty: 1 }));
  for (let i = 0; i < 2; i++) await addPlanEntry(db, { date: `2026-12-1${7 + i}`, slot: 'dinner', kind: 'meal', refId: spaghetti, qty: 1 });
  for (let i = 0; i < 4; i++) await addPlanEntry(db, { date: `2026-12-1${4 + i}`, slot: 'breakfast', kind: 'meal', refId: owsianka, qty: 1 });
  await addPlanEntry(db, { date: '2026-12-30', slot: 'lunch', kind: 'meal', refId: pizza, qty: 1 }); // poza zakresem

  let list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  const row = (id: number) => list.toBuy.find((r) => r.productId === id);
  // kurczak: 3×150 (pizza) + 2×(300/2) (spaghetti, 1 porcja z 2) = 750
  assert.ok(close(row(chicken)!.required, 750));
  assert.ok(close(row(oats)!.required, 200));
  assert.ok(close(row(await pid(db, 'Mozzarella'))!.required, 240));
  assert.ok(close(row(await pid(db, 'Passata'))!.required, 500));

  // mam w domu 300 g kurczaka → kup 450
  await setPantry(db, chicken, 300);
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.ok(close(row(chicken)!.toBuy, 450));
  // mam w domu więcej niż trzeba → trafia do "masz w domu"
  await setPantry(db, oats, 500);
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.equal(row(oats), undefined);
  assert.ok(list.covered.some((r) => r.productId === oats));

  // usunięcie posiłku z planu aktualizuje listę
  await deletePlanEntry(db, planIds[0]);
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.ok(close(row(chicken)!.required, 600));
  assert.ok(close(row(await pid(db, 'Mozzarella'))!.required, 160));

  // zaznaczanie, ukrywanie, ręczna ilość, ręczne pozycje, udostępnianie
  await setChecked(db, milk, true);
  await setCustomGrams(db, chicken, 1000);
  await setHidden(db, await pid(db, 'Sos pomidorowy do pizzy'), true);
  await addManualItem(db, 'Papier do pieczenia', '1 rolka', 'pozostale');
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.equal(row(milk)!.checked, true);
  assert.equal(row(chicken)!.toBuy, 1000);
  assert.equal(list.hidden.length, 1);
  const txt = shoppingListText(list, { includeChecked: true });
  assert.match(txt, /MIĘSO I RYBY/);
  assert.match(txt, /Pierś z kurczaka \(surowa\) – 1 kg/);
  assert.match(txt, /Papier do pieczenia – 1 rolka/);
  await moveCheckedToPantry(db, list);
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.ok(list.covered.some((r) => r.productId === milk), 'kupione trafia do zapasów');
  await resetShoppingState(db);
  list = await buildShoppingList(db, '2026-12-14', '2026-12-20');
  assert.equal(list.hidden.length, 0);
});

test('cele: zmiana od daty nie zmienia historii; statystyki', async () => {
  const db = await testDb();
  await setGoal(db, '2026-12-01', { kcal: 2000, protein: 160, fat: 60, carbs: 200 });
  assert.equal((await getGoal(db, '2026-11-30')).kcal, 2200);
  assert.equal((await getGoal(db, '2026-12-05')).kcal, 2000);
  const pizza = await makePizza(db);
  await addMealToDiary(db, '2026-12-08', 'lunch', pizza, 2); // ~1731 kcal → under? 1731 < 1800 → under
  await addMealToDiary(db, '2026-12-09', 'lunch', pizza, 2.2); // ~1904 → met
  const s = await summary(db, 7, '2026-12-09');
  assert.equal(s.loggedDays, 2);
  assert.equal(s.metDays, 1);
  assert.equal(s.underDays, 1);
  assert.equal(s.topMeals[0].name, 'Pizza z kurczakiem');
  assert.equal(s.topMeals[0].count, 2);
  assert.equal(s.topDays[0].date, '2026-12-09');
  assert.ok(close(s.avg.kcal, (865.5 * 2 + 865.5 * 2.2) / 2, 1e-6));
  assert.ok((await weeklyStats(db)).length >= 1);
  assert.ok((await monthlyStats(db)).length >= 1);
});

test('kopia zapasowa: eksport → import odtwarza wszystko; CSV', async () => {
  const db = await testDb();
  const pizza = await makePizza(db);
  await addMealToDiary(db, '2026-12-09', 'lunch', pizza, 1);
  await addPlanEntry(db, { date: '2026-12-10', slot: 'lunch', kind: 'meal', refId: pizza, qty: 1 });
  const json = JSON.stringify(await exportBackup(db));
  const db2 = await testDb();
  await restoreBackup(db2, parseBackup(json));
  assert.ok(close((await dayTotals(db2, '2026-12-09')).kcal, 865.5));
  assert.equal((await getMeal(db2, pizza))!.ingredients.length, 4);
  assert.equal((await listPlan(db2, '2026-12-10', '2026-12-10')).length, 1);
  assert.throws(() => parseBackup('{"app":"inna"}'));
  const csv = await exportDiaryCsv(db);
  assert.match(csv, /Pizza z kurczakiem/);
  assert.match(csv, /Obiad/);
});

test('produkty: własny produkt, walidacja, kod kreskowy, archiwizacja', async () => {
  const db = await testDb();
  await assert.rejects(() => saveProduct(db, { name: 'Zły', category: 'pozostale', kcal: 100, protein: 60, fat: 50, carbs: 10 }));
  const id = await saveProduct(db, { name: 'Skyr waniliowy', category: 'nabial', kcal: 78, protein: 9.6, fat: 0, carbs: 9.2, barcode: '5900820000837' });
  assert.equal((await findProductByBarcode(db, '5900820000837'))!.id, id);
  await archiveProduct(db, id);
  assert.equal(await findProductByBarcode(db, '5900820000837'), null);
});

test('Open Food Facts: mapowanie odpowiedzi API (kcal, kJ, kategorie)', () => {
  const p = mapOffProduct({
    code: '5900512320505',
    product_name: 'Skyr naturalny',
    brands: 'Piątnica, Inna',
    categories_tags: ['en:dairies', 'en:yogurts'],
    serving_quantity: 150,
    nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, fat_100g: '0,2', carbohydrates_100g: 4 },
  })!;
  assert.equal(p.name, 'Skyr naturalny');
  assert.equal(p.brand, 'Piątnica');
  assert.equal(p.category, 'nabial');
  assert.equal(p.fat, 0.2);
  assert.equal(p.unit_grams, 150);
  assert.equal(p.hasNutrition, true);
  const kj = mapOffProduct({ product_name: 'X', nutriments: { 'energy-kj_100g': 418.4, proteins_100g: 1, fat_100g: 1, carbohydrates_100g: 1 } }, '1')!;
  assert.ok(close(kj.kcal, 100));
  const none = mapOffProduct({ product_name: 'Y', nutriments: {} }, '2')!;
  assert.equal(none.hasNutrition, false);
});
