import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, CheckCircle2, ChevronRight, Clock3, ExternalLink, Lock, RefreshCw, Search, Share2, ShieldCheck, Sparkles, Target, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import SEO from '../components/SEO';
import { OrganizationSchema, BreadcrumbSchema } from '../components/StructuredData';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import DataFreshnessBadge from '../components/ui/DataFreshnessBadge';
import UpgradeModal from '../components/modals/UpgradeModal';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { useAuth } from '../context/AuthContext';

const API_URL = getApiUrl();
const money = (value: unknown, digits = 2) => Number.isFinite(Number(value)) ? `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits })}` : 'Not available';
const number = (value: unknown, digits = 1) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits }) : 'Not available';
const percent = (value: unknown, digits = 1) => Number.isFinite(Number(value)) ? `${number(value, digits)}%` : 'Not available';
const crore = (value: unknown) => Number(value) > 0 ? `₹${(Number(value) / 10_000_000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr` : 'Not available';
const reportedCrore = (value: unknown) => Number(value) > 0 ? `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr` : 'Not available';

const scoreMeaning = (score: number) => score >= 80
  ? ['Strong', 'Most fundamental checks in this model are currently satisfied.', 'emerald']
  : score >= 70
    ? ['Qualified', 'The stock passes the model, with some areas that still need review.', 'blue']
    : score >= 60
      ? ['Watch', 'The evidence is mixed. Review the weaker metrics before acting.', 'amber']
      : ['Caution', 'Several model checks are currently below the required range.', 'rose'];

const PublicAnalysisPage: React.FC = () => {
  const { symbol: routeSymbol } = useParams<{ symbol: string }>();
  const symbol = (routeSymbol || '').trim().toUpperCase();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showUpgrade, setShowUpgrade] = useState(false);
  const { user } = useAuth();
  const hasStrategyAccess = user?.tier === 'pro' || user?.tier === 'alpha';

  const fetchData = async () => {
    if (!symbol) { setLoading(false); return; }
    setLoading(true); setLoadError('');
    try {
      const response = await fetch(`${API_URL}/api/public/analysis/${encodeURIComponent(symbol)}`);
      const result = await safeJsonParse(response);
      if (!response.ok || result?.error) throw new Error(result?.error || 'No research data is available for this stock.');
      setData(result);
    } catch (error) {
      setData(null);
      setLoadError(error instanceof Error && error.message !== 'Asset not found' ? error.message : `We could not find research data for ${symbol}.`);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [symbol]);

  const share = async () => {
    const shareData = { title: `${symbol} stock research | MarketBeacon Pro`, text: `Review the rules-based research report for ${symbol}.`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else { await navigator.clipboard.writeText(window.location.href); toast.success('Report link copied'); }
    } catch (error) { if ((error as Error).name !== 'AbortError') toast.error('Could not share this report'); }
  };

  if (loading) return <div className="min-h-[70vh] bg-slate-50 px-4 py-12" aria-busy="true"><div className="mx-auto max-w-7xl animate-pulse"><div className="h-5 w-44 rounded bg-slate-200"/><div className="mt-10 h-44 rounded-[2rem] bg-slate-200"/><div className="mt-6 grid gap-5 md:grid-cols-3"><div className="h-52 rounded-3xl bg-slate-200"/><div className="h-52 rounded-3xl bg-slate-200"/><div className="h-52 rounded-3xl bg-slate-200"/></div><p className="mt-6 text-center text-sm font-semibold text-slate-500">Loading {symbol} research…</p></div></div>;

  if (!data) return <div className="min-h-[70vh] bg-slate-50 px-4 py-16"><div className="mx-auto max-w-xl rounded-[2rem] border border-slate-200 bg-white p-7 text-center shadow-sm sm:p-10"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100"><AlertTriangle className="h-7 w-7 text-amber-700"/></span><h1 className="mt-5 text-2xl font-black">Stock report unavailable</h1><p className="mt-3 text-sm leading-6 text-slate-600">{loadError || 'Choose a stock to open its research report.'}</p><div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/check" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"><Search className="h-4 w-4"/>Search another stock</Link>{symbol && <button onClick={fetchData} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700"><RefreshCw className="h-4 w-4"/>Try again</button>}</div></div></div>;

  const score = Number(data.score || 0);
  const [scoreLabel, scoreText, tone] = scoreMeaning(score);
  const scoreClasses: Record<string, string> = { emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200', blue: 'bg-blue-50 text-blue-800 border-blue-200', amber: 'bg-amber-50 text-amber-800 border-amber-200', rose: 'bg-rose-50 text-rose-800 border-rose-200' };
  const fundamentals = [
    ['P/E ratio', number(data.fundamentals?.peRatio), 'Price relative to reported earnings'],
    ['ROE', percent(data.fundamentals?.returnOnEquity), 'Return generated on shareholder equity'],
    ['ROCE', percent(data.fundamentals?.roce), 'Return generated on capital employed'],
    ['Net debt / equity', number(data.fundamentals?.debtToEquity, 2), 'Balance-sheet leverage'],
    ['Market capitalisation', crore(data.fundamentals?.marketCap), 'Company size at current market value'],
    ['Reported net profit', reportedCrore(data.fundamentals?.netProfit), 'Latest profit value available in the source data'],
    ['Promoter holding', percent(data.fundamentals?.promoterHolding), 'Latest reported promoter ownership'],
    ['Promoter pledge', percent(data.fundamentals?.pledgePct), 'Promoter shares pledged as security'],
  ];
  const description = `${symbol} rules-based stock research report: audit score ${score}/100, current price ${money(data.price)} and latest reported ownership and fundamental metrics.`;
  const riskTone = data.risk === 'LOW'
    ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-100'
    : data.risk === 'HIGH'
      ? 'border-rose-300/40 bg-rose-400/15 text-rose-100'
      : 'border-amber-300/40 bg-amber-400/15 text-amber-100';

  return <div className="min-h-screen bg-slate-50 text-slate-950">
    <SEO title={`${symbol} Stock Research Report`} description={description} url={`/analysis/${symbol}`} image={`https://marketbeaconpro.com/api/og/${symbol}`} />
    <OrganizationSchema />
    <BreadcrumbSchema items={[{ label: 'Stock search', href: '/check' }, { label: `${symbol} report`, href: `/analysis/${symbol}` }]} />

    <main className="mx-auto max-w-7xl px-4 py-6 pb-14 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4"><Breadcrumbs items={[{ label: 'Stock search', href: '/check' }, { label: `${symbol} report` }]}/><button type="button" onClick={share} aria-label="Share this report" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-emerald-300"><Share2 className="h-4 w-4"/> <span className="hidden sm:inline">Share report</span></button></div>

      <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-8 lg:p-10">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(16,185,129,.25),transparent_30%)]"/>
        <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div><div className="flex flex-wrap items-center gap-2.5"><span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-400/15 px-3 py-1.5 text-xs font-bold text-sky-100"><span className="text-sky-300">Company size</span><span>{data.basket || 'Unclassified'}</span></span><span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${riskTone}`}><span className="opacity-75">Model risk</span><span>{data.risk || 'Unrated'}</span></span></div><div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-2"><h1 className="text-4xl font-black tracking-tight sm:text-6xl">{data.symbol}</h1><div className="pb-1"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Current market price</p><p className="mt-1 text-2xl font-black">{money(data.price)}</p></div></div><p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">A rules-based summary of business quality, valuation, ownership and active strategy conditions. Review the evidence together rather than relying on one score.</p><DataFreshnessBadge lastUpdated={data.lastUpdated} size="sm" className="mt-5"/></div>
          <div className="flex gap-3"><Link to={`/charts?symbol=${data.symbol}&return=/analysis/${data.symbol}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"><BarChart3 className="h-4 w-4"/>Open chart</Link><Link to={`/stock/${data.symbol}`} className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-100 hover:bg-slate-700">Full data<ExternalLink className="h-4 w-4"/></Link></div>
        </div>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
        <article className={`rounded-3xl border p-6 ${scoreClasses[tone]}`}><p className="text-xs font-black uppercase tracking-[.16em]">Fundamental audit score</p><div className="mt-3 flex items-end gap-3"><strong className="text-5xl font-black leading-none">{score}</strong><span className="pb-1 text-lg font-bold">/100 · {scoreLabel}</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/70"><div className="h-full rounded-full bg-current" style={{ width: `${Math.max(0, Math.min(100, score))}%` }}/></div><p className="mt-4 text-sm leading-6">{scoreText}</p></article>
        <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.16em] text-slate-500">Reported ownership</p><h2 className="mt-2 text-xl font-black">Promoter + FII + DII holding</h2></div><ShieldCheck className="h-7 w-7 text-emerald-600"/></div><div className="mt-5 flex items-end gap-3"><strong className="text-4xl font-black">{percent(data.smartMoney)}</strong><span className="pb-1 text-sm text-slate-500">latest available reporting period</span></div><p className="mt-4 text-sm leading-6 text-slate-600">This combines reported holdings. It does not prove future buying, conviction or price direction.</p></article>
      </section>

      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Key fundamentals</p><h2 className="mt-2 text-2xl font-black">Read the numbers with context</h2></div><p className="text-xs text-slate-500">Missing source values appear as “Not available”.</p></div><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fundamentals.map(([label, value, helper]) => <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-2 text-xl font-black text-slate-950">{value}</p><p className="mt-2 text-xs leading-5 text-slate-500">{helper}</p></div>)}</div><div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">P/E median: 3Y {number(data.fundamentals?.peMedians?.pe3Y)} · 5Y {number(data.fundamentals?.peMedians?.pe5Y)} · 10Y {number(data.fundamentals?.peMedians?.pe10Y)}. Compare the current P/E with its own history; a lower number is not automatically better.</div></section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Current signals</p><h2 className="mt-2 text-2xl font-black">Strategy conditions</h2></div><TrendingUp className="h-7 w-7 text-emerald-600"/></div><p className="mt-3 text-sm leading-6 text-slate-600">A condition means the rule is currently triggered. It does not mean the stock must be bought.</p><div className="mt-5 space-y-3">{data.strategies?.length ? data.strategies.map((strategy: any) => <div key={strategy.id || strategy.name} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"><span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100"><CheckCircle2 className="h-5 w-5 text-emerald-700"/></span><span><b className="block text-sm">{strategy.name}</b><small className="text-slate-500">Condition currently met</small></span></span><ChevronRight className="h-4 w-4 text-slate-400"/></div>) : <div className="rounded-2xl bg-slate-50 p-6 text-center"><Clock3 className="mx-auto h-7 w-7 text-slate-400"/><p className="mt-3 text-sm font-bold">No strategy condition is active</p><p className="mt-1 text-xs text-slate-500">The stock can still be researched; it simply has no current model trigger.</p></div>}</div></article>

        <article className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-sm sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-300">Strategy levels</p><h2 className="mt-2 text-2xl font-black">A–D reference ladder</h2></div>{hasStrategyAccess ? <Target className="h-7 w-7 text-emerald-300"/> : <Lock className="h-7 w-7 text-slate-400"/>}</div>{hasStrategyAccess ? <div className="mt-5 grid grid-cols-2 gap-3">{(['a','b','c','d'] as const).map(level => <div key={level} className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><p className="text-xs font-bold uppercase text-emerald-300">Level {level}</p><p className="mt-2 text-xl font-black">{money(data.abcd?.[level]?.price, 0)}</p><p className="mt-1 text-xs text-slate-400">{data.abcd?.[level]?.date ? new Date(data.abcd[level].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not triggered'}</p></div>)}</div> : <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.06] p-5"><p className="text-sm leading-6 text-slate-300">Detailed entry levels are part of the paid strategy workspace. The public fundamentals and active strategy names remain visible above.</p>{user ? <button onClick={() => setShowUpgrade(true)} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950"><Sparkles className="h-4 w-4"/>View upgrade options</button> : <Link to={`/login?return=/analysis/${symbol}`} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950">Sign in to check access<ArrowRight className="h-4 w-4"/></Link>}<Link to="/license-desk" className="mt-3 block text-center text-xs font-bold text-slate-300 hover:text-white">Compare plans</Link></div>}<p className="mt-5 text-xs leading-5 text-slate-400">Levels are model references, not instructions, guarantees or promised returns.</p></article>
      </section>

      <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"/><div><h2 className="text-sm font-black text-amber-950">Use this report as research evidence</h2><p className="mt-1 text-xs leading-5 text-amber-900">MarketBeacon Pro is not a SEBI-registered investment adviser. Market prices and company data can change; verify the latest exchange disclosures before making a financial decision.</p></div></div><Link to="/check" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm font-bold text-amber-950"><ArrowLeft className="h-4 w-4"/>Check another stock</Link></section>
    </main>

    <UpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} requiredTier="pro" userEmail={user?.email}/>
  </div>;
};

export default PublicAnalysisPage;
