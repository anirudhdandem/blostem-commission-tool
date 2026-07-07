import bcrypt from 'bcryptjs';
import { dbGet, dbRun } from '@/lib/db';
import { isAllowedEmail, allowedDomain } from '@/lib/auth';

export async function POST(req) {
  const { email, password } = (await req.json().catch(() => null)) || {};
  const e = String(email || '').trim().toLowerCase();

  if (!isAllowedEmail(e)) {
    return Response.json(
      { error: `Only @${allowedDomain()} email addresses can register.` },
      { status: 403 }
    );
  }
  if (!password || password.length < 8) {
    return Response.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
  }

  if (await dbGet('SELECT id FROM users WHERE email = ?', [e])) {
    return Response.json({ error: 'An account with this email already exists. Please sign in.' }, { status: 409 });
  }
  await dbRun('INSERT INTO users (email, password_hash) VALUES (?, ?)', [e, bcrypt.hashSync(password, 10)]);
  return Response.json({ ok: true });
}
