import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GoogleLogin, useGoogleOAuth } from '@react-oauth/google';
import { ArrowLeft, ArrowRight, AlertCircle, Eye, EyeOff, ShieldCheck, Search, BookOpen, KeyRound, LoaderCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/brand/BrandLogo';
import SEO from '../components/SEO';
import { loginErrorMessage, safeLoginDestination } from '../lib/login-flow';
import './login.css';

export default function LoginPage() {
  const { user, loading: checkingSession, login, register, googleLogin } = useAuth();
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleSlow, setGoogleSlow] = useState(false);
  const [help, setHelp] = useState(false);
  const busyRef = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const googleContainer = useRef<HTMLDivElement>(null);
  const [googleWidth, setGoogleWidth] = useState(280);
  const requested = location.state?.from;
  const searchParams = new URLSearchParams(location.search);
  const queryReturn = searchParams.get('return');
  const trialCode = (searchParams.get('trial') || '').trim().toUpperCase();
  const requestedTier = (searchParams.get('tier') || '').trim().toLowerCase();
  const destination = safeLoginDestination(
    requested?.pathname
      ? requested.pathname + (requested.search || '') + (requested.hash || '')
      : queryReturn || sessionStorage.getItem('mb_login_return_to') || '/app',
  );

  useEffect(() => {
    sessionStorage.setItem('mb_login_return_to', destination);
    if (trialCode) {
      sessionStorage.setItem('mb_pending_trial', trialCode);
    }
  }, [destination, trialCode]);
  useEffect(() => {
    if (user && !checkingSession) {
      sessionStorage.removeItem('mb_login_return_to');
      navigate(destination, { replace: true });
    }
  }, [user, checkingSession, destination, navigate]);
  useEffect(() => {
    const timer = window.setTimeout(() => setGoogleSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const container = googleContainer.current;
    if (!container) return;
    const observer = new ResizeObserver(() => setGoogleWidth(Math.max(200, Math.min(400, Math.floor(container.clientWidth)))));
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  const authenticate = async (action: () => Promise<void>) => {
    if (busyRef.current || checkingSession) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (failure) { setError(loginErrorMessage(failure)); }
    finally { busyRef.current = false; setBusy(false); }
  };

  return <div className="login-page">
    <SEO title="Sign in — MarketBeacon Pro" description="Sign in to your stock research, portfolio and trade journal with Google or email." url="/login" />
    <aside className="login-story" aria-label="About your workspace">
      <Link to="/" aria-label="MarketBeacon home"><BrandLogo variant="dark" size={36}/></Link>
      <div className="login-story-copy">
        <span className="login-eyebrow">YOUR RESEARCH WORKSPACE</span>
        <h2>A clearer view.<br/><em>A considered next step.</em></h2>
        <p>Bring your stock research, portfolio and trade decisions together.</p>
        <div className="login-workflow">
          <div><Search size={21}/><span><strong>Find and understand</strong><small>Screen stocks and review the evidence.</small></span></div>
          <div><ShieldCheck size={21}/><span><strong>Plan with context</strong><small>Explore strategy conditions and risk levels.</small></span></div>
          <div><BookOpen size={21}/><span><strong>Learn from your decisions</strong><small>Keep your portfolio and journal in one place.</small></span></div>
        </div>
      </div>
      <p className="login-disclaimer">Educational research tools. Not investment advice.<br/><Link to="/disclaimer">Read our disclaimer</Link></p>
    </aside>
    <main className="login-main" id="main-content">
      <header className="login-top"><Link to="/"><ArrowLeft size={16}/> Back to website</Link><Link to="/contact">Need help?</Link></header>
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-mobile-brand"><BrandLogo variant="light" size={32}/><span>MarketBeacon <b>PRO</b></span></div>
        <div className="login-heading"><span className="login-eyebrow">WELCOME TO MARKETBEACON</span><h1 id="login-title">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1><p>{mode === 'register' ? 'Start with a free account. No payment details needed.' : 'Sign in to continue your research.'}</p></div>
        {(trialCode || requestedTier || queryReturn) && (
          <div className="mb-5 rounded-xl border border-emerald-700/25 bg-emerald-50 p-3.5 text-xs leading-5 text-emerald-950" role="status">
            {trialCode ? (
              <p>
                <strong>7-Day Trial ({trialCode}):</strong> Sign in or create a free account to continue{destination !== '/app' ? ` to ${destination}` : ''} and activate code <strong>{trialCode}</strong> at the License Desk (no card required).
              </p>
            ) : (
              <p>
                <strong>Continuing to your research:</strong> After signing in, we will take you straight back to <strong>{destination}</strong>{requestedTier ? ` (${requestedTier.toUpperCase()} preview)` : ''}.
              </p>
            )}
          </div>
        )}
        <div className="login-tabs" aria-label="Account access">
          <button type="button" aria-pressed={mode === 'signin'} disabled={busy} onClick={() => { setMode('signin'); setError(''); }}>Sign in</button>
          <button type="button" aria-pressed={mode === 'register'} disabled={busy} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
        </div>
        {error && <div ref={errorRef} tabIndex={-1} className="login-error" role="alert"><AlertCircle size={19}/><span>{error}</span></div>}
        <div ref={googleContainer} className="login-google" inert={busy || checkingSession}>
          {scriptLoadedSuccessfully ? <GoogleLogin
            width={googleWidth} shape="rectangular" size="large" text="continue_with" auto_select={false} useOneTap={false}
            onSuccess={response => { if (response.credential) void authenticate(() => googleLogin(response.credential!)); else setError('Google did not return a sign-in result. Please try again or use email below.'); }}
            onError={() => setError('Google sign-in did not finish. Try again or use email below.')}
          /> : <p role="status">{googleSlow ? 'Google sign-in is unavailable right now. You can use email below.' : 'Loading Google sign-in…'}</p>}
        </div>
        <div className="login-divider"><span>or continue with email</span></div>
        <form onSubmit={event => {
          event.preventDefault();
          if (mode === 'register' && new TextEncoder().encode(password).length > 72) { setError('Please use a password no longer than 72 UTF-8 bytes.'); return; }
          void authenticate(() => mode === 'register' ? register(email.trim(), password, name.trim()) : login(email.trim(), password));
        }} aria-busy={busy}>
          <fieldset disabled={busy || checkingSession}>
            {mode === 'register' && <label htmlFor="login-name">Your name<input id="login-name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required maxLength={100} placeholder="Full name"/></label>}
            <label htmlFor="login-email">Email address<input id="login-email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com"/></label>
            <label htmlFor="login-password">Password</label>
            <div className="login-password"><input id="login-password" type={visible ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} required minLength={mode === 'register' ? 8 : undefined} aria-describedby={mode === 'register' ? 'password-hint' : undefined} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}/><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div>
            {mode === 'register' && <p id="password-hint" className="login-hint">Use at least 8 characters. A unique password helps protect your account.</p>}
            <button type="submit" className="login-submit">{busy || checkingSession ? <><LoaderCircle size={18} className="animate-spin"/>{checkingSession ? 'Checking your session…' : 'Signing you in…'}</> : <>{mode === 'register' ? 'Create free account' : 'Sign in'}<ArrowRight size={18}/></>}</button>
          </fieldset>
        </form>
        <div className="login-secondary"><Link to="/pin-login" state={{ from: { pathname: destination } }}><KeyRound size={16}/> Use your PIN</Link><button type="button" onClick={() => setHelp(value => !value)} aria-expanded={help}>Trouble signing in?</button></div>
        {help && <div className="login-help"><strong>Let’s get you back in.</strong><p>If you joined with Google, use the same Google account. A Google-only account may not have an email password.</p><p>PIN access works only after you set a PIN in your profile. If Google does not open, allow its sign-in window and try again.</p><Link to="/contact">Contact support <ArrowRight size={14}/></Link></div>}
        <p className="login-legal">By continuing, you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.</p>
      </section>
      <footer className="login-footnote"><ShieldCheck size={15}/><span>Two-step verification is required if enabled on your account.</span></footer>
    </main>
  </div>;
}
