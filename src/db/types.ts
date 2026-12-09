/**
 * Minimalny interfejs bazy danych używany przez repozytoria.
 * Implementuje go expo-sqlite (SQLiteDatabase) na telefonie oraz adapter
 * better-sqlite3 w testach – dzięki temu cała logika danych jest testowalna,
 * a w przyszłości można podmienić warstwę danych (np. na synchronizowaną).
 */
export type SqlParam = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlParam[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync<T>(sql: string, params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export const nowIso = () => new Date().toISOString();
