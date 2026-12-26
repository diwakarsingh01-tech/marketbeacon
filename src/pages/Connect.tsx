import React, { useState, useEffect, useCallback } from 'react';
import SEO from '../components/SEO';
import {
  RefreshCw,
  Database,
  Wifi,
  WifiOff,
  Server,
  Terminal,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiUrl } from '../lib/api-utils';
import BrandLogo from '../components/brand/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { formatDateISO } from '../lib/formatters';

const ConnectivityHub: React.FC = () => {
  const { theme } = useTheme();
  const [apiUrl, setApiUrl] = useState(getApiUrl());
  const [newUrl, setNewUrl] = useState('');
  const [status, setStatus] = useState<'testing' | 'online' | 'offline'>('testing');
  const [latency, setLatency] = useState<number | null>(null);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [diagnosticData, setDiagnosticData] = useState<Record<string, string> | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const testConnection = useCallback(async (url: string = apiUrl) => {
    setStatus('testing');
    const start = Date.now();
    try {
      const [marketRes, healthRes] = await Promise.all([
        fetch(`${url}/api/marketplace`, { signal: AbortSignal.timeout(5000) }),
        fetch(`${url}/api/health`, { signal: AbortSignal.timeout(5000) }).catch(() => null),
      ]);
      setHealthOk(Boolean(healthRes?.ok));
      if (marketRes.ok || healthRes?.ok) {
        setLatency(Date.now() - start);
        setStatus('online');
      } else {
        setStatus('offline');
        setLatency(null);
      }
    } catch {
      setStatus('offline');
      setHealthOk(false);
      setLatency(null);
    }
  }, [apiUrl]);

  useEffect(() => {
    void testConnection();
    setDiagnosticData({
      Platform: navigator.platform || 'Web',
      Viewport: `${window.innerWidth}x${window.innerHeight}`,
      CheckedDate: formatDateISO(new Date()),
      Protocol: window.location.protocol.replace(':', ''),
      Hostname: window.location.hostname,
    });
  }, [testConnection]);

  const handleSaveOverride = () => {
    if (!newUrl.trim()) return;
    setIsSaving(true);
    localStorage.setItem('mb_api_override', newUrl.trim());
    setApiUrl(newUrl.trim());
    setTimeout(() => {
      setIsSaving(false);
      void testConnection(newUrl.trim());
      setNewUrl('');
    }, 500);
  };

  const handleReset = () => {
    localStorage.removeItem('mb_api_override');
    window.location.reload();
  };

  const isLocal = apiUrl.includes('localhost') || apiUrl.includes('127.0.0.1');

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-10 sm:py-16 px-4 sm:px-6 flex items-center justify-center">
      <SEO
        title="System Status"
        description="Check MarketBeacon Pro API availability, latency, and connection health."
        url="/connect"
        noindex
      />

      <div className="w-full max-w-4xl bg-[var(--card)] rounded-3xl shadow-xl border border-[var(--border)] overflow-hidden flex flex-col md:flex-row">
        {/* Left Side: Brand & Status */}
        <div className="md:w-5/12 bg-[var(--secondary)] border-b md:border-b-0 md:border-r border-[var(--border)] p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-8">
            <BrandLogo variant={theme === 'dark' ? 'dark' : 'auto'} size={30} />

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--foreground)]">
                System Status
              </h1>
              <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-widest">
                MarketBeacon service health
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    status === 'online'
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : status === 'offline'
                        ? 'bg-[var(--error)] text-white'
                        : 'bg-[var(--secondary)] text-[var(--muted-foreground)]'
                  }`}
                >
                  {status === 'online' ? (
                    <Wifi className="h-6 w-6" />
                  ) : status === 'offline' ? (
                    <WifiOff className="h-6 w-6" />
                  ) : (
                    <RefreshCw className="h-6 w-6 animate-spin" />
                  )}
                </div>
                <div>
                  <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
                    Service status
                  </span>
                  <p className="text-lg font-black text-[var(--foreground)] uppercase tracking-tight">
                    {status === 'online'
                      ? 'Operational'
                      : status === 'offline'
                        ? 'Unavailable'
                        : 'Checking...'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
              Environment
            </span>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[var(--primary)]" />
              <span className="text-xs font-bold text-[var(--foreground)] uppercase tracking-wider">
                {isLocal ? 'Local Development Node' : 'Production Cloud'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Diagnostics */}
        <div className="flex-1 p-8 sm:p-10 flex flex-col space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider flex items-center text-[var(--foreground)]">
                <Terminal className="h-4 w-4 mr-2 text-[var(--primary)]" /> Connection details
              </h2>
              <button
                type="button"
                onClick={() => testConnection()}
                className="min-h-11 px-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-xs font-bold text-[var(--primary)] hover:bg-[var(--card)] transition-colors uppercase tracking-wider"
              >
                Check again
              </button>
            </div>

            <div className="bg-[var(--secondary)] p-5 rounded-2xl border border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
                  Service endpoint
                </span>
                <span className="text-xs font-bold text-[var(--foreground)] select-all break-all">
                  {apiUrl}
                </span>
              </div>
              <div className="flex items-center gap-4">
                {healthOk !== null && (
                  <div className="text-right">
                    <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
                      API Health
                    </span>
                    <span className="text-xs font-bold text-[var(--primary)] inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {healthOk ? 'OK' : 'Degraded'}
                    </span>
                  </div>
                )}
                {latency !== null && (
                  <div className="text-right">
                    <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
                      Latency
                    </span>
                    <span className="text-xs font-bold text-[var(--success)] block">{latency}ms</span>
                  </div>
                )}
              </div>
            </div>

            {isLocal && (
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <label htmlFor="connect-api-override" className="sr-only">
                    Custom backend API URL
                  </label>
                  <input
                    id="connect-api-override"
                    type="text"
                    placeholder="Custom backend URL (e.g. http://localhost:3001)"
                    value={newUrl}
                    onChange={e => setNewUrl(e.target.value)}
                    className="w-full min-h-11 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] placeholder:text-[var(--placeholder)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveOverride}
                  disabled={isSaving || !newUrl.trim()}
                  className="min-h-11 px-6 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Switch Node'}
                </button>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xs font-black uppercase tracking-wider flex items-center text-[var(--foreground)]">
              <Database className="h-4 w-4 mr-2 text-[var(--primary)]" /> Client environment
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {diagnosticData &&
                Object.entries(diagnosticData).map(([key, val]) => (
                  <div
                    key={key}
                    className="bg-[var(--secondary)] p-4 rounded-xl border border-[var(--border)] flex flex-col gap-1"
                  >
                    <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider">
                      {key}
                    </span>
                    <span className="text-xs font-semibold text-[var(--foreground)] truncate">
                      {val}
                    </span>
                  </div>
                ))}
            </div>
          </section>

          <div className="mt-auto pt-6 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            {isLocal ? (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-11 px-3 text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--error)] uppercase tracking-wider transition-colors"
              >
                Reset to defaults
              </button>
            ) : (
              <Link
                to="/contact"
                className="min-h-11 inline-flex items-center text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--primary)] underline"
              >
                Report a connectivity issue
              </Link>
            )}
            <Link
              to="/login"
              className="min-h-11 px-6 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors inline-flex items-center gap-2"
            >
              <span>Return to sign in</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConnectivityHub;
