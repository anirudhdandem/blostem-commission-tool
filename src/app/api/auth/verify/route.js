import { dbGet, dbRun } from '@/lib/db';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';

export async function POST(req) {
  const { email, code } = (await req.json().catch(() => null)) || {};
  const e = String(email || '').trim().toLowerCase();
  const otp = await dbGet(
    'SELECT * FROM otps WHERE email = ? AND consumed = 0 ORDER BY id DESC LIMIT 1',
    [e]
  );

  if (!otp || otp.expires_at < Date.now() || otp.attempts >= 5) {
    return Response.json({ error: 'Code expired. Please sign in again.' }, { status: 401 });
  }
  if (otp.code !== String(code || '').trim()) {
    await dbRun('UPDATE otps SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
    return Response.json({ error: 'Incorrect code. Please try again.' }, { status: 401 });
  }

  await dbRun('UPDATE otps SET consumed = 1 WHERE id = ?', [otp.id]);
  const token = await createSessionToken(e);
  const res = Response.json({ ok: true });
  res.headers.set(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}`
  );
  return res;
}
