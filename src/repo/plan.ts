import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { addDays, diffDays, rangeDays } from '../domain/dates';
import { forGrams, macros, scale, sum, ZERO, type Macros } from '../domain/nutrition';
import { addMealToDiary, addProductToDiary } from './diary';
import { mealNutrition, type MealRow } from './meals';

/**
 * Plan = jadłospis na przyszłość. Wartości planu liczone są „na żywo” z aktualnych
 * przepisów, więc zmiana przepisu od razu aktualizuje plan i listę zakupów.
 */
export type PlanEntry = {
  id: number;
  date: string;
  slot: string;
  kind: 'meal' | 'product';
  meal_id: number | null;
  product_id: number | null;
  qty: number; // porcje lub gramy
  position: number;
  name: string;
  photo_uri: string | null;
  values: Macros;
  eaten: boolean;
  diary_id: number | null;
  unit_name: string | null;
  unit_grams: number | null;
};

/** Mapa mealId -> wartości 1 porcji (z uwzględnieniem ręcznych korekt). */
export async function mealPortionMap(db: Db, ids?: number[]): Promise<Map<number, { meal: MealRow; portion: Macros }>> {
  const filter = ids && ids.length ? `WHERE m.id IN (${ids.map(() => '?').join(',')})` : '';
  const rows = await db.getAllAsync<MealRow & { t_kcal: number; t_protein: number; t_fat: number; t_carbs: number }>(
    `SELECT m.*, IFNULL(SUM(i.grams * p.kcal / 100.0), 0) AS t_kcal,
       IFNULL(SUM(i.grams * p.protein / 100.0), 0) AS t_protein,
       IFNULL(SUM(i.grams * p.fat / 100.0), 0) AS t_fat,
       IFNULL(SUM(i.grams * p.carbs / 100.0), 0) AS t_carbs
     FROM meals m LEFT JOIN meal_ingredients i ON i.meal_id = m.id LEFT JOIN products p ON p.id = i.product_id
     ${filter} GROUP BY m.id`,
    ids ?? [],
  );
  const map = new Map<number, { meal: MealRow; portion: Macros }>();
  for (const { t_kcal, t_protein, t_fat, t_carbs, ...m } of rows) {
    map.set(m.id, { meal: m, portion: mealNutrition(m, macros(t_kcal, t_protein, t_fat, t_carbs)).portion });
  }
  return map;
}

export async function listPlan(db: Db, from: string, to: string): Promise<PlanEntry[]> {
  const rows = await db.getAllAsync<
    Omit<PlanEntry, 'values' | 'eaten' | 'name' | 'photo_uri'> & {
      m_name: string | null; photo_uri: string | null;
      p_name: string | null; kcal: number | null; protein: number | null; fat: number | null; carbs: number | null;
    }
  >(
    `SELECT e.*, m.name AS m_name, m.photo_uri, p.name AS p_name, p.kcal, p.protein, p.fat, p.carbs,
       p.unit_name, p.unit_grams, d.id AS diary_id
     FROM plan_entries e
     LEFT JOIN meals m ON m.id = e.meal_id
     LEFT JOIN products p ON p.id = e.product_id
     LEFT JOIN diary_entries d ON d.plan_entry_id = e.id
     WHERE e.date BETWEEN ? AND ? ORDER BY e.date, e.position, e.id`,
    [from, to],
  );
  const mealIds = [...new Set(rows.filter((r) => r.meal_id).map((r) => r.meal_id!))];
  const portions = await mealPortionMap(db, mealIds);
  return rows.map((r) => {
    let values = ZERO;
    let name = '';
    if (r.kind === 'meal' && r.meal_id) {
      values = scale(portions.get(r.meal_id)?.portion ?? ZERO, r.qty);
      name = r.m_name ?? 'Posiłek';
    } else {
      values = forGrams(macros(r.kcal, r.protein, r.fat, r.carbs), r.qty);
      name = r.p_name ?? 'Produkt';
    }
    return {
      id: r.id, date: r.date, slot: r.slot, kind: r.kind, meal_id: r.meal_id, product_id: r.product_id, qty: r.qty,
      position: r.position, name, photo_uri: r.kind === 'meal' ? r.photo_uri : null, values,
      eaten: r.diary_id != null, diary_id: r.diary_id ?? null, unit_name: r.unit_name, unit_grams: r.unit_grams,
    };
  });
}

export function planTotals(entries: PlanEntry[]): Macros {
  return sum(entries.map((e) => e.values));
}

async function nextPosition(db: Db, date: string): Promise<number> {
  const r = await db.getFirstAsync<{ p: number }>('SELECT IFNULL(MAX(position), -1) + 1 AS p FROM plan_entries WHERE date = ?', [date]);
  return r?.p ?? 0;
}

export async function addPlanEntry(
  db: Db,
  e: { date: string; slot: string; kind: 'meal' | 'product'; refId: number; qty: number },
): Promise<number> {
  if (!(e.qty > 0)) throw new Error('Ilość musi być większa od zera.');
  const pos = await nextPosition(db, e.date);
  const r = await db.runAsync(
    `INSERT INTO plan_entries (date, slot, kind, meal_id, product_id, qty, position, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    [e.date, e.slot, e.kind, e.kind === 'meal' ? e.refId : null, e.kind === 'product' ? e.refId : null, e.qty, pos, nowIso()],
  );
  return r.lastInsertRowId;
}

export async function updatePlanEntry(db: Db, id: number, patch: { qty?: number; date?: string; slot?: string }) {
  if (patch.qty != null && !(patch.qty > 0)) throw new Error('Ilość musi być większa od zera.');
  await db.runAsync(
    `UPDATE plan_entries SET qty = COALESCE(?, qty), date = COALESCE(?, date), slot = COALESCE(?, slot) WHERE id = ?`,
    [patch.qty ?? null, patch.date ?? null, patch.slot ?? null, id],
  );
}

export async function deletePlanEntry(db: Db, id: number) {
  await db.runAsync('DELETE FROM plan_entries WHERE id = ?', [id]);
}

export async function clearPlanDays(db: Db, from: string, to: string) {
  await db.runAsync('DELETE FROM plan_entries WHERE date BETWEEN ? AND ?', [from, to]);
}

type RawPlan = { date: string; slot: string; kind: 'meal' | 'product'; meal_id: number | null; product_id: number | null; qty: number; position: number };

async function insertRaw(db: Db, rows: RawPlan[]) {
  const now = nowIso();
  for (const r of rows) {
    await db.runAsync(
      `INSERT INTO plan_entries (date, slot, kind, meal_id, product_id, qty, position, created_at) VALUES (?,?,?,?,?,?,?,?)`,
      [r.date, r.slot, r.kind, r.meal_id, r.product_id, r.qty, r.position, now],
    );
  }
}

export type CopyMode = 'append' | 'replace';

/**
 * „Powtórz dzień” – kopiuje wszystkie posiłki z planu dnia `from` na każdy z dni `targets`.
 * Zwraca liczbę skopiowanych pozycji.
 */
export async function copyPlanDay(db: Db, from: string, targets: string[], mode: CopyMode = 'append'): Promise<number> {
  const src = await db.getAllAsync<RawPlan>('SELECT * FROM plan_entries WHERE date = ? ORDER BY position, id', [from]);
  let n = 0;
  await db.withTransactionAsync(async () => {
    for (const t of targets) {
      if (t === from) continue;
      if (mode === 'replace') await db.runAsync('DELETE FROM plan_entries WHERE date = ?', [t]);
      const base = await nextPosition(db, t);
      await insertRaw(db, src.map((r, i) => ({ ...r, date: t, position: base + i })));
      n += src.length;
    }
  });
  return n;
}

/** Kopiowanie całego tygodnia (7 dni od poniedziałku `fromStart`) na tydzień `toStart`. */
export async function copyPlanWeek(db: Db, fromStart: string, toStart: string, mode: CopyMode = 'append'): Promise<number> {
  const src = await db.getAllAsync<RawPlan>(
    'SELECT * FROM plan_entries WHERE date BETWEEN ? AND ? ORDER BY date, position, id',
    [fromStart, addDays(fromStart, 6)],
  );
  const shift = diffDays(toStart, fromStart);
  if (shift === 0) return 0;
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') await clearPlanDays(db, toStart, addDays(toStart, 6));
    for (const d of rangeDays(fromStart, addDays(fromStart, 6))) {
      const day = src.filter((r) => r.date === d);
      if (!day.length) continue;
      const target = addDays(d, shift);
      const base = await nextPosition(db, target);
      await insertRaw(db, day.map((r, i) => ({ ...r, date: target, position: base + i })));
    }
  });
  return src.length;
}

export async function copyPlanEntry(db: Db, id: number, date: string, slot?: string): Promise<number> {
  const r = await db.getFirstAsync<RawPlan>('SELECT * FROM plan_entries WHERE id = ?', [id]);
  if (!r) throw new Error('Pozycja planu nie istnieje.');
  return addPlanEntry(db, { date, slot: slot ?? r.slot, kind: r.kind, refId: (r.meal_id ?? r.product_id)!, qty: r.qty });
}

/** Zaplanuj ponownie to, co zjadłem danego dnia (z dziennika) na inny dzień. */
export async function copyDiaryDayToPlan(db: Db, fromDate: string, toDate: string): Promise<number> {
  const rows = await db.getAllAsync<{ slot: string; kind: string; meal_id: number | null; product_id: number | null; qty: number }>(
    `SELECT slot, kind, meal_id, product_id, qty FROM diary_entries
     WHERE date = ? AND kind IN ('meal','product') AND (meal_id IS NOT NULL OR product_id IS NOT NULL) ORDER BY id`,
    [fromDate],
  );
  for (const r of rows) {
    await addPlanEntry(db, { date: toDate, slot: r.slot, kind: r.kind as 'meal' | 'product', refId: (r.meal_id ?? r.product_id)!, qty: r.qty });
  }
  return rows.length;
}

/** Oznacz pozycję planu jako zjedzoną → trafia do dziennika (dokładnie raz). */
export async function markPlanEaten(db: Db, planId: number): Promise<number | null> {
  const r = await db.getFirstAsync<RawPlan & { id: number; diary_id: number | null }>(
    `SELECT e.*, d.id AS diary_id FROM plan_entries e LEFT JOIN diary_entries d ON d.plan_entry_id = e.id WHERE e.id = ?`,
    [planId],
  );
  if (!r) throw new Error('Pozycja planu nie istnieje.');
  if (r.diary_id) return r.diary_id; // już zapisane – brak podwójnego liczenia
  return r.kind === 'meal'
    ? addMealToDiary(db, r.date, r.slot, r.meal_id!, r.qty, planId)
    : addProductToDiary(db, r.date, r.slot, r.product_id!, r.qty, planId);
}

export async function unmarkPlanEaten(db: Db, planId: number) {
  await db.runAsync('DELETE FROM diary_entries WHERE plan_entry_id = ?', [planId]);
}

export async function markPlanDayEaten(db: Db, date: string): Promise<number> {
  const ids = await db.getAllAsync<{ id: number }>(
    `SELECT e.id FROM plan_entries e LEFT JOIN diary_entries d ON d.plan_entry_id = e.id WHERE e.date = ? AND d.id IS NULL`,
    [date],
  );
  await db.withTransactionAsync(async () => {
    for (const { id } of ids) await markPlanEaten(db, id);
  });
  return ids.length;
}
