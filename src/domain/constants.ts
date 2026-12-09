export const SLOTS = [
  { key: 'breakfast', label: 'Śniadanie', icon: 'sunrise' },
  { key: 'second_breakfast', label: 'Drugie śniadanie', icon: 'coffee' },
  { key: 'lunch', label: 'Obiad', icon: 'plate' },
  { key: 'afternoon', label: 'Podwieczorek', icon: 'apple' },
  { key: 'dinner', label: 'Kolacja', icon: 'moon' },
  { key: 'snack', label: 'Przekąski', icon: 'spark' },
] as const;

export type SlotKey = (typeof SLOTS)[number]['key'];

export const SLOT_KEYS = SLOTS.map((s) => s.key) as SlotKey[];

export function slotLabel(key: string): string {
  return SLOTS.find((s) => s.key === key)?.label ?? 'Inne';
}

export function isSlot(key: unknown): key is SlotKey {
  return typeof key === 'string' && (SLOT_KEYS as string[]).includes(key);
}

/** Proponowany posiłek wg godziny – ułatwia dodawanie jednym kliknięciem. */
export function slotForHour(h: number): SlotKey {
  if (h < 10) return 'breakfast';
  if (h < 12) return 'second_breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'dinner';
  return 'snack';
}

export const CATEGORIES = [
  { key: 'warzywa', label: 'Warzywa' },
  { key: 'owoce', label: 'Owoce' },
  { key: 'mieso', label: 'Mięso i ryby' },
  { key: 'nabial', label: 'Nabiał i jaja' },
  { key: 'zbozowe', label: 'Produkty zbożowe' },
  { key: 'przyprawy', label: 'Przyprawy i sosy' },
  { key: 'napoje', label: 'Napoje' },
  { key: 'pozostale', label: 'Pozostałe' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];

export function categoryLabel(key: string): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? 'Pozostałe';
}

export function isCategory(key: unknown): key is CategoryKey {
  return typeof key === 'string' && CATEGORIES.some((c) => c.key === key);
}

export const MEAL_TAGS = ['Śniadanie', 'Obiad', 'Kolacja', 'Przekąska', 'Deser', 'Inne'] as const;
