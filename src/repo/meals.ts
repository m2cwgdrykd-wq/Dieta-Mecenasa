import type { Db } from '../db/types';
import { nowIso } from '../db/types';
import { forGrams, macros, perServing, recipeTotals, scale, ZERO, type Macros } from '../domain/nutrition';
import { per100, type Product } from './products';

export type MealRow = {
  id: number;
  name: string;
  description: string | null;
  tag: string | null;
  servings: number;
  photo_uri: string | null;
  favorite: number;
  manual: number;
  m_kcal: number | null;
  m_protein: number | null;
  m_fat: number | null;
  m_carbs: number | null;
  created_at: string;
  updated_at: string;
};

export type MealListItem = MealRow & {
  ingredient_count: number;
  /** wartości na 1 porcję – już z uwzględnieniem ręcznej korekty */
  portion: Macros;
  /** wartości całego przepisu */
  total: Macros;
};

export type Ingredient = {
  id: number;
  product_id: number;
  grams: number;
  position: number;
  product: Product;
};

export type MealDetails = MealRow & { ingredients: Ingredient[]; total: Macros; portion: Macros };

export type MealInput = {
  name: string;
  description?: string | null;
  tag?: string | null;
  servings: number;
  photo_uri?: string | null;
  favorite?: boolean;
  /** ręczna korekta wartości na 1 porcję; null = licz automatycznie ze składników */
  manual?: Macros | null;
  ingredients: { product_id: number; grams: number }[];
};

/** Wartości na porcję i całość – jedno źródło prawdy dla całej aplikacji. */
export function mealNutrition(meal: MealRow, computedTotal: Macros): { portion: Macros; total: Macros } {
  if (meal.manual) {
    const portion = macros(meal.m_kcal, meal.m_protein, meal.m_fat, meal.m_carbs);
    return { portion, total: scale(portion, meal.servings) };
  }
  return { total: computedTotal, portion: perServing(computedTotal, meal.servings) };
}

export async function listMeals(
  db: Db,
  opts: { search?: string; tag?: string | null; favoritesOnly?: boolean; sort?: 'name' | 'recent' | 'kcal' } = {},
): Promise<MealListItem[]> {
  const where: string[] = ['1=1'];
  const params: (string | number)[] = [];
  const q = opts.search?.trim();
  if (q) {
    for (const word of q.split(/\s+/)) {
      where.push(`(m.name LIKE ? OR IFNULL(m.description,'') LIKE ? OR EXISTS (
        SELECT 1 FROM meal_ingredients i2 JOIN products p2 ON p2.id = i2.product_id
        WHERE i2.meal_id = m.id AND p2.name LIKE ?))`);
      params.push(`%${word}%`, `%${word}%`, `%${word}%`);
    }
  }
  if (opts.tag) {
    where.push('m.tag = ?');
    params.push(opts.tag);
  }
  if (opts.favoritesOnly) where.push('m.favorite = 1');
  const rows = await db.getAllAsync<
    MealRow & { ingredient_count: number; t_kcal: number; t_protein: number; t_fat: number; t_carbs: number }
  >(
    `SELECT m.*, COUNT(i.id) AS ingredient_count,
       IFNULL(SUM(i.grams * p.kcal / 100.0), 0) AS t_kcal,
       IFNULL(SUM(i.grams * p.protein / 100.0), 0) AS t_protein,
       IFNULL(SUM(i.grams * p.fat / 100.0), 0) AS t_fat,
       IFNULL(SUM(i.grams * p.carbs / 100.0), 0) AS t_carbs
     FROM meals m
     LEFT JOIN meal_ingredients i ON i.meal_id = m.id
     LEFT JOIN products p ON p.id = i.product_id
     WHERE ${where.join(' AND ')}
     GROUP BY m.id
     ORDER BY m.favorite DESC, ${opts.sort === 'recent' ? 'm.updated_at DESC' : 'm.name COLLATE NOCASE'}`,
    params,
  );
  const items = rows.map(({ t_kcal, t_protein, t_fat, t_carbs, ...m }) => {
    const n = mealNutrition(m, macros(t_kcal, t_protein, t_fat, t_carbs));
    return { ...m, ...n };
  });
  if (opts.sort === 'kcal') items.sort((a, b) => b.favorite - a.favorite || a.portion.kcal - b.portion.kcal);
  return items;
}

export async function getMeal(db: Db, id: number): Promise<MealDetails | null> {
  const meal = await db.getFirstAsync<MealRow>('SELECT * FROM meals WHERE id = ?', [id]);
  if (!meal) return null;
  const rows = await db.getAllAsync<Ingredient & { p: string }>(
    `SELECT i.id, i.product_id, i.grams, i.position, json_object(
        'id', p.id, 'name', p.name, 'brand', p.brand, 'category', p.category, 'kcal', p.kcal,
        'protein', p.protein, 'fat', p.fat, 'carbs', p.carbs, 'barcode', p.barcode,
        'unit_name', p.unit_name, 'unit_grams', p.unit_grams, 'source', p.source,
        'favorite', p.favorite, 'archived', p.archived) AS p
     FROM meal_ingredients i JOIN products p ON p.id = i.product_id
     WHERE i.meal_id = ? ORDER BY i.position, i.id`,
    [id],
  );
  const ingredients: Ingredient[] = rows.map((r) => ({
    id: r.id,
    product_id: r.product_id,
    grams: r.grams,
    position: r.position,
    product: JSON.parse(r.p),
  }));
  const computed = recipeTotals(ingredients.map((i) => ({ per100: per100(i.product), grams: i.grams })));
  return { ...meal, ingredients, ...mealNutrition(meal, computed) };
}

/** Wartości porcji posiłku (np. do dodania do dziennika). */
export async function mealPortion(db: Db, id: number): Promise<{ name: string; portion: Macros } | null> {
  const m = await getMeal(db, id);
  return m ? { name: m.name, portion: m.portion } : null;
}

function validate(input: MealInput) {
  if (!input.name.trim()) throw new Error('Podaj nazwę posiłku.');
  if (!(input.servings > 0)) throw new Error('Liczba porcji musi być większa od zera.');
  if (!input.manual && input.ingredients.length === 0) {
    throw new Error('Dodaj co najmniej jeden składnik albo wpisz wartości odżywcze ręcznie.');
  }
  for (const i of input.ingredients) {
    if (!(i.grams > 0)) throw new Error('Gramatura każdego składnika musi być większa od zera.');
  }
}

export async function saveMeal(db: Db, input: MealInput, id?: number | null): Promise<number> {
  validate(input);
  const now = nowIso();
  const m = input.manual;
  const vals = [
    input.name.trim(),
    input.description?.trim() || null,
    input.tag || null,
    input.servings,
    input.photo_uri || null,
    input.favorite ? 1 : 0,
    m ? 1 : 0,
    m ? m.kcal : null,
    m ? m.protein : null,
    m ? m.fat : null,
    m ? m.carbs : null,
  ];
  let mealId = id ?? 0;
  await db.withTransactionAsync(async () => {
    if (id) {
      await db.runAsync(
        `UPDATE meals SET name=?, description=?, tag=?, servings=?, photo_uri=?, favorite=?, manual=?,
         m_kcal=?, m_protein=?, m_fat=?, m_carbs=?, updated_at=? WHERE id=?`,
        [...vals, now, id],
      );
      await db.runAsync('DELETE FROM meal_ingredients WHERE meal_id = ?', [id]);
    } else {
      const r = await db.runAsync(
        `INSERT INTO meals (name, description, tag, servings, photo_uri, favorite, manual,
         m_kcal, m_protein, m_fat, m_carbs, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [...vals, now, now],
      );
      mealId = r.lastInsertRowId;
    }
    let pos = 0;
    for (const ing of input.ingredients) {
      await db.runAsync('INSERT INTO meal_ingredients (meal_id, product_id, grams, position) VALUES (?,?,?,?)', [
        mealId,
        ing.product_id,
        ing.grams,
        pos++,
      ]);
    }
  });
  return mealId;
}

export async function duplicateMeal(db: Db, id: number): Promise<number> {
  const m = await getMeal(db, id);
  if (!m) throw new Error('Nie znaleziono posiłku.');
  return saveMeal(db, {
    name: `${m.name} (kopia)`,
    description: m.description,
    tag: m.tag,
    servings: m.servings,
    photo_uri: m.photo_uri,
    favorite: false,
    manual: m.manual ? macros(m.m_kcal, m.m_protein, m.m_fat, m.m_carbs) : null,
    ingredients: m.ingredients.map((i) => ({ product_id: i.product_id, grams: i.grams })),
  });
}

/** Usuwa posiłek. Historia (dziennik) zachowuje zapisane wartości; plan i szablony są czyszczone. */
export async function deleteMeal(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM meals WHERE id = ?', [id]);
}

export async function toggleMealFavorite(db: Db, id: number): Promise<void> {
  await db.runAsync('UPDATE meals SET favorite = 1 - favorite, updated_at = ? WHERE id = ?', [nowIso(), id]);
}

export async function mealUsage(db: Db, id: number): Promise<{ plan: number; diary: number }> {
  const p = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM plan_entries WHERE meal_id = ?', [id]);
  const d = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM diary_entries WHERE meal_id = ?', [id]);
  return { plan: p?.n ?? 0, diary: d?.n ?? 0 };
}

/** Wartości pojedynczego składnika – pomocniczo dla edytora. */
export function ingredientMacros(product: Product, grams: number): Macros {
  return product ? forGrams(per100(product), grams) : ZERO;
}
