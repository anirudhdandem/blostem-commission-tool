// Copies the local SQLite database (data/commission.db) to a Turso database
// so an existing local history survives the move to Vercel.
//
// Usage:
//   TURSO_DATABASE_URL=libsql://<db>.turso.io TURSO_AUTH_TOKEN=<token> node scripts/migrate-to-turso.mjs
//
// Safe to re-run: it refuses to copy if the remote already has versions.

import { createClient } from '@libsql/client';
import path from 'path';

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url) {
  console.error('Set TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN) before running.');
  process.exit(1);
}

const local = createClient({ url: 'file:' + path.join(process.cwd(), 'data', 'commission.db') });
const remote = createClient({ url, authToken });

await remote.executeMultiple(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    consumed INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_by TEXT NOT NULL,
    note TEXT,
    change_count INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL
  );
`);

const existing = await remote.execute('SELECT COUNT(*) AS c FROM versions');
if (Number(existing.rows[0].c) > 0) {
  console.error('Remote database already has versions — refusing to copy on top of it.');
  process.exit(1);
}

const users = await local.execute('SELECT * FROM users ORDER BY id');
for (const u of users.rows) {
  await remote.execute({
    sql: 'INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
    args: [u.id, u.email, u.password_hash, u.created_at],
  });
}
console.log(`Copied ${users.rows.length} user(s).`);

const versions = await local.execute('SELECT * FROM versions ORDER BY id');
for (const v of versions.rows) {
  await remote.execute({
    sql: 'INSERT INTO versions (id, created_at, created_by, note, change_count, data) VALUES (?, ?, ?, ?, ?, ?)',
    args: [v.id, v.created_at, v.created_by, v.note, v.change_count, v.data],
  });
}
console.log(`Copied ${versions.rows.length} version(s). Done.`);
