/**
 * Czysta logika obliczeń odżywczych.
 * Wszystkie wartości są przechowywane z pełną precyzją (float),
 * zaokrąglanie następuje WYŁĄCZNIE przy wyświetlaniu (patrz utils/format.ts).
 */

export type Macros = {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
};

export const ZERO: Macros = Object.freeze({ kcal: 0, protein: 0, fat: 0, carbs: 0 });

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function macros(kcal: unknown, protein: unknown, fat: unknown, carbs: unknown): Macros {
  return { kcal: num(kcal), protein: num(protein), fat: num(fat), carbs: num(carbs) };
}

export function scale(m: Macros, factor: number): Macros {
  const f = num(factor);
  return { kcal: m.kcal * f, protein: m.protein * f, fat: m.fat * f, carbs: m.carbs * f };
}

export function add(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    fat: a.fat + b.fat,
    carbs: a.carbs + b.carbs,
  };
}

export function sum(list: Macros[]): Macros {
  return list.reduce<Macros>((acc, m) => add(acc, m), { ...ZERO });
}

/** Wartości dla podanej gramatury produktu opisanego na 100 g. */
export function forGrams(per100: Macros, grams: number): Macros {
  return scale(per100, num(grams) / 100);
}

export type IngredientLike = { per100: Macros; grams: number };

/** Suma całego przepisu (wszystkie składniki). */
export function recipeTotals(ingredients: IngredientLike[]): Macros {
  return sum(ingredients.map((i) => forGrams(i.per100, i.grams)));
}

/** Wartości na 1 porcję. */
export function perServing(totals: Macros, servings: number): Macros {
  const s = num(servings) > 0 ? num(servings) : 1;
  return scale(totals, 1 / s);
}

/** Szacunkowe kcal z makroskładników (4/9/4). */
export function kcalFromMacros(protein: number, fat: number, carbs: number): number {
  return num(protein) * 4 + num(fat) * 9 + num(carbs) * 4;
}

/** Udział energii z poszczególnych makro (0..1). */
export function energySplit(m: Macros): { protein: number; fat: number; carbs: number } {
  const p = m.protein * 4;
  const f = m.fat * 9;
  const c = m.carbs * 4;
  const t = p + f + c;
  if (t <= 0) return { protein: 0, fat: 0, carbs: 0 };
  return { protein: p / t, fat: f / t, carbs: c / t };
}

export function progress(value: number, goal: number): number {
  if (!goal || goal <= 0) return 0;
  return value / goal;
}

/**
 * Czy dzień spełnia cel kaloryczny: spożycie w przedziale ±10% celu.
 */
export const GOAL_TOLERANCE = 0.1;
export function goalMet(kcal: number, goalKcal: number): boolean {
  if (!goalKcal) return false;
  return kcal >= goalKcal * (1 - GOAL_TOLERANCE) && kcal <= goalKcal * (1 + GOAL_TOLERANCE);
}

export type GoalStatus = 'none' | 'under' | 'met' | 'over';
export function goalStatus(kcal: number, goalKcal: number): GoalStatus {
  if (kcal <= 0) return 'none';
  if (goalMet(kcal, goalKcal)) return 'met';
  return kcal > goalKcal ? 'over' : 'under';
}
