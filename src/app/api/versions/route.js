import { dbRun, listVersions, latestVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { ISSUERS, PARTNERS } from '@/lib/template'; // PARTNERS = fallback default list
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

// Only accept known issuers/tenures with numeric (or empty) values, keyed by
// the partner list sent in the payload (falling back to the default list).
function sanitize(data) {
  if (!data || typeof data !== 'object') return null;
  const partnerList = cleanPartnerList(data._partners);
  if (!partnerList) return null;
  const out = { _partners: partnerList };
  for (const issuer of ISSUERS) {
    const src = data[issuer.id];
    if (!src || typeof src !== 'object') return null;
    out[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = src[tenure];
      if (!row || typeof row !== 'object') return null;
      const partners = {};
      for (const p of partnerList) partners[p] = num(row.partners?.[p]);
      const cleanRow = { actual: num(row.actual), partners };
      if (issuer.hasMaxAllowed) cleanRow.maxAllowed = num(row.maxAllowed);
      out[issuer.id][tenure] = cleanRow;
    }
  }
  return out;
}

// Partner names: 1-60 chars, unique, at least one, at most 60 partners.
function cleanPartnerList(list) {
  if (list === undefined) return [...PARTNERS];
  if (!Array.isArray(list) || list.length === 0 || list.length > 60) return null;
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (typeof raw !== 'string') return null;
    const name = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!name || seen.has(name.toLowerCase())) return null;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 10000) / 10000;
}
