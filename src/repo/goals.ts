import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { DEFAULT_GOAL } from '../db/schema';
import type { Macros } from '../domain/nutrition';

/**
 * Cele mają datę obowiązywania. Cel dla danego dnia = ostatni cel z effective_from <= dzień.
 * Zmiana celu „od dziś” nie zmienia oceny wcześniejszych dni.
 */
export type Goal = Macros & { id: number; effective_from: string };

export async function listGoals(db: Db): Promise<Goal[]> {
  return db.getAllAsync<Goal>('SELECT id, effective_from, kcal, protein, fat, carbs FROM goals ORDER BY effective_from', []);
}

export function goalForDate(goals: Goal[], date: string): Macros {
  let g: Macros | null = null;
  for (const x of goals) {
    if (x.effective_from <= date) g = x;
    else break;
  }
  return g ?? goals[0] ?? DEFAULT_GOAL;
}

export async function getGoal(db: Db, date: string): Promise<Macros> {
  const g = await db.getFirstAsync<Macros>(
    'SELECT kcal, protein, fat, carbs FROM goals WHERE effective_from <= ? ORDER BY effective_from DESC LIMIT 1',
    [date],
  );
  if (g) return g;
  return (await db.getFirstAsync<Macros>('SELECT kcal, protein, fat, carbs FROM goals ORDER BY effective_from LIMIT 1', [])) ?? DEFAULT_GOAL;
}

export async function setGoal(db: Db, from: string, g: Macros): Promise<void> {
  for (const k of ['kcal', 'protein', 'fat', 'carbs'] as const) {
    if (!Number.isFinite(g[k]) || g[k] < 0) throw new Error('Cele muszą być liczbami ≥ 0.');
  }
  if (!(g.kcal > 0)) throw new Error('Cel kaloryczny musi być większy od zera.');
  await db.runAsync(
    `INSERT INTO goals (effective_from, kcal, protein, fat, carbs, created_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(effective_from) DO UPDATE SET kcal=excluded.kcal, protein=excluded.protein, fat=excluded.fat, carbs=excluded.carbs`,
    [from, g.kcal, g.protein, g.fat, g.carbs, nowIso()],
  );
}

export async function deleteGoal(db: Db, id: number): Promise<void> {
  const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM goals', []);
  if ((n?.n ?? 0) <= 1) throw new Error('Musi pozostać co najmniej jeden cel.');
  await db.runAsync('DELETE FROM goals WHERE id = ?', [id]);
}
