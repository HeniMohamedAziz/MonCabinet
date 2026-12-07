import Database from 'better-sqlite3';
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';
import { app } from 'electron';
import * as schema from './schema';
import fs from 'fs';

// Lazily initialized after initDatabase() is called
let _db: BetterSQLite3Database<typeof schema> | null = null;

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!_db) throw new Error('Database not initialized. Call initDatabase() first.');
  return _db;
}

// Proxy export so modules can import db before initDatabase() runs
export const db = new Proxy({} as BetterSQLite3Database<typeof schema>, {
  get(_target, prop) {
    return (getDb() as any)[prop];
  }
});

/**
 * Initializes the SQLite database and runs migrations.
 * Must be called after app.whenReady().
 */
export function initDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'local_db.sqlite3');
  console.log(`Initializing database at ${dbPath}`);

  const sqlite = new Database(dbPath);
  _db = drizzle(sqlite, { schema });

  // In dev: app.getAppPath() = project root (where /drizzle lives)
  // In production: use process.resourcesPath
  const migrationsFolder = app.isPackaged
    ? path.join(process.resourcesPath, 'drizzle')
    : path.join(app.getAppPath(), 'drizzle');

  if (fs.existsSync(migrationsFolder)) {
    migrate(_db, { migrationsFolder });
    console.log('Database migrations applied from:', migrationsFolder);

    // Self-healing: Ensure messages table exists (backup for migration failure)
    _db.run(sql`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY NOT NULL,
        sender_role TEXT NOT NULL,
        content TEXT NOT NULL,
        timestamp INTEGER NOT NULL
      )
    `);

    // Self-healing: Ensure custom field tables exist
    _db.run(sql`
      CREATE TABLE IF NOT EXISTS patient_field_definitions (
        id TEXT PRIMARY KEY NOT NULL,
        doctor_id TEXT NOT NULL,
        patient_id TEXT,
        key TEXT,
        label TEXT NOT NULL,
        field_type TEXT NOT NULL,
        is_required INTEGER NOT NULL DEFAULT 0,
        options_json TEXT,
        placeholder TEXT,
        help_text TEXT,
        section TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    _db.run(sql`
      CREATE TABLE IF NOT EXISTS patient_field_values (
        id TEXT PRIMARY KEY NOT NULL,
        patient_id TEXT NOT NULL,
        field_definition_id TEXT NOT NULL,
        value_text TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    _db.run(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS patient_field_values_patient_field_unique
      ON patient_field_values (patient_id, field_definition_id)
    `);

    // Self-healing: Add new columns to patients (SQLite ignores ADD COLUMN if it fails)
    try { _db.run(sql`ALTER TABLE patients ADD COLUMN updated_by TEXT`); } catch { /* already exists */ }
    try { _db.run(sql`ALTER TABLE patients ADD COLUMN flag TEXT`); } catch { /* already exists */ }

    // Self-healing: Ensure attachments table exists
    _db.run(sql`
      CREATE TABLE IF NOT EXISTS patient_attachments (
        id TEXT PRIMARY KEY NOT NULL,
        patient_id TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_type TEXT NOT NULL,
        uploaded_by TEXT NOT NULL,
        uploaded_at INTEGER NOT NULL
      )
    `);

    // Ensure attachments directory exists on disk
    const attachmentsDir = path.join(app.getPath('userData'), 'attachments');
    if (!fs.existsSync(attachmentsDir)) fs.mkdirSync(attachmentsDir, { recursive: true });

    // Initial Seed: Ensure default doctor exists for visits
    const doctorExists = _db.select().from(schema.users).where(eq(schema.users.id, 'doctor-1')).get();
    if (!doctorExists) {
      console.log('Seeding default doctor...');
      _db.insert(schema.users).values({
        id: 'doctor-1',
        role: 'doctor',
        email: 'admin@clinic.local',
        passwordHash: 'password', // mock
        createdAt: new Date(),
      }).run();
    }
  } else {
    console.warn('Migrations folder not found at:', migrationsFolder, '- skipping migrations.');
  }
}

import { eq, sql } from 'drizzle-orm';

