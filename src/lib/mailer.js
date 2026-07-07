import nodemailer from 'nodemailer';

// Sends the OTP email. If SMTP is not configured (SMTP_HOST empty),
// prints the code to the server console so development login still works.
export async function sendOtpEmail(email, code) {
  if (!process.env.SMTP_HOST) {
    console.log(`\n[DEV] SMTP not configured — OTP for ${email}: ${code}\n`);
    return { dev: true };
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: `${code} is your Blostem Commission Tool code`,
    text: `Your verification code is ${code}. It expires in 10 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:420px">
      <h2 style="color:#1a56db">Blostem Commission Tool</h2>
      <p>Your verification code is:</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:8px">${code}</p>
      <p style="color:#6b7280">It expires in 10 minutes. If you did not request this, ignore this email.</p>
    </div>`,
  });
  return { dev: false };
}
