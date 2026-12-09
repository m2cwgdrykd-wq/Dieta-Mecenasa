import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { macros, type Macros } from '../domain/nutrition';

export type Product = {
  id: number;
  name: string;
  brand: string | null;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  barcode: string | null;
  unit_name: string | null;
  unit_grams: number | null;
  source: 'base' | 'user' | 'off';
  favorite: number;
  archived: number;
};

export type ProductInput = {
  name: string;
  brand?: string | null;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  barcode?: string | null;
  unit_name?: string | null;
  unit_grams?: number | null;
  source?: Product['source'];
};

export const per100 = (p: Pick<Product, 'kcal' | 'protein' | 'fat' | 'carbs'>): Macros =>
  macros(p.kcal, p.protein, p.fat, p.carbs);

export async function listProducts(
  db: Db,
  opts: { search?: string; category?: string | null; favoritesOnly?: boolean; limit?: number } = {},
): Promise<Product[]> {
  const where: string[] = ['archived = 0'];
  const params: (string | number)[] = [];
  const q = opts.search?.trim();
  if (q) {
    // proste dopasowanie każdego słowa (niezależnie od kolejności)
    for (const word of q.split(/\s+/)) {
      where.push('(name LIKE ? OR IFNULL(brand, \'\') LIKE ? OR IFNULL(barcode, \'\') = ?)');
      params.push(`%${word}%`, `%${word}%`, word);
    }
  }
  if (opts.category) {
    where.push('category = ?');
    params.push(opts.category);
  }
  if (opts.favoritesOnly) where.push('favorite = 1');
  params.push(opts.limit ?? 500);
  return db.getAllAsync<Product>(
    `SELECT * FROM products WHERE ${where.join(' AND ')}
     ORDER BY favorite DESC, name COLLATE NOCASE LIMIT ?`,
    params,
  );
}

export async function getProduct(db: Db, id: number): Promise<Product | null> {
  return db.getFirstAsync<Product>('SELECT * FROM products WHERE id = ?', [id]);
}

export async function findProductByBarcode(db: Db, barcode: string): Promise<Product | null> {
  return db.getFirstAsync<Product>(
    'SELECT * FROM products WHERE barcode = ? AND archived = 0 ORDER BY id DESC LIMIT 1',
    [barcode],
  );
}

function validate(p: ProductInput) {
  if (!p.name.trim()) throw new Error('Podaj nazwę produktu.');
  for (const k of ['kcal', 'protein', 'fat', 'carbs'] as const) {
    if (!Number.isFinite(p[k]) || p[k] < 0) throw new Error('Wartości odżywcze muszą być liczbami ≥ 0.');
  }
  if (p.protein + p.fat + p.carbs > 100.5) {
    throw new Error('Suma białka, tłuszczu i węglowodanów nie może przekraczać 100 g na 100 g.');
  }
}

export async function saveProduct(db: Db, input: ProductInput, id?: number | null): Promise<number> {
  validate(input);
  const now = nowIso();
  const vals = [
    input.name.trim(),
    input.brand?.trim() || null,
    input.category,
    input.kcal,
    input.protein,
    input.fat,
    input.carbs,
    input.barcode?.trim() || null,
    input.unit_name?.trim() || null,
    input.unit_grams && input.unit_grams > 0 ? input.unit_grams : null,
  ];
  if (id) {
    await db.runAsync(
      `UPDATE products SET name=?, brand=?, category=?, kcal=?, protein=?, fat=?, carbs=?, barcode=?,
       unit_name=?, unit_grams=?, updated_at=? WHERE id=?`,
      [...vals, now, id],
    );
    return id;
  }
  const r = await db.runAsync(
    `INSERT INTO products (name, brand, category, kcal, protein, fat, carbs, barcode, unit_name, unit_grams,
     source, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [...vals, input.source ?? 'user', now, now],
  );
  return r.lastInsertRowId;
}

/**
 * Produkty są „archiwizowane”, a nie kasowane fizycznie – dzięki temu
 * przepisy i historia, które z nich korzystają, nadal mają poprawne dane.
 */
export async function archiveProduct(db: Db, id: number): Promise<void> {
  await db.runAsync('UPDATE products SET archived = 1, updated_at = ? WHERE id = ?', [nowIso(), id]);
  await db.runAsync('DELETE FROM pantry WHERE product_id = ?', [id]);
}

export async function toggleProductFavorite(db: Db, id: number): Promise<void> {
  await db.runAsync('UPDATE products SET favorite = 1 - favorite, updated_at = ? WHERE id = ?', [nowIso(), id]);
}

export async function productUsage(db: Db, id: number): Promise<{ meals: number; plan: number }> {
  const m = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(DISTINCT meal_id) AS n FROM meal_ingredients WHERE product_id = ?',
    [id],
  );
  const p = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM plan_entries WHERE product_id = ?', [id]);
  return { meals: m?.n ?? 0, plan: p?.n ?? 0 };
}
