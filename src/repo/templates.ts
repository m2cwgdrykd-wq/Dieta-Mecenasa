import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { addDays, diffDays } from '../domain/dates';
import type { CopyMode } from './plan';
import { clearPlanDays } from './plan';

/** Zapisane dni/tygodnie jadłospisu do ponownego użycia. */
export type Template = { id: number; name: string; kind: 'day' | 'week'; created_at: string; items: number; days: number };

export async function listTemplates(db: Db): Promise<Template[]> {
  return db.getAllAsync<Template>(
    `SELECT t.*, COUNT(i.id) AS items, COUNT(DISTINCT i.day_index) AS days
     FROM templates t LEFT JOIN template_items i ON i.template_id = t.id
     GROUP BY t.id ORDER BY t.created_at DESC`,
    [],
  );
}

export async function saveTemplateFromPlan(db: Db, name: string, kind: 'day' | 'week', start: string): Promise<number> {
  if (!name.trim()) throw new Error('Podaj nazwę szablonu.');
  const end = kind === 'day' ? start : addDays(start, 6);
  const rows = await db.getAllAsync<{ date: string; slot: string; kind: string; meal_id: number | null; product_id: number | null; qty: number; position: number }>(
    'SELECT * FROM plan_entries WHERE date BETWEEN ? AND ? ORDER BY date, position, id',
    [start, end],
  );
  if (!rows.length) throw new Error(kind === 'day' ? 'Ten dzień nie ma zaplanowanych posiłków.' : 'Ten tydzień nie ma zaplanowanych posiłków.');
  let id = 0;
  await db.withTransactionAsync(async () => {
    const r = await db.runAsync('INSERT INTO templates (name, kind, created_at) VALUES (?,?,?)', [name.trim(), kind, nowIso()]);
    id = r.lastInsertRowId;
    for (const row of rows) {
      await db.runAsync(
        `INSERT INTO template_items (template_id, day_index, slot, kind, meal_id, product_id, qty, position) VALUES (?,?,?,?,?,?,?,?)`,
        [id, diffDays(row.date, start), row.slot, row.kind, row.meal_id, row.product_id, row.qty, row.position],
      );
    }
  });
  return id;
}

/** Wstawia szablon do planu, zaczynając od `start` (dla tygodnia – zwykle poniedziałek). */
export async function applyTemplate(db: Db, id: number, start: string, mode: CopyMode = 'append'): Promise<number> {
  const t = await db.getFirstAsync<{ kind: 'day' | 'week' }>('SELECT kind FROM templates WHERE id = ?', [id]);
  if (!t) throw new Error('Szablon nie istnieje.');
  const items = await db.getAllAsync<{ day_index: number; slot: string; kind: string; meal_id: number | null; product_id: number | null; qty: number; position: number }>(
    'SELECT * FROM template_items WHERE template_id = ? ORDER BY day_index, position, id',
    [id],
  );
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') await clearPlanDays(db, start, addDays(start, t.kind === 'day' ? 0 : 6));
    for (const it of items) {
      const date = addDays(start, it.day_index);
      const pos = await db.getFirstAsync<{ p: number }>('SELECT IFNULL(MAX(position), -1) + 1 AS p FROM plan_entries WHERE date = ?', [date]);
      await db.runAsync(
        `INSERT INTO plan_entries (date, slot, kind, meal_id, product_id, qty, position, created_at) VALUES (?,?,?,?,?,?,?,?)`,
        [date, it.slot, it.kind, it.meal_id, it.product_id, it.qty, pos?.p ?? 0, now],
      );
    }
  });
  return items.length;
}

export async function renameTemplate(db: Db, id: number, name: string) {
  if (!name.trim()) throw new Error('Podaj nazwę.');
  await db.runAsync('UPDATE templates SET name = ? WHERE id = ?', [name.trim(), id]);
}

export async function deleteTemplate(db: Db, id: number) {
  await db.runAsync('DELETE FROM templates WHERE id = ?', [id]);
}
