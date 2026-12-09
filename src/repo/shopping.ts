import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { addDays, today } from '../domain/dates';
import { categoryLabel, CATEGORIES } from '../domain/constants';
import {
  aggregateNeeds,
  buildShoppingRows,
  shopGrams,
  type PlannedForShopping,
  type ShoppingProductInfo,
  type ShoppingRow,
  type ShoppingState,
} from '../domain/shopping';
import { getSetting, setSetting } from './settings';

/**
 * Lista zakupów jest WYLICZANA z planu w wybranym zakresie dat przy każdym odczycie.
 * Dzięki temu dodanie/usunięcie posiłku z planu lub zmiana przepisu
 * natychmiast zmienia listę. Przechowujemy jedynie stan użytkownika:
 * zaznaczenia, ukryte pozycje, ręczne ilości, zapasy w domu i pozycje dodane ręcznie.
 */

export type ManualItem = { id: number; name: string; amount: string | null; category: string; checked: number };

export type ShoppingList = {
  from: string;
  to: string;
  toBuy: ShoppingRow[];
  covered: ShoppingRow[];
  hidden: ShoppingRow[];
  manual: ManualItem[];
  plannedMeals: number;
  mealsWithoutIngredients: string[];
};

export async function getShoppingRange(db: Db): Promise<{ from: string; to: string }> {
  const from = (await getSetting(db, 'shopping_from')) ?? today();
  const to = (await getSetting(db, 'shopping_to')) ?? addDays(from, 6);
  return { from, to: to < from ? from : to };
}

export async function setShoppingRange(db: Db, from: string, to: string) {
  if (to < from) throw new Error('Data końcowa nie może być wcześniejsza niż początkowa.');
  await setSetting(db, 'shopping_from', from);
  await setSetting(db, 'shopping_to', to);
}

export async function plannedForShopping(db: Db, from: string, to: string) {
  const entries = await db.getAllAsync<{ kind: 'meal' | 'product'; meal_id: number | null; product_id: number | null; qty: number; servings: number | null; name: string | null }>(
    `SELECT e.kind, e.meal_id, e.product_id, e.qty, m.servings, m.name
     FROM plan_entries e LEFT JOIN meals m ON m.id = e.meal_id WHERE e.date BETWEEN ? AND ?`,
    [from, to],
  );
  const mealIds = [...new Set(entries.filter((e) => e.meal_id).map((e) => e.meal_id!))];
  const ingByMeal = new Map<number, { productId: number; grams: number }[]>();
  if (mealIds.length) {
    const ings = await db.getAllAsync<{ meal_id: number; product_id: number; grams: number }>(
      `SELECT meal_id, product_id, grams FROM meal_ingredients WHERE meal_id IN (${mealIds.map(() => '?').join(',')})`,
      mealIds,
    );
    for (const i of ings) {
      const list = ingByMeal.get(i.meal_id) ?? [];
      list.push({ productId: i.product_id, grams: i.grams });
      ingByMeal.set(i.meal_id, list);
    }
  }
  const noIng = new Set<string>();
  const items: PlannedForShopping[] = entries.map((e) => {
    if (e.kind === 'product') return { kind: 'product', productId: e.product_id!, grams: e.qty };
    const ingredients = ingByMeal.get(e.meal_id!) ?? [];
    if (!ingredients.length && e.name) noIng.add(e.name);
    return { kind: 'meal', portions: e.qty, servings: e.servings ?? 1, ingredients };
  });
  return { items, plannedMeals: entries.length, mealsWithoutIngredients: [...noIng] };
}

export async function buildShoppingList(db: Db, from?: string, to?: string): Promise<ShoppingList> {
  const range = from && to ? { from, to } : await getShoppingRange(db);
  const { items, plannedMeals, mealsWithoutIngredients } = await plannedForShopping(db, range.from, range.to);
  const needs = aggregateNeeds(items);
  const ids = [...needs.keys()];
  const products = new Map<number, ShoppingProductInfo>();
  if (ids.length) {
    const rows = await db.getAllAsync<ShoppingProductInfo>(
      `SELECT id, name, category, unit_name, unit_grams FROM products WHERE id IN (${ids.map(() => '?').join(',')})`,
      ids,
    );
    rows.forEach((r) => products.set(r.id, r));
  }
  const pantry = new Map<number, number>();
  (await db.getAllAsync<{ product_id: number; grams: number }>('SELECT * FROM pantry', [])).forEach((r) => pantry.set(r.product_id, r.grams));
  const state = new Map<number, ShoppingState>();
  (await db.getAllAsync<{ product_id: number; checked: number; hidden: number; custom_grams: number | null }>('SELECT * FROM shopping_state', [])).forEach((r) =>
    state.set(r.product_id, { checked: !!r.checked, hidden: !!r.hidden, customGrams: r.custom_grams }),
  );
  const rows = buildShoppingRows(needs, products, pantry, state);
  const manual = await db.getAllAsync<ManualItem>('SELECT * FROM shopping_manual ORDER BY checked, created_at', []);
  return { ...range, ...rows, manual, plannedMeals, mealsWithoutIngredients };
}

async function upsertState(db: Db, pid: number, col: 'checked' | 'hidden' | 'custom_grams', value: number | null) {
  await db.runAsync(
    `INSERT INTO shopping_state (product_id, ${col}) VALUES (?, ?)
     ON CONFLICT(product_id) DO UPDATE SET ${col} = excluded.${col}`,
    [pid, value],
  );
}

export const setChecked = (db: Db, pid: number, v: boolean) => upsertState(db, pid, 'checked', v ? 1 : 0);
export const setHidden = (db: Db, pid: number, v: boolean) => upsertState(db, pid, 'hidden', v ? 1 : 0);
export async function setCustomGrams(db: Db, pid: number, grams: number | null) {
  if (grams != null && !(grams >= 0)) throw new Error('Nieprawidłowa ilość.');
  await upsertState(db, pid, 'custom_grams', grams);
}

/** Nowe zakupy: odznacza wszystko, przywraca ukryte pozycje i ręczne ilości. */
export async function resetShoppingState(db: Db, opts: { manualToo?: boolean } = {}) {
  await db.runAsync('DELETE FROM shopping_state', []);
  if (opts.manualToo) await db.runAsync('DELETE FROM shopping_manual WHERE checked = 1', []);
  else await db.runAsync('UPDATE shopping_manual SET checked = 0', []);
}

// --- Mam już w domu ---
export type PantryItem = { product_id: number; grams: number; name: string; category: string; unit_name: string | null; unit_grams: number | null };

export async function listPantry(db: Db): Promise<PantryItem[]> {
  return db.getAllAsync<PantryItem>(
    `SELECT pa.product_id, pa.grams, p.name, p.category, p.unit_name, p.unit_grams FROM pantry pa
     JOIN products p ON p.id = pa.product_id ORDER BY p.name COLLATE NOCASE`,
    [],
  );
}

export async function setPantry(db: Db, pid: number, grams: number) {
  if (!(grams >= 0)) throw new Error('Nieprawidłowa ilość.');
  if (grams === 0) {
    await db.runAsync('DELETE FROM pantry WHERE product_id = ?', [pid]);
    return;
  }
  await db.runAsync(
    'INSERT INTO pantry (product_id, grams) VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET grams = excluded.grams',
    [pid, grams],
  );
}

/** Po zakupach: kupione pozycje można dopisać do zapasów i wyczyścić zaznaczenia. */
export async function moveCheckedToPantry(db: Db, list: ShoppingList) {
  await db.withTransactionAsync(async () => {
    for (const r of list.toBuy.filter((x) => x.checked)) {
      await db.runAsync(
        `INSERT INTO pantry (product_id, grams) VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET grams = grams + excluded.grams`,
        [r.productId, r.toBuy],
      );
      await db.runAsync('DELETE FROM shopping_state WHERE product_id = ?', [r.productId]);
    }
  });
}

// --- Pozycje ręczne ---
export async function addManualItem(db: Db, name: string, amount: string, category: string) {
  if (!name.trim()) throw new Error('Podaj nazwę produktu.');
  await db.runAsync('INSERT INTO shopping_manual (name, amount, category, created_at) VALUES (?,?,?,?)', [
    name.trim(), amount.trim() || null, category, nowIso(),
  ]);
}
export async function updateManualItem(db: Db, id: number, patch: { name?: string; amount?: string; checked?: boolean }) {
  await db.runAsync(
    'UPDATE shopping_manual SET name = COALESCE(?, name), amount = COALESCE(?, amount), checked = COALESCE(?, checked) WHERE id = ?',
    [patch.name?.trim() || null, patch.amount ?? null, patch.checked == null ? null : patch.checked ? 1 : 0, id],
  );
}
export async function deleteManualItem(db: Db, id: number) {
  await db.runAsync('DELETE FROM shopping_manual WHERE id = ?', [id]);
}

// --- Formatowanie / udostępnianie ---
export function formatQty(grams: number, unitName?: string | null, unitGrams?: number | null): string {
  const g = shopGrams(grams);
  const main = g >= 1000 ? `${(g / 1000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',')} kg` : `${g} g`;
  if (unitName && unitGrams && unitGrams > 0) {
    const n = grams / unitGrams;
    const rounded = Math.round(n * 2) / 2; // co pół sztuki
    if (rounded > 0) return `${main} (≈ ${String(rounded).replace('.', ',')} × ${unitName})`;
  }
  return main;
}

export function groupByCategory<T extends { category: string }>(rows: T[]): { key: string; label: string; rows: T[] }[] {
  return CATEGORIES.map((c) => ({ key: c.key, label: c.label, rows: rows.filter((r) => r.category === c.key) }))
    .concat([{ key: '_other', label: 'Pozostałe', rows: rows.filter((r) => !CATEGORIES.some((c) => c.key === r.category)) } as any])
    .filter((g) => g.rows.length > 0);
}

export function shoppingListText(list: ShoppingList, opts: { includeChecked?: boolean } = {}): string {
  const lines: string[] = [`🛒 Lista zakupów – DIETA MECENASA`, `${list.from.split('-').reverse().join('.')} – ${list.to.split('-').reverse().join('.')}`, ''];
  const all = [
    ...list.toBuy.filter((r) => opts.includeChecked || !r.checked).map((r) => ({ category: r.category, line: `${r.checked ? '☑' : '☐'} ${r.name} – ${formatQty(r.toBuy, r.unitName, r.unitGrams)}` })),
    ...list.manual.filter((m) => opts.includeChecked || !m.checked).map((m) => ({ category: m.category, line: `${m.checked ? '☑' : '☐'} ${m.name}${m.amount ? ` – ${m.amount}` : ''}` })),
  ];
  for (const g of groupByCategory(all)) {
    lines.push(categoryLabel(g.key).toUpperCase());
    g.rows.forEach((r) => lines.push(r.line));
    lines.push('');
  }
  if (all.length === 0) lines.push('Lista jest pusta.');
  return lines.join('\n').trim();
}
