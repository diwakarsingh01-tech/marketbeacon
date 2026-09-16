import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { loginErrorMessage, safeLoginDestination } from '../lib/login-flow';
import './login.css';

export default function TwoFactorLogin() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const { acceptSession } = useAuth();
  const navigate = useNavigate();
  return <main className="min-h-dvh flex items-center justify-center bg-slate-50 p-6 text-slate-900">
    <form className="login-card space-y-5 rounded-2xl border border-slate-200 bg-white !p-8" onSubmit={async e => {
      e.preventDefault();
      if (submitting.current) return;
      submitting.current = true; setBusy(true); setError('');
      try {
        const challengeToken = sessionStorage.getItem('mb_mfa_challenge');
        if (!challengeToken) throw new Error('Your sign-in has expired. Please start again.');
        const response = await fetch(`${getApiUrl()}/api/auth/2fa`, {
          method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeToken, token: code }), signal: AbortSignal.timeout(12000),
        });
        const data = await safeJsonParse(response);
        if (!response.ok) throw new Error(data.error || 'Verification failed.');
        if (acceptSession(data)) {
          sessionStorage.removeItem('mb_mfa_challenge');
          const next = sessionStorage.getItem('mb_login_return_to') || '/app';
          sessionStorage.removeItem('mb_login_return_to');
          navigate(safeLoginDestination(next), { replace: true });
        }
      } catch (e) { setError(loginErrorMessage(e)); }
      finally { submitting.current = false; setBusy(false); }
    }}>
      <h1 className="text-2xl font-bold">Verify your sign-in</h1>
      <p className="text-sm text-slate-600">Enter the six-digit code from your authenticator app.</p>
      <label className="block" htmlFor="authenticator-code">Authenticator code</label>
      <input id="authenticator-code" disabled={busy} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xl tracking-widest" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required autoFocus />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="login-submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and continue'}</button>
      <Link className="block text-center text-sm text-slate-600 underline" to="/login">Back to sign-in</Link>
    </form>
  </main>;
}
