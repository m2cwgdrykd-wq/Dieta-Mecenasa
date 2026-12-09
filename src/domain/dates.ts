/** Daty przechowujemy jako lokalne 'YYYY-MM-DD' (bez stref czasowych). */

export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0); // południe = odporność na zmianę czasu
}

export function today(): ISODate {
  return toISO(new Date());
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86400000);
}

/** Poniedziałek tygodnia zawierającego datę. */
export function startOfWeek(s: ISODate): ISODate {
  const d = fromISO(s);
  const dow = (d.getDay() + 6) % 7; // 0 = poniedziałek
  return addDays(s, -dow);
}

export function weekDays(start: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function rangeDays(from: ISODate, to: ISODate): ISODate[] {
  const n = diffDays(to, from);
  if (n < 0) return [];
  return Array.from({ length: n + 1 }, (_, i) => addDays(from, i));
}

export function startOfMonth(s: ISODate): ISODate {
  return s.slice(0, 8) + '01';
}

export function addMonths(s: ISODate, n: number): ISODate {
  const d = fromISO(startOfMonth(s));
  d.setMonth(d.getMonth() + n);
  return toISO(d);
}

export function daysInMonth(s: ISODate): number {
  const d = fromISO(startOfMonth(s));
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export const DAY_SHORT = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'];
export const DAY_LONG = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
export const MONTHS = [
  'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec',
  'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień',
];
export const MONTHS_GEN = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];

export function dayIndex(s: ISODate): number {
  return (fromISO(s).getDay() + 6) % 7;
}

export function formatLong(s: ISODate): string {
  const d = fromISO(s);
  return `${DAY_LONG[dayIndex(s)]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
}

export function formatShort(s: ISODate): string {
  const d = fromISO(s);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()].slice(0, 3)}`;
}

export function formatNumeric(s: ISODate): string {
  const [y, m, d] = s.split('-');
  return `${d}.${m}.${y}`;
}

export function relativeLabel(s: ISODate): string {
  const diff = diffDays(s, today());
  if (diff === 0) return 'Dzisiaj';
  if (diff === -1) return 'Wczoraj';
  if (diff === 1) return 'Jutro';
  return formatLong(s);
}

export function monthLabel(s: ISODate): string {
  const d = fromISO(s);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function isValidISO(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(fromISO(s)) === s;
}
