/**
 * Integracja z Open Food Facts (https://world.openfoodfacts.org) – darmowa,
 * otwarta baza produktów. Nie wymaga klucza API. Wymaga połączenia z internetem.
 * API v2: GET /api/v2/product/{barcode}.json, wyszukiwanie: /cgi/search.pl
 */
import type { ProductInput } from '../repo/products';

const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_pl,generic_name_pl,brands,nutriments,categories_tags,quantity,serving_size,serving_quantity';
const HEADERS = { 'User-Agent': 'DietaMecenasa/1.0 (mobile app)', Accept: 'application/json' };

export type OffProduct = ProductInput & { hasNutrition: boolean; quantity?: string | null };

const n = (v: unknown): number | null => {
  const x = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) ? x : null;
};

export function mapCategory(tags: string[] = []): string {
  const t = tags.join(' ');
  const rules: [RegExp, string][] = [
    [/beverages|drinks|waters|juices|sodas|coffees|teas/, 'napoje'],
    [/dairies|cheeses|yogurts|milks|eggs|butters|creams/, 'nabial'],
    [/meats|poultry|fishes|seafood|hams|sausages/, 'mieso'],
    [/fruits(?!-juices)/, 'owoce'],
    [/vegetables|legumes|potatoes|mushrooms/, 'warzywa'],
    [/cereals|breads|pastas|rices|flours|breakfast-cereals|grains/, 'zbozowe'],
    [/spices|condiments|sauces|salts|vinegars|oils|sweeteners|honeys/, 'przyprawy'],
  ];
  for (const [re, cat] of rules) if (re.test(t)) return cat;
  return 'pozostale';
}

/** Mapuje surowy obiekt produktu OFF na nasz format (wartości na 100 g). */
export function mapOffProduct(raw: any, barcode?: string): OffProduct | null {
  if (!raw) return null;
  const nut = raw.nutriments ?? {};
  let kcal = n(nut['energy-kcal_100g']);
  if (kcal == null) {
    const kj = n(nut['energy-kj_100g']) ?? (nut['energy_unit'] === 'kcal' ? null : n(nut['energy_100g']));
    if (kj != null) kcal = kj / 4.184;
    else if (nut['energy_unit'] === 'kcal') kcal = n(nut['energy_100g']);
  }
  const protein = n(nut['proteins_100g']);
  const fat = n(nut['fat_100g']);
  const carbs = n(nut['carbohydrates_100g']);
  const name = String(raw.product_name_pl || raw.product_name || raw.generic_name_pl || '').trim();
  const brand = String(raw.brands || '').split(',')[0]?.trim() || null;
  const hasNutrition = kcal != null && protein != null && fat != null && carbs != null;
  const serving = n(raw.serving_quantity);
  return {
    name: name || (brand ? `${brand} – produkt` : 'Produkt z kodem ' + (barcode ?? raw.code ?? '')),
    brand,
    category: mapCategory(raw.categories_tags),
    kcal: Math.max(0, kcal ?? 0),
    protein: Math.max(0, protein ?? 0),
    fat: Math.max(0, fat ?? 0),
    carbs: Math.max(0, carbs ?? 0),
    barcode: String(barcode ?? raw.code ?? '') || null,
    unit_name: serving && serving > 0 ? 'porcja' : null,
    unit_grams: serving && serving > 0 ? serving : null,
    source: 'off',
    hasNutrition,
    quantity: raw.quantity ?? null,
  };
}

async function getJson(url: string, timeoutMs = 12000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Open Food Facts odpowiedział błędem ${res.status}.`);
    return await res.json();
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('Przekroczono czas oczekiwania na Open Food Facts. Sprawdź internet.');
    if (e instanceof Error && e.message.startsWith('Open Food Facts')) throw e;
    throw new Error('Brak połączenia z Open Food Facts. Sprawdź internet i spróbuj ponownie.');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchByBarcode(barcode: string): Promise<OffProduct | null> {
  const code = barcode.replace(/\D/g, '');
  if (!code) return null;
  const data = await getJson(`${BASE}/api/v2/product/${code}.json?fields=${FIELDS}`);
  if (!data || data.status !== 1 || !data.product) return null;
  return mapOffProduct(data.product, code);
}

export async function searchOff(query: string, page = 1): Promise<OffProduct[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url =
    `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1` +
    `&page_size=25&page=${page}&sort_by=unique_scans_n&fields=${FIELDS}`;
  const data = await getJson(url, 15000);
  const list: any[] = data?.products ?? [];
  return list
    .map((p) => mapOffProduct(p))
    .filter((p): p is OffProduct => !!p && p.hasNutrition && !!p.name);
}
