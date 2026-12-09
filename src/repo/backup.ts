import type { Db, SqlParam } from '../db/types';
import { BACKUP_TABLES, SCHEMA_VERSION } from '../db/schema';
import { slotLabel } from '../domain/constants';

export const BACKUP_APP_ID = 'dieta-mecenasa';

export type Backup = {
  app: typeof BACKUP_APP_ID;
  schema: number;
  exported_at: string;
  tables: Record<string, Record<string, SqlParam>[]>;
};

export async function exportBackup(db: Db): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const t of BACKUP_TABLES) {
    tables[t] = await db.getAllAsync<Record<string, SqlParam>>(`SELECT * FROM ${t}`, []);
  }
  return { app: BACKUP_APP_ID, schema: SCHEMA_VERSION, exported_at: new Date().toISOString(), tables };
}

export function parseBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Plik nie jest prawidłowym plikiem JSON.');
  }
  if (!data || data.app !== BACKUP_APP_ID || typeof data.tables !== 'object') {
    throw new Error('To nie jest kopia zapasowa aplikacji Dieta Mecenasa.');
  }
  if (typeof data.schema !== 'number' || data.schema > SCHEMA_VERSION) {
    throw new Error('Kopia pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację.');
  }
  return data as Backup;
}

/** Przywraca dane z kopii – zastępuje WSZYSTKIE obecne dane (w jednej transakcji). */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  const columns = new Map<string, Set<string>>();
  for (const t of BACKUP_TABLES) {
    const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`, []);
    columns.set(t, new Set(info.map((c) => c.name)));
  }
  await db.withTransactionAsync(async () => {
    for (const t of [...BACKUP_TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`, []);
    for (const t of BACKUP_TABLES) {
      const rows = backup.tables[t] ?? [];
      const allowed = columns.get(t)!;
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => allowed.has(c));
        if (!cols.length) continue;
        await db.runAsync(
          `INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
          cols.map((c) => row[c] ?? null),
        );
      }
    }
  });
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : typeof v === 'number' ? String(Math.round(v * 10) / 10).replace('.', ',') : String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Eksport dziennika do CSV (separator ; – otwiera się poprawnie w polskim Excelu). */
export async function exportDiaryCsv(db: Db): Promise<string> {
  const rows = await db.getAllAsync<Record<string, SqlParam>>(
    `SELECT date, slot, name, kind, qty, kcal, protein, fat, carbs FROM diary_entries ORDER BY date, id`,
    [],
  );
  const header = ['Data', 'Posiłek', 'Nazwa', 'Typ', 'Ilość (porcje/g)', 'kcal', 'Białko (g)', 'Tłuszcz (g)', 'Węglowodany (g)'];
  return '\uFEFF' + [header.join(';'), ...rows.map((r) => Object.values({ ...r, slot: slotLabel(String(r.slot)), kind: r.kind === 'meal' ? 'posiłek' : r.kind === 'product' ? 'produkt' : 'szybki wpis' }).map(csvCell).join(';'))].join('\n');
}
