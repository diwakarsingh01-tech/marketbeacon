import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { loginErrorMessage, safeLoginDestination } from '../lib/login-flow';
import './login.css';

export default function PinLogin() {
  const { acceptSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const next = safeLoginDestination(location.state?.from?.pathname || sessionStorage.getItem('mb_login_return_to') || '/app');
  return <main className="min-h-[70dvh] bg-white px-6 py-10 text-slate-900">
    <div className="login-card">
      <Link className="inline-flex items-center gap-2 text-sm text-slate-600 mb-8" to="/login"><ArrowLeft size={16}/> Back to sign-in</Link>
      <div className="login-heading"><KeyRound className="text-emerald-700 mb-4" size={28}/><h1>Sign in with your PIN</h1><p>Use the four-digit PIN you previously set in your profile.</p></div>
      {error && <p role="alert" className="login-error">{error}</p>}
      <form onSubmit={async event => {
        event.preventDefault();
        if (submitting.current) return;
        submitting.current = true; setBusy(true); setError('');
        sessionStorage.setItem('mb_login_return_to', next);
        try {
          const response = await fetch(getApiUrl() + '/api/auth/verify-pin', {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), pin }), signal: AbortSignal.timeout(15000),
          });
          const data = await safeJsonParse(response);
          if (!response.ok || data.error) throw new Error(data.error || 'PIN sign-in failed. Please try again.');
          if (acceptSession(data)) { sessionStorage.removeItem('mb_login_return_to'); navigate(next, { replace: true }); }
        } catch (failure) { setError(loginErrorMessage(failure)); setPin(''); }
        finally { submitting.current = false; setBusy(false); }
      }}><fieldset disabled={busy}>
        <label htmlFor="pin-email">Email address<input id="pin-email" type="email" autoComplete="username" required maxLength={254} autoCapitalize="none" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        <label htmlFor="login-pin">Four-digit PIN<input id="login-pin" type="password" inputMode="numeric" autoComplete="off" required pattern="[0-9]{4}" maxLength={4} value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Enter your PIN"/></label>
        <button type="submit" className="login-submit">{busy ? 'Verifying PIN…' : 'Verify and continue'}</button>
      </fieldset></form>
      <p className="login-hint mt-5">Forgot your PIN? Sign in with Google or your password, then reset your PIN in Profile & security.</p>
    </div>
  </main>;
}
