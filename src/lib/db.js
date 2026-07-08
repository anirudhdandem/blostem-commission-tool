import { createClient } from '@libsql/client';
import path from 'path';
import fs from 'fs';
import { buildSeedData, BANK_PARTNER_RATES, ISSUERS, partnersOf } from './template';

let client;
let ready;

// Uses a remote Turso database when TURSO_DATABASE_URL is set (e.g. on Vercel),
// otherwise a local SQLite file so development needs no configuration.
function getClient() {
  if (client) return client;
  if (process.env.TURSO_DATABASE_URL) {
    client = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  } else {
    const dir = path.join(process.cwd(), 'data');
    fs.mkdirSync(dir, { recursive: true });
    client = createClient({ url: 'file:' + path.join(dir, 'commission.db') });
  }
  return client;
}

async function init() {
  const c = getClient();
  await c.executeMultiple(`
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
  const count = await c.execute('SELECT COUNT(*) AS c FROM versions');
  if (Number(count.rows[0].c) === 0) {
    await c.execute({
      sql: 'INSERT INTO versions (created_by, note, change_count, data) VALUES (?, ?, ?, ?)',
      args: ['system', 'Initial rates imported from Commission Tool CSV', 0, JSON.stringify(buildSeedData())],
    });
  } else {
    await seedBankPartnerRates(c);
  }
}

// One-time migration: older databases were seeded before banks had partner
// rates. If every bank partner cell in the latest version is still empty,
// save a new version with the derived rates from BANK_PARTNER_RATES.
async function seedBankPartnerRates(c) {
  const res = await c.execute('SELECT id, data FROM versions ORDER BY id DESC LIMIT 1');
  if (!res.rows.length) return;
  const data = JSON.parse(res.rows[0].data);
  const banks = ISSUERS.filter((i) => i.type === 'bank');
  const partners = partnersOf(data);
  const hasAnyRate = banks.some((b) =>
    partners.some((p) => data[b.id]?.Annual?.partners?.[p] != null)
  );
  if (hasAnyRate) return;

  let changed = 0;
  for (const b of banks) {
    const row = data[b.id]?.Annual;
    if (!row) continue;
    for (const p of partners) {
      const rate = BANK_PARTNER_RATES[b.id]?.[p];
      if (rate != null) { row.partners[p] = rate; changed++; }
    }
  }
  if (!changed) return;
  await c.execute({
    sql: 'INSERT INTO versions (created_by, note, change_count, data) VALUES (?, ?, ?, ?)',
    args: ['system', 'Bank partner rates added (derived from NBFC pass-on averages)', changed, JSON.stringify(data)],
  });
}

async function db() {
  if (!ready) {
    ready = init().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
  return getClient();
}

export async function dbGet(sql, args = []) {
  const res = await (await db()).execute({ sql, args });
  return res.rows[0] ?? null;
}

export async function dbAll(sql, args = []) {
  const res = await (await db()).execute({ sql, args });
  return res.rows;
}

export async function dbRun(sql, args = []) {
  const res = await (await db()).execute({ sql, args });
  return {
    lastInsertRowid: res.lastInsertRowid == null ? null : Number(res.lastInsertRowid),
    changes: res.rowsAffected,
  };
}

export async function latestVersion() {
  const row = await dbGet('SELECT * FROM versions ORDER BY id DESC LIMIT 1');
  return row ? { ...row, data: JSON.parse(row.data) } : null;
}

export async function getVersion(id) {
  const row = await dbGet('SELECT * FROM versions WHERE id = ?', [id]);
  return row ? { ...row, data: JSON.parse(row.data) } : null;
}

export async function listVersions() {
  return dbAll(
    'SELECT id, created_at, created_by, note, change_count FROM versions ORDER BY id DESC'
  );
}

// All versions oldest-first with parsed data — used to trace a single cell through time.
export async function listVersionsWithData() {
  const rows = await dbAll(
    'SELECT id, created_at, created_by, note, data FROM versions ORDER BY id ASC'
  );
  return rows.map((row) => ({ ...row, data: JSON.parse(row.data) }));
}
