import { getVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { diffVersions } from '@/lib/diff';

// GET /api/versions/diff?a=<olderId>&b=<newerId>
export async function GET(req) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { searchParams } = new URL(req.url);
  const a = await getVersion(Number(searchParams.get('a')));
  const b = await getVersion(Number(searchParams.get('b')));
  if (!a || !b) return Response.json({ error: 'Version not found.' }, { status: 404 });

  // Always diff older -> newer regardless of click order.
  const [older, newer] = a.id <= b.id ? [a, b] : [b, a];
  return Response.json({
    older: { id: older.id, created_at: older.created_at, created_by: older.created_by },
    newer: { id: newer.id, created_at: newer.created_at, created_by: newer.created_by },
    changes: diffVersions(older.data, newer.data),
  });
}
