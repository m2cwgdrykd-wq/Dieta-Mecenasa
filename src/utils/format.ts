/** Zaokrąglanie wyłącznie na potrzeby wyświetlania. */
export function fmt(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  const f = Math.pow(10, decimals);
  const r = Math.round((n + Number.EPSILON) * f) / f;
  const s = decimals > 0 ? String(r) : String(Math.round(n));
  return s.replace('.', ',').replace(/^-0$/, '0');
}

export const kcal = (n: number) => `${fmt(n)} kcal`;
export const grams = (n: number) => `${fmt(n, 1)} g`;

/** Parsowanie liczb wpisywanych z klawiatury (akceptuje przecinek). */
export function parseNum(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = String(s).trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Wartość do pola tekstowego (bez zbędnych zer). */
export function toInput(n: number | null | undefined, decimals = 2): string {
  if (n == null || !Number.isFinite(n)) return '';
  return fmt(n, decimals);
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}
