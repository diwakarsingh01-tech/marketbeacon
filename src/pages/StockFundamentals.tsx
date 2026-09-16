import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Clock3, ExternalLink, Lock, RefreshCw, Search, ShieldCheck, Sparkles, Target, TrendingUp } from 'lucide-react';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import DataFreshnessBadge from '../components/ui/DataFreshnessBadge';
import UpgradeModal from '../components/modals/UpgradeModal';
import { BASKETS, STRATEGIES } from '../data/stocks';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { useAuth } from '../context/AuthContext';

const API_URL = getApiUrl();
const fmt = (value: unknown, digits = 1) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits }) : 'Not available';
const pct = (value: unknown, digits = 1) => Number.isFinite(Number(value)) ? `${fmt(value, digits)}%` : 'Not available';
const rupee = (value: unknown, digits = 2) => Number.isFinite(Number(value)) ? `₹${fmt(value, digits)}` : 'Not available';
const crores = (value: unknown, rawRupees = false) => Number(value) > 0 ? `₹${fmt(rawRupees ? Number(value) / 10_000_000 : value, 0)} Cr` : 'Not available';

type MetricProps = { label: string; value: string; note: string; tone?: 'neutral' | 'good' | 'warn' };
const Metric = ({ label, value, note, tone = 'neutral' }: MetricProps) => <div className={`rounded-2xl border p-4 ${tone === 'good' ? 'border-emerald-200 bg-emerald-50' : tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-2 text-xl font-black text-slate-950">{value}</p><p className="mt-2 text-xs leading-5 text-slate-500">{note}</p></div>;

const StockFundamentalsPage: React.FC = () => {
  const { symbol: routeSymbol } = useParams<{ symbol: string }>();
  const symbol = (routeSymbol || '').trim().toUpperCase();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [backtest, setBacktest] = useState<any>(null);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [backtestError, setBacktestError] = useState('');
  const [expandedStrategy, setExpandedStrategy] = useState<string | null>(null);
  const { user } = useAuth();
  const hasPro = user?.tier === 'pro' || user?.tier === 'alpha';

  const loadFundamentals = async () => {
    if (!symbol) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const response = await fetch(`${API_URL}/api/stock-fundamentals?symbol=${encodeURIComponent(symbol)}`);
      const result = await safeJsonParse(response);
      if (!response.ok || result?.error) throw new Error(result?.error || 'Detailed research is unavailable for this stock.');
      setData(result);
    } catch (cause) {
      setData(null); setError(cause instanceof Error ? cause.message : 'Detailed research could not be loaded.');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadFundamentals(); }, [symbol]);

  const baskets = useMemo(() => Object.entries(BASKETS).filter(([, stocks]) => stocks.some(stock => stock.replace(/\.(NS|BO)$/i, '').toUpperCase() === symbol)).map(([name]) => name), [symbol]);
  const applicableStrategies = useMemo(() => STRATEGIES.filter(strategy => strategy.baskets.some(basket => baskets.includes(basket))), [baskets]);

  const loadBacktest = async () => {
    if (!hasPro) { setShowUpgrade(true); return; }
    setBacktestLoading(true); setBacktestError('');
    try {
      const response = await fetch(`${API_URL}/api/backtest/history?symbol=${encodeURIComponent(symbol)}`);
      const result = await safeJsonParse(response);
      if (!response.ok || result?.error) throw new Error(result?.error || 'Backtest is unavailable.');
      setBacktest(result);
    } catch (cause) { setBacktestError(cause instanceof Error ? cause.message : 'Backtest could not be loaded.'); }
    finally { setBacktestLoading(false); }
  };

  if (loading) return <div className="min-h-[70vh] bg-slate-50 px-4 py-10" aria-busy="true"><div className="mx-auto max-w-7xl animate-pulse"><div className="h-40 rounded-[2rem] bg-slate-200"/><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="h-32 rounded-2xl bg-slate-200"/>)}</div><div className="mt-5 h-80 rounded-3xl bg-slate-200"/></div></div>;
  if (!data) return <div className="min-h-[70vh] bg-slate-50 px-4 py-16"><div className="mx-auto max-w-xl rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-sm"><AlertTriangle className="mx-auto h-10 w-10 text-amber-600"/><h1 className="mt-5 text-2xl font-black">Detailed report unavailable</h1><p className="mt-3 text-sm leading-6 text-slate-600">{error || `We could not find data for ${symbol}.`}</p><div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/check" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"><Search className="h-4 w-4"/>Search stocks</Link><button onClick={loadFundamentals} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold"><RefreshCw className="h-4 w-4"/>Try again</button></div></div></div>;

  const audit = data.audit || {};
  const score = Number(audit.score || 0);
  const scoreLabel = score >= 80 ? 'Strong' : score >= 70 ? 'Qualified' : score >= 60 ? 'Watch' : 'Caution';
  const lastUpdated = data.dataAge?.lastUpdated || data.lastUpdated;
  const change = Number(data.change || 0);
  const ownership = data.shareholding || {};
  const pe = Number(data.normalizedPe || data.peRatio || 0);
  const medians = data.peMedians || {};
  const auditSegments = [
    ['Profitability', audit.profitabilityQuality], ['Balance-sheet safety', audit.balanceSheetSafety],
    ['Growth quality', audit.growthQuality], ['Valuation & governance', audit.efficiencyGovernance],
  ].filter(([, value]) => value);

  return <div className="min-h-screen bg-slate-50 pb-12 text-slate-950">
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{ label: 'Stock search', href: '/check' }, { label: `${symbol} report`, href: `/analysis/${symbol}` }, { label: 'Detailed data' }]}/>

      <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-8">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(16,185,129,.24),transparent_32%)]"/>
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between"><div><div className="flex flex-wrap items-center gap-2.5">{baskets.map(basket => <span key={basket} className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-400/15 px-3 py-1.5 text-xs font-bold text-sky-100"><span className="text-sky-300">Basket</span><span>{basket.replace(/ Basket$/i, '')}</span></span>)}<span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/40 bg-violet-400/15 px-3 py-1.5 text-xs font-bold text-violet-100"><span className="text-violet-300">Sector</span><span>{data.industry || 'Unavailable'}</span></span></div><div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-2"><h1 className="text-4xl font-black sm:text-6xl">{symbol}</h1><div className="pb-1"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Current price</p><p className="mt-1 text-2xl font-black">{rupee(data.price)} <span className={`ml-2 text-sm ${change >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{change >= 0 ? '+' : ''}{change.toFixed(2)}%</span></p></div></div><p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">Detailed company evidence for understanding financial strength, valuation, ownership and strategy status.</p><DataFreshnessBadge lastUpdated={lastUpdated} dataType="Fundamental data" size="sm" className="mt-4"/></div><div className="flex flex-wrap gap-3"><Link to={`/analysis/${symbol}`} className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm font-bold text-white"><ArrowLeft className="h-4 w-4"/>Summary</Link><Link to={`/charts?symbol=${symbol}&return=/stock/${symbol}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950"><BarChart3 className="h-4 w-4"/>Open chart</Link></div></div>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Audit score" value={`${fmt(score, 0)}/100 · ${scoreLabel}`} note={audit.reason || 'Rules-based fundamental assessment'} tone={score >= 70 ? 'good' : 'warn'}/><Metric label="Market capitalisation" value={crores(data.marketCap, true)} note="Current equity market value"/><Metric label="ROE" value={pct(data.returnOnEquity)} note="Return on shareholder equity" tone={Number(data.returnOnEquity) >= 15 ? 'good' : 'neutral'}/><Metric label="ROCE" value={pct(data.roce)} note="Return on capital employed" tone={Number(data.roce) >= 12 ? 'good' : 'neutral'}/></section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Financial evidence</p><h2 className="mt-2 text-2xl font-black">Quality and valuation</h2><p className="mt-2 text-sm leading-6 text-slate-600">Use these metrics together. A single high or low number does not determine investment quality.</p></div><div className="mt-6 grid gap-3 sm:grid-cols-2"><Metric label="Current P/E" value={pe > 0 ? `${fmt(pe)}x` : 'Not available'} note="Price relative to reported earnings"/><Metric label="Historical P/E" value={medians.pe5Y ? `${fmt(medians.pe5Y)}x · 5Y` : 'Not available'} note={`3Y ${fmt(medians.pe3Y)}x · 10Y ${fmt(medians.pe10Y)}x`}/><Metric label="Net debt / equity" value={fmt(data.netDebtToEquity, 2)} note="Sector context matters for leverage" tone={Number(data.netDebtToEquity) > Number(ownership.deThresholds?.hardReject || 1.5) ? 'warn' : 'neutral'}/><Metric label="Forward P/E" value={Number(data.forwardPe) > 0 ? `${fmt(data.forwardPe)}x` : 'Not available'} note="Estimate-based ratio; may change"/><Metric label="Current sales" value={crores(data.currentSales)} note={`Historical high: ${crores(data.athSales)}`}/><Metric label="Current net profit" value={crores(data.currentNetProfit)} note={`Historical high: ${crores(data.athNetProfit)}`}/><Metric label="52-week high" value={rupee(data.fiftyTwoWeekHigh)} note="Highest recorded price over 52 weeks"/><Metric label="Beta" value={fmt(data.beta, 2)} note="Historical price sensitivity, not a forecast"/></div></article>

        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Reported ownership</p><h2 className="mt-2 text-2xl font-black">Who holds the company?</h2></div><ShieldCheck className="h-7 w-7 text-emerald-600"/></div><div className="mt-6 space-y-5">{[['Promoters', ownership.promoter, 'bg-slate-900'], ['FII', ownership.fii, 'bg-blue-500'], ['DII', ownership.dii, 'bg-emerald-500']].map(([label, value, color]) => <div key={String(label)}><div className="flex justify-between text-sm"><span className="font-bold">{String(label)}</span><span>{pct(value)}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, Number(value || 0)))}%` }}/></div></div>)}</div><div className="mt-6 rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-800">Combined promoter + FII + DII</p><p className="mt-1 text-3xl font-black text-emerald-950">{pct(ownership.smartMoneyTotal, 2)}</p><p className="mt-2 text-xs leading-5 text-emerald-900">Reported ownership is descriptive. It does not prove accumulation or future price direction.</p></div><div className="mt-4 grid grid-cols-3 gap-2 text-center">{[['FII trend', ownership.trends?.fiiTrend], ['DII trend', ownership.trends?.diiTrend], ['Promoter', ownership.trends?.promTrend]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 p-3"><p className="text-[10px] font-bold text-slate-500">{label}</p><p className="mt-1 text-xs font-black">{value || 'N/A'}</p></div>)}</div></article>
      </section>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Audit breakdown</p><h2 className="mt-2 text-2xl font-black">How the score was built</h2></div><div className="mt-6 grid gap-4 md:grid-cols-2">{auditSegments.length ? auditSegments.map(([label, segment]: any) => <article key={label} className="rounded-2xl border border-slate-200 p-5"><div className="flex items-center justify-between"><h3 className="font-black">{label}</h3><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{fmt(segment.score, 2)} / {fmt(segment.max, 0)}</span></div><div className="mt-4 space-y-3">{(segment.checks || []).map((check: any, index: number) => { const passed = check.pass === true || String(check.pass).toUpperCase().includes('PASS') || String(check.pass).toUpperCase() === 'LOW'; return <div key={`${check.label}-${index}`} className="flex items-start justify-between gap-4 border-t border-slate-100 pt-3"><span className="text-sm text-slate-600">{check.label}</span><span className={`text-right text-xs font-bold ${passed ? 'text-emerald-700' : 'text-amber-700'}`}>{check.value || String(check.pass)}</span></div>; })}</div></article>) : <p className="text-sm text-slate-500">Audit breakdown is unavailable for this stock.</p>}</div></section>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Strategy matrix</p><h2 className="mt-2 text-2xl font-black">Current model conditions</h2><p className="mt-2 text-sm leading-6 text-slate-600">Status describes the rules engine. It is not a buy, sell or avoid instruction.</p></div><Target className="h-7 w-7 text-emerald-600"/></div><div className="mt-6 grid gap-3 lg:grid-cols-2">{applicableStrategies.map(strategy => { const result = data.strategies?.[strategy.id] || data.strategies?.[strategy.id === 'RHS_ABCD' ? 'REVERSE_HEAD_SHOULDERS' : strategy.id]; const active = Boolean(result?.isBuyZone || result?.status === 'QUALIFIED'); const rejected = result?.status === 'REJECTED' || result?.isPass === false; const status = active ? 'Condition met' : rejected ? 'Condition not met' : 'Monitoring'; return <div key={strategy.id} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"><span className="flex min-w-0 items-center gap-3">{active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600"/> : <Clock3 className="h-5 w-5 shrink-0 text-slate-400"/>}<span><b className="block text-sm">{strategy.name}</b><small className="text-slate-500">{status}</small></span></span>{hasPro ? <Link to={`/screener?strategy=${strategy.id}&search=${symbol}`} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-700">Open matrix<ChevronRight className="h-4 w-4"/></Link> : <Lock className="h-4 w-4 shrink-0 text-slate-400"/>}</div>; })}</div>{!hasPro && <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-slate-950 p-5 text-white sm:flex-row sm:items-center sm:justify-between"><div><p className="font-black">Detailed strategy levels require Pro access</p><p className="mt-1 text-xs leading-5 text-slate-300">Fundamental evidence remains visible. Pro adds execution levels and the strategy matrix.</p></div><button onClick={() => setShowUpgrade(true)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950"><Sparkles className="h-4 w-4"/>View options</button></div>}</section>

      <section className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Historical model test</p><h2 className="mt-2 text-2xl font-black">Strategy backtest</h2><p className="mt-2 text-xs text-slate-500">Computed history is educational and does not include every real-world cost or guarantee future results.</p></div>{!backtest && <button disabled={backtestLoading} onClick={loadBacktest} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{hasPro ? (backtestLoading ? <RefreshCw className="h-4 w-4 animate-spin"/> : <TrendingUp className="h-4 w-4"/>) : <Lock className="h-4 w-4"/>}{backtestLoading ? 'Computing…' : hasPro ? 'Load backtest' : 'Unlock backtest'}</button>}</div>{backtestError && <p className="m-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{backtestError}</p>}{backtest && <div className="p-4 sm:p-6">{Object.entries(backtest).filter(([id]) => applicableStrategies.some(strategy => strategy.id === id || (strategy.id === 'RHS_ABCD' && id === 'REVERSE_HEAD_SHOULDERS'))).map(([id, result]: [string, any]) => <div key={id} className="mb-3 overflow-hidden rounded-2xl border border-slate-200"><button onClick={() => setExpandedStrategy(expandedStrategy === id ? null : id)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-slate-50"><span><b className="block text-sm">{id.replace(/_/g, ' ')}</b><small className="text-slate-500">{result.totalTrades} historical trades</small></span><span className="flex items-center gap-4 text-xs font-bold"><span>{result.winRate}% win rate</span><span>{result.avgRoi}% avg return</span>{expandedStrategy === id ? <ChevronUp className="h-4 w-4"/> : <ChevronDown className="h-4 w-4"/>}</span></button>{expandedStrategy === id && <div className="overflow-x-auto border-t border-slate-200"><table className="min-w-[680px] w-full text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{['Entry date','Entry','Exit date','Exit','Model level','Outcome','Return','Days'].map(head => <th key={head} className="p-3 text-left">{head}</th>)}</tr></thead><tbody>{(result.trades || []).map((trade: any, index: number) => <tr key={index} className="border-t border-slate-100"><td className="p-3">{trade.entryDate}</td><td className="p-3">{rupee(trade.entryPrice)}</td><td className="p-3">{trade.exitDate}</td><td className="p-3">{rupee(trade.exitPrice)}</td><td className="p-3">{rupee(trade.targetPrice)}</td><td className="p-3">{trade.targetHit ? 'Met' : 'Not met'}</td><td className={`p-3 font-bold ${trade.roi >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{trade.roi}%</td><td className="p-3">{trade.daysHeld}</td></tr>)}</tbody></table></div>}</div>)}</div>}</section>

      <section className="mt-5 flex flex-col gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"/><p className="text-xs leading-5 text-amber-950">MarketBeacon Pro is an educational research platform, not a SEBI-registered investment adviser. Verify financial figures against the latest company and exchange disclosures.</p></div><a href={`https://www.screener.in/company/${symbol}/consolidated/`} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm font-bold">Verify source<ExternalLink className="h-4 w-4"/></a></section>
    </main>
    <UpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} requiredTier="pro" userEmail={user?.email}/>
  </div>;
};

export default StockFundamentalsPage;
