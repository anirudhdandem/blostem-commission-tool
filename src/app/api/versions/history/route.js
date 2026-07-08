import { listVersionsWithData } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { getIssuer } from '@/lib/template';
import { norm } from '@/lib/diff';

// GET /api/versions/history?issuer=<id>&tenure=<tenure>&column=<'Actual'|'Max Allowed'|partner name>
// Traces one cell through every saved version and returns only the versions
// where that cell actually changed (newest first).
export async function GET(req) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { searchParams } = new URL(req.url);
  const issuer = getIssuer(searchParams.get('issuer'));
  const tenure = searchParams.get('tenure');
  const column = searchParams.get('column');

  if (!issuer) return Response.json({ error: 'Unknown issuer.' }, { status: 400 });
  if (!issuer.tenures.includes(tenure)) {
    return Response.json({ error: 'Unknown tenure for this issuer.' }, { status: 400 });
  }
  // Any other column name is treated as a partner — partner lists vary across
  // versions, so we can't validate against a single static list.
  const validColumn =
    column === 'Actual' ||
    (column === 'Max Allowed' && issuer.hasMaxAllowed) ||
    (typeof column === 'string' && column.length > 0 && column.length <= 60);
  if (!validColumn) return Response.json({ error: 'Unknown column.' }, { status: 400 });

  const cellValue = (data) => {
    const row = data?.[issuer.id]?.[tenure];
    if (!row) return null;
    if (column === 'Actual') return norm(row.actual);
    if (column === 'Max Allowed') return norm(row.maxAllowed);
    return norm(row.partners?.[column]);
  };

  const events = [];
  let prev = null;
  let first = true;
  for (const v of await listVersionsWithData()) {
    const value = cellValue(v.data);
    if (first) {
      events.push({
        versionId: v.id, created_at: v.created_at, created_by: v.created_by,
        note: v.note, oldValue: null, newValue: value, initial: true,
      });
      first = false;
    } else if (value !== prev) {
      events.push({
        versionId: v.id, created_at: v.created_at, created_by: v.created_by,
        note: v.note, oldValue: prev, newValue: value, initial: false,
      });
    }
    prev = value;
  }

  return Response.json({
    issuerId: issuer.id, issuerName: issuer.name, tenure, column,
    current: prev,
    events: events.reverse(),
  });
}
