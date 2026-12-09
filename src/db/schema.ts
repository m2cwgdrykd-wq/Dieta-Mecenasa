import type { Db } from './types';
import { SEED_PRODUCTS } from './seed';

/**
 * Migracje wersjonowane przez PRAGMA user_version.
 * Każda tabela ma `created_at`/`updated_at` – przygotowanie pod przyszłą synchronizację.
 */
const MIGRATIONS: string[] = [
  /* v1 */ `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    brand TEXT,
    category TEXT NOT NULL DEFAULT 'pozostale',
    kcal REAL NOT NULL DEFAULT 0,
    protein REAL NOT NULL DEFAULT 0,
    fat REAL NOT NULL DEFAULT 0,
    carbs REAL NOT NULL DEFAULT 0,
    barcode TEXT,
    unit_name TEXT,
    unit_grams REAL,
    source TEXT NOT NULL DEFAULT 'user',
    favorite INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
  CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);

  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    tag TEXT,
    servings REAL NOT NULL DEFAULT 1,
    photo_uri TEXT,
    favorite INTEGER NOT NULL DEFAULT 0,
    manual INTEGER NOT NULL DEFAULT 0,
    m_kcal REAL, m_protein REAL, m_fat REAL, m_carbs REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS meal_ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    grams REAL NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_ing_meal ON meal_ingredients(meal_id);

  CREATE TABLE IF NOT EXISTS plan_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    slot TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('meal','product')),
    meal_id INTEGER REFERENCES meals(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    qty REAL NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_plan_date ON plan_entries(date);

  CREATE TABLE IF NOT EXISTS diary_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    slot TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('meal','product','quick')),
    meal_id INTEGER REFERENCES meals(id) ON DELETE SET NULL,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    plan_entry_id INTEGER UNIQUE REFERENCES plan_entries(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    qty REAL NOT NULL,
    unit_kcal REAL NOT NULL, unit_protein REAL NOT NULL, unit_fat REAL NOT NULL, unit_carbs REAL NOT NULL,
    kcal REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL, carbs REAL NOT NULL,
    manual INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_diary_date ON diary_entries(date);

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    effective_from TEXT NOT NULL UNIQUE,
    kcal REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL, carbs REAL NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('day','week')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS template_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
    day_index INTEGER NOT NULL,
    slot TEXT NOT NULL,
    kind TEXT NOT NULL,
    meal_id INTEGER REFERENCES meals(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    qty REAL NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS pantry (
    product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    grams REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shopping_state (
    product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    checked INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    custom_grams REAL
  );

  CREATE TABLE IF NOT EXISTS shopping_manual (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount TEXT,
    category TEXT NOT NULL DEFAULT 'pozostale',
    checked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export const DEFAULT_GOAL = { kcal: 2200, protein: 150, fat: 70, carbs: 240 };

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      if (version === 0) await seed(db);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}

async function seed(db: Db) {
  const now = new Date().toISOString();
  for (const p of SEED_PRODUCTS) {
    await db.runAsync(
      `INSERT INTO products (name, category, kcal, protein, fat, carbs, unit_name, unit_grams, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'base', ?, ?)`,
      [p[0], p[1], p[2], p[3], p[4], p[5], p[6] ?? null, p[7] ?? null, now, now],
    );
  }
  await db.runAsync(
    `INSERT INTO goals (effective_from, kcal, protein, fat, carbs, created_at) VALUES ('2000-01-01', ?, ?, ?, ?, ?)`,
    [DEFAULT_GOAL.kcal, DEFAULT_GOAL.protein, DEFAULT_GOAL.fat, DEFAULT_GOAL.carbs, now],
  );
}

/** Tabele w kolejności bezpiecznej dla eksportu/importu (rodzice przed dziećmi). */
export const BACKUP_TABLES = [
  'settings',
  'products',
  'meals',
  'meal_ingredients',
  'plan_entries',
  'diary_entries',
  'goals',
  'templates',
  'template_items',
  'pantry',
  'shopping_state',
  'shopping_manual',
] as const;
