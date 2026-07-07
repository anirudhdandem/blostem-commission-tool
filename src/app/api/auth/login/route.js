import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { dbGet, dbRun } from '@/lib/db';
import { isAllowedEmail } from '@/lib/auth';
import { sendOtpEmail } from '@/lib/mailer';

export async function POST(req) {
  const { email, password } = (await req.json().catch(() => null)) || {};
  const e = String(email || '').trim().toLowerCase();

  if (!isAllowedEmail(e)) {
    return Response.json({ error: 'Invalid email or password.' }, { status: 401 });
  }
  const user = await dbGet('SELECT * FROM users WHERE email = ?', [e]);
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return Response.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  await dbRun('UPDATE otps SET consumed = 1 WHERE email = ?', [e]);
  await dbRun('INSERT INTO otps (email, code, expires_at) VALUES (?, ?, ?)', [
    e, code, Date.now() + 10 * 60 * 1000,
  ]);

  try {
    const { dev } = await sendOtpEmail(e, code);
    return Response.json({
      otpRequired: true,
      message: dev
        ? 'SMTP is not configured — the code was printed in the server terminal.'
        : `A 6-digit code has been sent to ${e}.`,
    });
  } catch (err) {
    console.error('OTP email failed:', err);
    return Response.json({ error: 'Could not send the verification email. Check SMTP settings.' }, { status: 500 });
  }
}
