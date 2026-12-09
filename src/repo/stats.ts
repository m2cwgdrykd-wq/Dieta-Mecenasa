import type { Db } from '../db/types';
import { addDays, rangeDays, startOfMonth, startOfWeek, today } from '../domain/dates';
import { goalStatus, macros, type GoalStatus, type Macros } from '../domain/nutrition';
import { goalForDate, listGoals } from './goals';

export type DayStat = Macros & { date: string; entries: number; goal: Macros; status: GoalStatus };

export async function dailyStats(db: Db, from: string, to: string): Promise<DayStat[]> {
  const rows = await db.getAllAsync<Macros & { date: string; entries: number }>(
    `SELECT date, SUM(kcal) kcal, SUM(protein) protein, SUM(fat) fat, SUM(carbs) carbs, COUNT(*) entries
     FROM diary_entries WHERE date BETWEEN ? AND ? GROUP BY date`,
    [from, to],
  );
  const goals = await listGoals(db);
  const byDate = new Map(rows.map((r) => [r.date, r]));
  return rangeDays(from, to).map((date) => {
    const r = byDate.get(date);
    const goal = goalForDate(goals, date);
    const m = r ? macros(r.kcal, r.protein, r.fat, r.carbs) : macros(0, 0, 0, 0);
    return { date, ...m, entries: r?.entries ?? 0, goal, status: goalStatus(m.kcal, goal.kcal) };
  });
}

export type Summary = {
  days: DayStat[];
  loggedDays: number;
  avg: Macros;
  avgGoal: Macros;
  metDays: number;
  overDays: number;
  underDays: number;
  goalRate: number; // udział dni z celem osiągniętym wśród dni z wpisami
  topDays: DayStat[];
  topMeals: { name: string; count: number; kcal: number }[];
};

export async function summary(db: Db, days: number, end = today()): Promise<Summary> {
  const from = addDays(end, -(days - 1));
  const all = await dailyStats(db, from, end);
  const logged = all.filter((d) => d.entries > 0);
  const n = logged.length || 1;
  const s = logged.reduce(
    (a, d) => ({ kcal: a.kcal + d.kcal, protein: a.protein + d.protein, fat: a.fat + d.fat, carbs: a.carbs + d.carbs }),
    macros(0, 0, 0, 0),
  );
  const g = logged.reduce(
    (a, d) => ({ kcal: a.kcal + d.goal.kcal, protein: a.protein + d.goal.protein, fat: a.fat + d.goal.fat, carbs: a.carbs + d.goal.carbs }),
    macros(0, 0, 0, 0),
  );
  const topMeals = await db.getAllAsync<{ name: string; count: number; kcal: number }>(
    `SELECT name, COUNT(*) count, SUM(kcal) kcal FROM diary_entries WHERE date BETWEEN ? AND ?
     GROUP BY LOWER(name) ORDER BY count DESC, kcal DESC LIMIT 8`,
    [from, end],
  );
  const met = logged.filter((d) => d.status === 'met').length;
  return {
    days: all,
    loggedDays: logged.length,
    avg: { kcal: s.kcal / n, protein: s.protein / n, fat: s.fat / n, carbs: s.carbs / n },
    avgGoal: { kcal: g.kcal / n, protein: g.protein / n, fat: g.fat / n, carbs: g.carbs / n },
    metDays: met,
    overDays: logged.filter((d) => d.status === 'over').length,
    underDays: logged.filter((d) => d.status === 'under').length,
    goalRate: logged.length ? met / logged.length : 0,
    topDays: [...logged].sort((a, b) => b.kcal - a.kcal).slice(0, 5),
    topMeals,
  };
}

export type PeriodStat = { start: string; label: string; avgKcal: number; avgGoal: number; logged: number; met: number };

function aggregate(days: DayStat[], keyFn: (d: string) => string, labelFn: (k: string) => string): PeriodStat[] {
  const map = new Map<string, DayStat[]>();
  for (const d of days) {
    const k = keyFn(d.date);
    map.set(k, [...(map.get(k) ?? []), d]);
  }
  return [...map.entries()].map(([k, list]) => {
    const logged = list.filter((d) => d.entries > 0);
    const n = logged.length || 1;
    return {
      start: k,
      label: labelFn(k),
      avgKcal: logged.reduce((a, d) => a + d.kcal, 0) / n,
      avgGoal: logged.length ? logged.reduce((a, d) => a + d.goal.kcal, 0) / n : list[list.length - 1].goal.kcal,
      logged: logged.length,
      met: logged.filter((d) => d.status === 'met').length,
    };
  });
}

export async function weeklyStats(db: Db, weeks = 12): Promise<PeriodStat[]> {
  const end = today();
  const from = addDays(startOfWeek(end), -7 * (weeks - 1));
  const days = await dailyStats(db, from, end);
  return aggregate(days, startOfWeek, (k) => `${k.slice(8, 10)}.${k.slice(5, 7)}`);
}

export async function monthlyStats(db: Db, months = 6): Promise<PeriodStat[]> {
  const end = today();
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - (months - 1));
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  const days = await dailyStats(db, from, end);
  const short = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  return aggregate(days, startOfMonth, (k) => short[Number(k.slice(5, 7)) - 1]);
}
