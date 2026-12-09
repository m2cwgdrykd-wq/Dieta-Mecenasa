/**
 * Czysta logika listy zakupów:
 * 1. rozwinięcie zaplanowanych posiłków na składniki,
 * 2. sumowanie tego samego produktu z wielu posiłków,
 * 3. odjęcie zapasów „Mam już w domu”,
 * 4. uwzględnienie ręcznych korekt, ukrytych pozycji i zaznaczeń.
 */

export type PlannedForShopping =
  | { kind: 'product'; productId: number; grams: number }
  | {
      kind: 'meal';
      portions: number;
      servings: number; // na ile porcji jest przepis
      ingredients: { productId: number; grams: number }[];
    };

/** Zwraca mapę productId -> wymagane gramy (suma ze wszystkich posiłków). */
export function aggregateNeeds(items: PlannedForShopping[]): Map<number, number> {
  const needs = new Map<number, number>();
  const addNeed = (pid: number, g: number) => {
    if (!(g > 0)) return;
    needs.set(pid, (needs.get(pid) ?? 0) + g);
  };
  for (const it of items) {
    if (it.kind === 'product') {
      addNeed(it.productId, it.grams);
    } else {
      const servings = it.servings > 0 ? it.servings : 1;
      const factor = it.portions / servings;
      for (const ing of it.ingredients) addNeed(ing.productId, ing.grams * factor);
    }
  }
  return needs;
}

export type ShoppingProductInfo = {
  id: number;
  name: string;
  category: string;
  unit_name: string | null;
  unit_grams: number | null;
};

export type ShoppingState = { checked: boolean; hidden: boolean; customGrams: number | null };

export type ShoppingRow = {
  productId: number;
  name: string;
  category: string;
  required: number; // suma z planu
  pantry: number; // ile mam w domu
  toBuy: number; // po odjęciu zapasów / korekcie
  custom: boolean; // ilość zmieniona ręcznie
  checked: boolean;
  unitName: string | null;
  unitGrams: number | null;
};

export function buildShoppingRows(
  needs: Map<number, number>,
  products: Map<number, ShoppingProductInfo>,
  pantry: Map<number, number>,
  state: Map<number, ShoppingState>,
): { toBuy: ShoppingRow[]; covered: ShoppingRow[]; hidden: ShoppingRow[] } {
  const toBuy: ShoppingRow[] = [];
  const covered: ShoppingRow[] = [];
  const hidden: ShoppingRow[] = [];
  for (const [pid, required] of needs) {
    const p = products.get(pid);
    if (!p) continue;
    const have = Math.max(0, pantry.get(pid) ?? 0);
    const st = state.get(pid);
    const base = Math.max(0, required - have);
    const custom = st?.customGrams != null;
    const row: ShoppingRow = {
      productId: pid,
      name: p.name,
      category: p.category,
      required,
      pantry: have,
      toBuy: custom ? Math.max(0, st!.customGrams!) : base,
      custom,
      checked: !!st?.checked,
      unitName: p.unit_name,
      unitGrams: p.unit_grams,
    };
    if (st?.hidden) hidden.push(row);
    else if (row.toBuy <= 0) covered.push(row);
    else toBuy.push(row);
  }
  const byName = (a: ShoppingRow, b: ShoppingRow) => a.name.localeCompare(b.name, 'pl');
  toBuy.sort(byName);
  covered.sort(byName);
  hidden.sort(byName);
  return { toBuy, covered, hidden };
}

/** Zaokrąglenie „sklepowe” – do pełnych gramów w górę. */
export function shopGrams(g: number): number {
  return Math.ceil(g - 1e-9);
}
