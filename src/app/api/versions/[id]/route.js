import { getVersion, latestVersion } from '@/lib/db';
import { getSession, unauthorized } from '@/lib/auth';

export async function GET(req, { params }) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { id } = await params;
  const version = id === 'latest' ? await latestVersion() : await getVersion(Number(id));
  if (!version) return Response.json({ error: 'Version not found.' }, { status: 404 });
  return Response.json({ version });
}
