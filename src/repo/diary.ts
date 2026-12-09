import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { macros, scale, sum, type Macros } from '../domain/nutrition';
import { getMeal } from './meals';
import { getProduct, per100 } from './products';

/**
 * Dziennik = to, co faktycznie zjedzono.
 * Każdy wpis przechowuje „migawkę” wartości (unit_* oraz sumy) – późniejsza edycja
 * przepisu nie zmienia historii. Wartości liczone są raz, przy zapisie.
 * Wpis z planu ma plan_entry_id (UNIQUE) – nie da się go policzyć dwa razy.
 */
export type DiaryKind = 'meal' | 'product' | 'quick';

export type DiaryEntry = {
  id: number;
  date: string;
  slot: string;
  kind: DiaryKind;
  meal_id: number | null;
  product_id: number | null;
  plan_entry_id: number | null;
  name: string;
  qty: number; // porcje (meal/quick) lub gramy (product)
  unit_kcal: number;
  unit_protein: number;
  unit_fat: number;
  unit_carbs: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  manual: number;
  photo_uri?: string | null;
};

/** Mnożnik ilości: porcje dla posiłków, gramy/100 dla produktów. */
export const qtyFactor = (kind: DiaryKind, qty: number) => (kind === 'product' ? qty / 100 : qty);

export const entryMacros = (e: Pick<DiaryEntry, 'kcal' | 'protein' | 'fat' | 'carbs'>): Macros =>
  macros(e.kcal, e.protein, e.fat, e.carbs);

async function insertEntry(
  db: Db,
  e: {
    date: string;
    slot: string;
    kind: DiaryKind;
    meal_id?: number | null;
    product_id?: number | null;
    plan_entry_id?: number | null;
    name: string;
    qty: number;
    unit: Macros;
    manual?: boolean;
  },
): Promise<number> {
  if (!(e.qty > 0)) throw new Error('Ilość musi być większa od zera.');
  const t = scale(e.unit, qtyFactor(e.kind, e.qty));
  const now = nowIso();
  const r = await db.runAsync(
    `INSERT INTO diary_entries (date, slot, kind, meal_id, product_id, plan_entry_id, name, qty,
      unit_kcal, unit_protein, unit_fat, unit_carbs, kcal, protein, fat, carbs, manual, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      e.date, e.slot, e.kind, e.meal_id ?? null, e.product_id ?? null, e.plan_entry_id ?? null, e.name, e.qty,
      e.unit.kcal, e.unit.protein, e.unit.fat, e.unit.carbs, t.kcal, t.protein, t.fat, t.carbs,
      e.manual ? 1 : 0, now, now,
    ],
  );
  return r.lastInsertRowId;
}

export async function addMealToDiary(
  db: Db,
  date: string,
  slot: string,
  mealId: number,
  portions: number,
  planEntryId?: number | null,
): Promise<number> {
  const meal = await getMeal(db, mealId);
  if (!meal) throw new Error('Posiłek nie istnieje.');
  return insertEntry(db, {
    date, slot, kind: 'meal', meal_id: mealId, plan_entry_id: planEntryId, name: meal.name, qty: portions, unit: meal.portion,
  });
}

export async function addProductToDiary(
  db: Db,
  date: string,
  slot: string,
  productId: number,
  grams: number,
  planEntryId?: number | null,
): Promise<number> {
  const p = await getProduct(db, productId);
  if (!p) throw new Error('Produkt nie istnieje.');
  return insertEntry(db, {
    date, slot, kind: 'product', product_id: productId, plan_entry_id: planEntryId, name: p.name, qty: grams, unit: per100(p),
  });
}

/** Szybki wpis – np. posiłek w restauracji, bez przepisu. */
export async function addQuickEntry(db: Db, date: string, slot: string, name: string, values: Macros): Promise<number> {
  if (!name.trim()) throw new Error('Podaj nazwę.');
  return insertEntry(db, { date, slot, kind: 'quick', name: name.trim(), qty: 1, unit: values, manual: true });
}

export async function listDiary(db: Db, date: string): Promise<DiaryEntry[]> {
  return db.getAllAsync<DiaryEntry>(
    `SELECT d.*, m.photo_uri FROM diary_entries d LEFT JOIN meals m ON m.id = d.meal_id
     WHERE d.date = ? ORDER BY d.created_at, d.id`,
    [date],
  );
}

export async function getDiaryEntry(db: Db, id: number): Promise<DiaryEntry | null> {
  return db.getFirstAsync<DiaryEntry>('SELECT * FROM diary_entries WHERE id = ?', [id]);
}

export async function dayTotals(db: Db, date: string): Promise<Macros> {
  const r = await db.getFirstAsync<Macros>(
    `SELECT IFNULL(SUM(kcal),0) kcal, IFNULL(SUM(protein),0) protein, IFNULL(SUM(fat),0) fat,
     IFNULL(SUM(carbs),0) carbs FROM diary_entries WHERE date = ?`,
    [date],
  );
  return r ?? sum([]);
}

/**
 * Edycja wpisu: zmiana ilości przelicza sumy z wartości jednostkowych,
 * ręczne nadpisanie wartości zapisuje dokładnie podane sumy.
 */
export async function updateDiaryEntry(
  db: Db,
  id: number,
  patch: { qty?: number; slot?: string; date?: string; name?: string; totals?: Macros },
): Promise<void> {
  const e = await getDiaryEntry(db, id);
  if (!e) throw new Error('Wpis nie istnieje.');
  const qty = patch.qty ?? e.qty;
  if (!(qty > 0)) throw new Error('Ilość musi być większa od zera.');
  const f = qtyFactor(e.kind, qty);
  let unit = macros(e.unit_kcal, e.unit_protein, e.unit_fat, e.unit_carbs);
  let manual = e.manual;
  if (patch.totals) {
    unit = scale(patch.totals, 1 / f);
    manual = 1;
  }
  const t = patch.totals ?? scale(unit, f);
  await db.runAsync(
    `UPDATE diary_entries SET qty=?, slot=?, date=?, name=?, unit_kcal=?, unit_protein=?, unit_fat=?, unit_carbs=?,
     kcal=?, protein=?, fat=?, carbs=?, manual=?, updated_at=? WHERE id=?`,
    [
      qty, patch.slot ?? e.slot, patch.date ?? e.date, patch.name?.trim() || e.name,
      unit.kcal, unit.protein, unit.fat, unit.carbs, t.kcal, t.protein, t.fat, t.carbs, manual, nowIso(), id,
    ],
  );
}

export async function deleteDiaryEntry(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM diary_entries WHERE id = ?', [id]);
}

/** Kopiuje wpis dziennika na inny dzień (z tą samą migawką wartości). */
export async function copyDiaryEntry(db: Db, id: number, date: string, slot?: string): Promise<number> {
  const e = await getDiaryEntry(db, id);
  if (!e) throw new Error('Wpis nie istnieje.');
  return insertEntry(db, {
    date, slot: slot ?? e.slot, kind: e.kind, meal_id: e.meal_id, product_id: e.product_id, name: e.name, qty: e.qty,
    unit: macros(e.unit_kcal, e.unit_protein, e.unit_fat, e.unit_carbs), manual: !!e.manual,
  });
}

/** Ostatnio jedzone – do szybkiego dodawania. */
export async function recentDiaryItems(db: Db, limit = 12) {
  return db.getAllAsync<{ kind: DiaryKind; meal_id: number | null; product_id: number | null; name: string; qty: number; kcal: number }>(
    `SELECT kind, meal_id, product_id, name, qty, kcal FROM diary_entries
     WHERE id IN (SELECT MAX(id) FROM diary_entries WHERE kind != 'quick'
                  GROUP BY kind, IFNULL(meal_id, -1), IFNULL(product_id, -1))
       AND (meal_id IS NOT NULL OR product_id IS NOT NULL)
     ORDER BY id DESC LIMIT ?`,
    [limit],
  );
}
