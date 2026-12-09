import Database from 'better-sqlite3';
import type { Db, SqlParam } from '../src/db/types';
import { migrate } from '../src/db/schema';

/** Adapter better-sqlite3 → interfejs Db (taki sam, jaki daje expo-sqlite na telefonie). */
export async function testDb(): Promise<Db> {
  const raw = new Database(':memory:');
  let depth = 0;
  const db: Db = {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql: string, params: SqlParam[]) {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: r.changes };
    },
    async getAllAsync<T>(sql: string, params: SqlParam[]) {
      const st = raw.prepare(sql);
      return (st.reader ? st.all(...params) : (st.run(...params), [])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: SqlParam[]) {
      const st = raw.prepare(sql);
      return ((st.reader ? st.get(...params) : (st.run(...params), undefined)) ?? null) as T | null;
    },
    async withTransactionAsync(task) {
      if (depth > 0) throw new Error('Zagnieżdżona transakcja – expo-sqlite tego nie obsługuje');
      depth++;
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
  await migrate(db);
  return db;
}

export const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
