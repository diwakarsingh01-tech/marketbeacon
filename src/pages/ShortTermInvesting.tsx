import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { TrendingUp, Target, RefreshCw, CheckCircle2, XCircle, ArrowRight, Crown, AlertTriangle, Search, ShieldCheck, Layers3, Clock3 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { safeJsonParse } from '../lib/api-utils';
import { authFetch } from '../lib/authFetch';
import TierGate from '../components/gates/TierGate';
import SEO from '../components/SEO';
import Breadcrumbs from '../components/ui/Breadcrumbs';

interface StrategyConfig {
  id: string;
  name: string;
  baskets: string[];
}

const STRATEGIES_TO_SCAN: StrategyConfig[] = [
  { id: 'SIXTY_SEVEN_FUNDA', name: 'Institutional Reset (67%)', baskets: ['Elite Basket', 'Quality Basket', 'Growth Basket', 'Fallen Value Basket'] },
  { id: 'TWENTY_RALLY_RETEST', name: 'Velocity Retest (20%)', baskets: ['Elite Basket', 'Quality Basket', 'Growth Basket'] },
  { id: 'SR_STRATEGY', name: 'Support & Resistance (S&R)', baskets: ['Elite Basket', 'Quality Basket', 'Growth Basket'] },
  { id: 'SMA_BCD', name: 'SMA + BCD', baskets: ['Elite Basket', 'Quality Basket'] },
  { id: 'CUP_HANDLE_ABCD', name: 'Cup with Handle + ABCD', baskets: ['Elite Basket', 'Quality Basket'] },
  { id: 'REVERSE_HEAD_SHOULDERS', name: 'Reverse Head & Shoulders (RHS)', baskets: ['Elite Basket', 'Quality Basket'] },
  { id: '52W_HIGH_LOW', name: '52 week High Low', baskets: ['Elite Basket'] },
  { id: 'BOLLINGER', name: 'Bollinger Band', baskets: ['Elite Basket'] },
  { id: 'ENVELOPE_SHORT', name: 'Envelope Short', baskets: ['Elite Basket'] },
  { id: 'ENVELOPE_LONG', name: 'Envelope Long', baskets: ['Elite Basket'] }
];

interface ShortTermSetup {
  symbol: string;
  basketSource?: string;
  strategyId?: string;
  strategyName?: string;
  isBuyZone: boolean;
  isPass?: boolean;
  isObservation?: boolean;
  isStale?: boolean;
  signalAgeBars?: number;
  triggerDate?: string;
  reason?: string;
  entryPrice?: number;
  target?: number;
  currentPrice?: number;
  score?: number;
  tranche?: string | null;
  targets?: Array<{ level: string; price: number; gainPct: number }>;
  abcd?: any;
  sector?: string;
}

const ShortTermInvesting: React.FC = () => {
  const navigate = useNavigate();

  const fallbackContent = (
    <div className="flex-1 flex flex-col py-4 md:py-6 px-4 md:px-8 lg:px-10 space-y-5 md:space-y-6 bg-[var(--bg-primary)] overflow-y-auto no-scrollbar">
      <SEO title="Short Term Investing — MarketBeacon" description="Short-term ABCD setups: buy ladder B → C → D, targets D → C → B → A (~10% gain per leg)." />
      <Breadcrumbs items={[{ label: 'Short Term Investing', href: '#' }]} />

      <div className="bg-[var(--bg-secondary)]/40 border border-[var(--border-primary)] rounded-3xl p-8 md:p-12 text-center">
        <div className="w-20 h-20 mx-auto mb-6 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl flex items-center justify-center">
          <TrendingUp className="h-10 w-10 text-cyan-400" />
        </div>
        <h2 className="text-xl md:text-2xl font-extrabold text-[var(--text-primary)] mb-3">Pro Feature: Short Term Investing</h2>
        <p className="text-[var(--text-muted)] mb-8 max-w-md mx-auto">
          Unlock ABCD short-term setups — buy ladder B → C → D (10% gap per level), targets D → C → B → A (~10% gain per leg).
          Universe: Growth + Elite + Quality baskets with real-time Tranche & Target Ladder.
        </p>
        <div className="space-y-3">
          <button
            onClick={() => navigate('/license-desk')}
            className="w-full sm:w-auto mx-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-2xl text-xs font-bold uppercase tracking-wider transition-all shadow-lg"
          >
            <Crown className="h-4 w-4" />
            Upgrade to Pro
          </button>
          <Link to="/pricing" className="block text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors">
            Compare Plans
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <TierGate requiredTier="pro" fallback={fallbackContent}>
      <ShortTermInvestingContent />
    </TierGate>
  );
};

const ShortTermInvestingContent: React.FC = () => {
  const [setups, setSetups] = useState<ShortTermSetup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [query, setQuery] = useState('');
  const [trancheFilter, setTrancheFilter] = useState<'ALL' | 'B' | 'C' | 'D'>('ALL');

  const loadSetups = useCallback(async (showSpinner = true) => {
    if (showSpinner) setRefreshing(true);
    setError('');
    try {
      const scanRequests: Array<{ strat: StrategyConfig; basket: string }> = [];
      for (const strat of STRATEGIES_TO_SCAN) {
        for (const basket of strat.baskets) {
          scanRequests.push({ strat, basket });
        }
      }

      const responses = await Promise.all(
        scanRequests.map(({ strat, basket }) =>
          authFetch(`/api/backtest/audit?strategy=${strat.id}&basket=${encodeURIComponent(basket)}`)
            .then(async (res) => {
              const data = await safeJsonParse(res);
              return { strat, basket, ok: res.ok, data };
            })
        )
      );

      const merged = new Map<string, ShortTermSetup>();
      for (const { strat, basket, ok, data } of responses) {
        if (!ok || !data?.allStocks) continue;
        for (const stock of data.allStocks) {
          if (!stock?.symbol) continue;
          const key = `${stock.symbol}_${strat.id}`;
          if (!merged.has(key)) {
            merged.set(key, {
              ...stock,
              strategyId: strat.id,
              strategyName: strat.name,
              basketSource: basket
            });
          }
        }
      }
      setSetups(Array.from(merged.values()));
      setLastUpdated(new Date());
    } catch (e: any) {
      setError(e?.message || 'Failed to load short-term setups');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSetups(false);
  }, [loadSetups]);

  // Active qualified setups = in buying zone AND good fundamentals AND tranche is B, C, or D (Level A excluded)
  const activeSetups = useMemo(
    () => setups.filter((s) => s.isBuyZone && s.isPass !== false && (s.score || 0) >= 60 && (s.tranche === 'B' || s.tranche === 'C' || s.tranche === 'D')).sort((a, b) => (b.score || 0) - (a.score || 0)),
    [setups]
  );
  const avgScore = useMemo(() => {
    if (!activeSetups.length) return 0;
    return Math.round(activeSetups.reduce((sum, s) => sum + (s.score || 0), 0) / activeSetups.length);
  }, [activeSetups]);
  const visibleSetups = useMemo(() => activeSetups.filter((setup) => {
    const matchesTranche = trancheFilter === 'ALL' || setup.tranche === trancheFilter;
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || [setup.symbol, setup.strategyName, setup.sector, setup.basketSource].some(value => value?.toLowerCase().includes(needle));
    return matchesTranche && matchesQuery;
  }), [activeSetups, query, trancheFilter]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[var(--bg-primary)] py-32">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-white/5 border-t-blue-500 rounded-full animate-spin" />
          <span className="text-xs text-[var(--text-tertiary)] font-medium">Scanning Growth + Elite + Quality baskets…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col py-4 md:py-6 px-4 md:px-8 lg:px-10 space-y-5 md:space-y-6 bg-[var(--bg-primary)] overflow-y-auto no-scrollbar">
      <SEO title="Short Term Investing — MarketBeacon" description="Short-term BCD setups: buy ladder B → C → D, targets D → C → B → A (~10% gain per leg)." />

      <Breadcrumbs items={[{ label: 'Short Term Investing', href: '#' }]} />

      {/* Decision-focused introduction */}
      <section className="short-command relative overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 p-6 text-white md:p-9">
        <div className="short-command-grid absolute inset-0 pointer-events-none" />
        <div className="relative grid gap-7 lg:grid-cols-[1.2fr_.8fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.18em] text-cyan-300"><TrendingUp className="h-3.5 w-3.5"/>Short-term research workspace</span>
            <h1 className="mt-5 max-w-3xl text-3xl font-black tracking-tight md:text-5xl">Find disciplined pullback entries. Know the next level before you act.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 md:text-base">This page shows stocks that currently pass the quality rule and sit in a B, C or D pullback zone. Review the entry reference, current price, score and target ladder before recording a decision.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs text-slate-400"><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">B · first pullback</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">C · deeper pullback</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">D · deepest model level</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4"><CheckCircle2 className="h-4 w-4 text-emerald-300"/><p className="mt-4 text-3xl font-black">{activeSetups.length}</p><p className="mt-1 text-xs text-slate-400">Qualified setups now</p></div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4"><ShieldCheck className="h-4 w-4 text-cyan-300"/><p className="mt-4 text-3xl font-black">{avgScore || '—'}</p><p className="mt-1 text-xs text-slate-400">Average audit score</p></div>
            <div className="col-span-2 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/85 p-4"><div><p className="text-xs font-bold text-slate-300">Latest scan</p><p className="mt-1 text-xs text-slate-500">{lastUpdated ? lastUpdated.toLocaleString('en-IN') : 'Awaiting data'}</p></div><button onClick={() => loadSetups()} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs font-bold text-cyan-300 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}/>Refresh</button></div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3" aria-label="How to use this page">
        {[{icon:Search,title:'1. Find a setup',text:'Use symbol, sector or strategy search to narrow the list.'},{icon:Layers3,title:'2. Read the ladder',text:'Entry is the model reference; CMP shows where price is now.'},{icon:Clock3,title:'3. Verify before acting',text:'Open the chart and confirm freshness, structure and your risk.'}].map(item => <div key={item.title} className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-4"><item.icon className="h-4 w-4 text-cyan-400"/><h2 className="mt-3 text-sm font-black text-[var(--text-primary)]">{item.title}</h2><p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{item.text}</p></div>)}
      </section>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-400 text-xs font-medium">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-400">Current opportunities</p><h2 className="mt-1 text-xl font-black text-[var(--text-primary)]">Qualified B–D setups</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Showing {visibleSetups.length} of {activeSetups.length} setups with audit score 60 or above.</p></div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-[240px]"><span className="sr-only">Search setups</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search symbol, sector, strategy" className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] py-2.5 pl-9 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-cyan-500"/></label>
            <div className="flex rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] p-1" aria-label="Filter by tranche">{(['ALL','B','C','D'] as const).map(value => <button key={value} onClick={() => setTrancheFilter(value)} className={`min-w-10 rounded-lg px-2.5 py-1.5 text-xs font-black transition ${trancheFilter === value ? 'bg-cyan-500 text-slate-950' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>{value}</button>)}</div>
          </div>
        </div>
      </section>

      {/* Setups — mobile cards + desktop table */}
      {activeSetups.length === 0 ? (
        <div className="p-10 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-primary)] rounded-3xl">
          <p className="font-bold text-[var(--text-secondary)]">No stock currently meets every short-term rule.</p><p className="mt-1">This is a valid scan result. Return after the next market update.</p>
        </div>
      ) : visibleSetups.length === 0 ? (
        <div className="p-10 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-primary)] rounded-3xl"><p className="font-bold text-[var(--text-secondary)]">No setup matches these filters.</p><button onClick={() => { setQuery(''); setTrancheFilter('ALL'); }} className="mt-3 font-bold text-cyan-400">Clear filters</button></div>
      ) : (
        <>
          {/* ── MOBILE: Card layout (default) ── */}
          <div className="md:hidden space-y-3">
            {visibleSetups.map((s) => {
              const entry = Number(s.entryPrice) || 0;
              const current = Number(s.currentPrice) || 0;
              const gap = entry > 0 ? (((current - entry) / entry) * 100).toFixed(1) : '—';
              const targetPrice = Number(s.target) || Number((s as any).targetPrice) || (entry > 0 ? Math.round(entry * 1.15) : 0);
              const targetRoi = entry > 0 && targetPrice > 0 ? (((targetPrice - entry) / entry) * 100).toFixed(1) : '—';

              const computedTargets = s.targets && s.targets.length > 0 ? s.targets : (
                entry > 0 ? [
                  { level: s.tranche === 'D' ? 'Level C' : s.tranche === 'C' ? 'Level B' : 'Level A', price: Math.round(entry * 1.10), gainPct: 10 },
                  { level: s.tranche === 'D' ? 'Level B' : 'Level A', price: Math.round(entry * 1.21), gainPct: 21 },
                  { level: 'Main Target A', price: Math.round(targetPrice), gainPct: Number(targetRoi) > 0 ? Number(targetRoi) : 33 }
                ] : []
              );
              return (
                <div key={s.symbol} className="bg-[var(--bg-secondary)]/60 border border-[var(--border-primary)] rounded-2xl p-4 space-y-3">
                  {/* Row 1: Symbol + Strategy + Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-extrabold text-sm text-[var(--text-primary)] truncate block">{s.symbol}</span>
                      <span className="text-[10px] text-blue-400 font-bold truncate block mt-0.5">{s.strategyName || 'Short Term (ABCD)'}</span>
                      {s.sector && <span className="text-[9px] text-[var(--text-muted)] block">{s.sector}</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`inline-flex px-2 py-0.5 rounded-full font-extrabold text-[10px] uppercase tracking-wider ${
                        s.tranche === 'D'
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          : s.tranche === 'C'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : s.tranche === 'B'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                      }`}>
                        {s.tranche || '—'}
                      </span>
                      {s.isBuyZone ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold text-[10px]"><CheckCircle2 className="h-3 w-3" /> BUY</span>
                      ) : s.isStale ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-bold text-[10px]"><AlertTriangle className="h-3 w-3" /> STALE</span>
                      ) : s.isPass ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-bold text-[10px]"><Target className="h-3 w-3" /> QUAL</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)] font-bold text-[10px]"><XCircle className="h-3 w-3" /> OBS</span>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Entry / CMP / Target / Gap */}
                  <div className="grid grid-cols-4 gap-2">
                    <div className="bg-[var(--bg-primary)]/40 rounded-xl px-2 py-2 text-center">
                      <div className="text-[9px] text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Entry</div>
                      <div className="font-mono font-bold text-cyan-400 text-xs">₹{entry.toLocaleString('en-IN')}</div>
                    </div>
                    <div className="bg-[var(--bg-primary)]/40 rounded-xl px-2 py-2 text-center">
                      <div className="text-[9px] text-[var(--text-muted)] uppercase tracking-wider mb-0.5">CMP</div>
                      <div className="font-mono font-bold text-[var(--text-primary)] text-xs">₹{current.toLocaleString('en-IN')}</div>
                    </div>
                    <div className="bg-[var(--bg-primary)]/40 rounded-xl px-2 py-2 text-center">
                      <div className="text-[9px] text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Target A</div>
                      <div className="font-mono font-bold text-emerald-400 text-xs">₹{targetPrice > 0 ? targetPrice.toLocaleString('en-IN') : '—'}</div>
                    </div>
                    <div className="bg-[var(--bg-primary)]/40 rounded-xl px-2 py-2 text-center">
                      <div className="text-[9px] text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Gap</div>
                      <div className={`font-mono font-bold text-xs ${Number(gap) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{gap}%</div>
                    </div>
                  </div>

                  {/* Row 3: Score + Basket + Chart link */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-blue-400 text-xs">Score {s.score ?? '—'}</span>
                      <span className="text-[10px] text-[var(--text-muted)] truncate">{s.basketSource || ''}</span>
                    </div>
                    <Link
                      to={`/charts?symbol=${encodeURIComponent(s.symbol)}&return=/short-term`}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-400 hover:text-blue-300 shrink-0"
                    >
                      Chart <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* Trigger info */}
                  {s.triggerDate && (
                    <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1"><Target className="h-3 w-3 text-cyan-400" />
                        Triggered <span className="font-bold text-[var(--text-secondary)]">{s.triggerDate}</span>
                        {s.signalAgeBars != null && s.signalAgeBars > 0 && (
                          <span>({s.signalAgeBars} bars ago)</span>
                        )}
                      </span>
                    </div>
                  )}

                  {/* Row 4: Targets ladder (compact) */}
                  {computedTargets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {computedTargets.map((t, i) => (
                        <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                          {t.level}: ₹{Number(t.price || 0).toLocaleString('en-IN')} <span className="text-emerald-500/70 font-mono">+{t.gainPct}%</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── DESKTOP: Table layout ── */}
          <div className="hidden md:block bg-[var(--bg-secondary)]/40 border border-[var(--border-primary)] rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-primary)]/40 text-[var(--text-muted)] uppercase tracking-wider">
                    <th className="px-5 py-3.5 font-extrabold">Symbol</th>
                    <th className="px-3 py-3.5 font-extrabold">Strategy Model</th>
                    <th className="px-3 py-3.5 font-extrabold">Basket</th>
                    <th className="px-3 py-3.5 font-extrabold">Tranche</th>
                    <th className="px-3 py-3.5 font-extrabold">Entry (B/C/D)</th>
                    <th className="px-3 py-3.5 font-extrabold">CMP</th>
                    <th className="px-3 py-3.5 font-extrabold">Gap%</th>
                    <th className="px-3 py-3.5 font-extrabold">Target Price</th>
                    <th className="px-3 py-3.5 font-extrabold">Target ROI%</th>
                    <th className="px-3 py-3.5 font-extrabold">Targets Ladder (D→C→B→A)</th>
                    <th className="px-3 py-3.5 font-extrabold">Score</th>
                    <th className="px-3 py-3.5 font-extrabold">Status</th>
                    <th className="px-3 py-3.5" />
                  </tr>
                </thead>
                <tbody>
                  {visibleSetups.map((s, idx) => {
                    const entry = Number(s.entryPrice) || 0;
                    const current = Number(s.currentPrice) || 0;
                    const gap = entry > 0 ? (((current - entry) / entry) * 100).toFixed(1) : '—';
                    const targetPrice = Number(s.target) || Number((s as any).targetPrice) || (entry > 0 ? Math.round(entry * 1.15) : 0);
                    const targetRoi = entry > 0 && targetPrice > 0 ? (((targetPrice - entry) / entry) * 100).toFixed(1) : '—';

                    const computedTargets = s.targets && s.targets.length > 0 ? s.targets : (
                      entry > 0 ? [
                        { level: s.tranche === 'D' ? 'Level C' : s.tranche === 'C' ? 'Level B' : 'Level A', price: Math.round(entry * 1.10), gainPct: 10 },
                        { level: s.tranche === 'D' ? 'Level B' : 'Level A', price: Math.round(entry * 1.21), gainPct: 21 },
                        { level: 'Main Target A', price: Math.round(targetPrice), gainPct: Number(targetRoi) > 0 ? Number(targetRoi) : 33 }
                      ] : []
                    );

                    return (
                      <tr key={`${s.symbol}_${s.strategyId}_${idx}`} className="border-b border-[var(--border-primary)]/40 hover:bg-[var(--bg-primary)]/30 transition-all">
                        <td className="px-5 py-3.5">
                          <span className="font-extrabold text-[var(--text-primary)]">{s.symbol}</span>
                          {s.sector && <span className="block text-[10px] text-[var(--text-muted)]">{s.sector}</span>}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500/10 border border-blue-500/20 text-blue-400 truncate block max-w-[170px]">
                            {s.strategyName || 'Short Term (ABCD)'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-[var(--text-secondary)] font-semibold">{s.basketSource || '—'}</td>
                        <td className="px-3 py-3.5">
                          <span className={`inline-flex px-2 py-0.5 rounded-full font-extrabold text-[10px] uppercase tracking-wider ${
                            s.tranche === 'D'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : s.tranche === 'C'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : s.tranche === 'B'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                          }`}>
                            {s.tranche || '—'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-mono font-bold text-cyan-400">₹ {entry.toLocaleString('en-IN')}</td>
                        <td className="px-3 py-3.5 font-mono font-bold text-[var(--text-primary)]">₹ {current.toLocaleString('en-IN')}</td>
                        <td className={`px-3 py-3.5 font-mono font-bold ${Number(gap) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{gap}%</td>
                        <td className="px-3 py-3.5 font-mono font-bold text-emerald-400">
                          {targetPrice > 0 ? `₹ ${targetPrice.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="px-3 py-3.5 font-mono font-bold text-emerald-400 font-bold">
                          {targetRoi !== '—' ? `+${targetRoi}%` : '—'}
                        </td>
                        <td className="px-3 py-3.5">
                          {computedTargets.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {computedTargets.map((t, i) => (
                                <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                                  {t.level}: ₹{Number(t.price || 0).toLocaleString('en-IN')} <span className="text-emerald-500/70 font-mono">+{t.gainPct}%</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 font-mono font-bold text-blue-400">{s.score ?? '—'}</td>
                        <td className="px-3 py-3.5">
                          {s.isBuyZone ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold"><CheckCircle2 className="h-3.5 w-3.5" /> BUY ZONE</span>
                          ) : s.isStale ? (
                            <span className="inline-flex items-center gap-1 text-amber-400 font-bold"><AlertTriangle className="h-3.5 w-3.5" /> STALE</span>
                          ) : s.isPass ? (
                            <span className="inline-flex items-center gap-1 text-amber-400 font-bold"><Target className="h-3.5 w-3.5" /> QUALIFIED</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[var(--text-muted)] font-bold"><XCircle className="h-3.5 w-3.5" /> {s.reason || 'OBSERVATION'}</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <Link
                            to={`/charts?symbol=${encodeURIComponent(s.symbol)}&return=/short-term`}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-400 hover:text-blue-300 transition-all"
                          >
                            Chart <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ShortTermInvesting;
