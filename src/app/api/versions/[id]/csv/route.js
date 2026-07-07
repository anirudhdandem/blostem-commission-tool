import { getVersion, latestVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { buildRatesCsv } from '@/lib/csv';

export async function GET(req, { params }) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { id } = await params;
  const version = id === 'latest' ? await latestVersion() : await getVersion(Number(id));
  if (!version) return Response.json({ error: 'Version not found.' }, { status: 404 });

  const date = version.created_at.slice(0, 10);
  return new Response(buildRatesCsv(version.data), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="Commission Rates v${version.id} (${date}).csv"`,
    },
  });
}
