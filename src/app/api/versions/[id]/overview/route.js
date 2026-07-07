import { getVersion, latestVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';
import { buildOverviewCsv } from '@/lib/csv';
import { getIssuer } from '@/lib/template';

// GET /api/versions/:id/overview?issuer=<optional issuer id>
export async function GET(req, { params }) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { id } = await params;
  const version = id === 'latest' ? await latestVersion() : await getVersion(Number(id));
  if (!version) return Response.json({ error: 'Version not found.' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const issuerId = searchParams.get('issuer');
  if (issuerId && !getIssuer(issuerId)) {
    return Response.json({ error: 'Unknown issuer.' }, { status: 400 });
  }

  const date = version.created_at.slice(0, 10);
  const scope = issuerId ? getIssuer(issuerId).name : 'All Issuers';
  return new Response(buildOverviewCsv(version.data, issuerId), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="Commission Overview - ${scope} v${version.id} (${date}).csv"`,
    },
  });
}
