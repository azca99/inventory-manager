import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA_PATH = path.join(import.meta.dirname, 'schema.sql');
export const DEFAULT_DB_PATH = path.resolve(
  import.meta.dirname,
  '../../data/inventory.sqlite'
);

/**
 * Abre una conexión SQLite, activa integridad referencial y asegura el esquema.
 * @param {string} [dbPath] Ruta del archivo SQLite o ':memory:' para pruebas.
 * @returns {DatabaseSync}
 */
export function openDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  const isMemory = dbPath === ':memory:';

  if (!isMemory) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  return db;
}
