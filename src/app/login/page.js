'use client';
import { useState } from 'react';

export default function LoginPage() {
  const [mode, setMode] = useState('signin'); // signin | register | otp
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function post(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Something went wrong.');
    return json;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'register') {
        await post('/api/auth/register', { email, password });
        const r = await post('/api/auth/login', { email, password });
        setInfo(r.message); setMode('otp');
      } else if (mode === 'signin') {
        const r = await post('/api/auth/login', { email, password });
        setInfo(r.message); setMode('otp');
      } else {
        await post('/api/auth/verify', { email, code });
        window.location.href = '/';
        return;
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-logo">B</div>
          <div>
            <div className="login-title">Blostem Commission Tool</div>
            <div className="brand-sub">Rate management for NBFCs &amp; Banks</div>
          </div>
        </div>

        {mode !== 'otp' && (
          <div className="login-sub">
            {mode === 'signin' ? 'Sign in with your @blostem.com account.' : 'Create your account with a @blostem.com email.'}
          </div>
        )}
        {mode === 'otp' && (
          <div className="login-sub">
            Two-factor verification — enter the 6-digit code sent to <b>{email}</b>.
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {info && !error && <div className="alert alert-info">{info}</div>}

        <form onSubmit={handleSubmit}>
          {mode !== 'otp' && (
            <>
              <div className="field">
                <label>Work email</label>
                <input
                  type="email" required placeholder="you@blostem.com"
                  value={email} onChange={(e) => setEmail(e.target.value)} autoFocus
                />
              </div>
              <div className="field">
                <label>Password{mode === 'register' ? ' (min 8 characters)' : ''}</label>
                <input
                  type="password" required minLength={mode === 'register' ? 8 : undefined}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </>
          )}
          {mode === 'otp' && (
            <div className="field">
              <label>Verification code</label>
              <input
                className="otp-input" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                required autoFocus placeholder="••••••"
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Continue' : mode === 'register' ? 'Create account' : 'Verify & sign in'}
          </button>
        </form>

        <div className="login-switch">
          {mode === 'signin' && (
            <>New here? <button className="linklike" onClick={() => { setMode('register'); setError(''); }}>Create an account</button></>
          )}
          {mode === 'register' && (
            <>Already registered? <button className="linklike" onClick={() => { setMode('signin'); setError(''); }}>Sign in</button></>
          )}
          {mode === 'otp' && (
            <button className="linklike" onClick={() => { setMode('signin'); setCode(''); setError(''); setInfo(''); }}>← Back to sign in</button>
          )}
        </div>
      </div>
    </div>
  );
}
