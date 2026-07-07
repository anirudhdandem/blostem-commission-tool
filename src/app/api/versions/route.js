import { dbRun, listVersions, latestVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { ISSUERS, PARTNERS } from '@/lib/template';
import { diffVersions } from '@/lib/diff';

export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  return Response.json({ versions: await listVersions() });
}

// Save a new version. Body: { data, note? }
export async function POST(req) {
  const session = await getSession();
  if (!session) return unauthorized();

  const body = await req.json().catch(() => null);
  const clean = sanitize(body?.data);
  if (!clean) return Response.json({ error: 'Invalid rates payload.' }, { status: 400 });

  const prev = await latestVersion();
  const changes = diffVersions(prev?.data || {}, clean);
  if (changes.length === 0) {
    return Response.json({ error: 'No changes to save — the rates are identical to the latest version.' }, { status: 400 });
  }

  const info = await dbRun(
    'INSERT INTO versions (created_by, note, change_count, data) VALUES (?, ?, ?, ?)',
    [session.email, String(body.note || '').slice(0, 300) || null, changes.length, JSON.stringify(clean)]
  );

  return Response.json({ ok: true, id: info.lastInsertRowid, changeCount: changes.length });
}

// Only accept known issuers/tenures/partners with numeric (or empty) values.
function sanitize(data) {
  if (!data || typeof data !== 'object') return null;
  const out = {};
  for (const issuer of ISSUERS) {
    const src = data[issuer.id];
    if (!src || typeof src !== 'object') return null;
    out[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = src[tenure];
      if (!row || typeof row !== 'object') return null;
      const partners = {};
      for (const p of PARTNERS) partners[p] = num(row.partners?.[p]);
      const cleanRow = { actual: num(row.actual), partners };
      if (issuer.hasMaxAllowed) cleanRow.maxAllowed = num(row.maxAllowed);
      out[issuer.id][tenure] = cleanRow;
    }
  }
  return out;
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 10000) / 10000;
}
