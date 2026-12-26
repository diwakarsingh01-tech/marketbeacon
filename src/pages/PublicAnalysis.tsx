import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Lock,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import SEO from '../components/SEO';
import { BreadcrumbSchema } from '../components/StructuredData';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import DataFreshnessBadge from '../components/ui/DataFreshnessBadge';
import UpgradeModal from '../components/modals/UpgradeModal';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { formatCrore, formatDateISO, formatINR, formatReportedCrore } from '../lib/formatters';
import { useAuth } from '../context/AuthContext';

const API_URL = getApiUrl();

const number = (value: unknown, digits = 1) =>
  value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits })
    : 'Not available';

const percent = (value: unknown, digits = 1) =>
  value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? `${number(value, digits)}%`
    : 'Not available';

const scoreMeaning = (score: number) =>
  score >= 80
    ? ['Strong', 'Most fundamental checks in this model are currently satisfied.', 'emerald']
    : score >= 70
      ? ['Qualified', 'The stock passes the model, with some areas that still need review.', 'blue']
      : score >= 60
        ? ['Watch', 'The evidence is mixed. Review the weaker metrics before acting.', 'amber']
        : ['Caution', 'Several model checks are currently below the required range.', 'rose'];

type DiagnosticTab = 'all' | 'rules' | 'history' | 'peers' | 'ownership';

const PublicAnalysisPage: React.FC = () => {
  const { symbol: routeSymbol } = useParams<{ symbol: string }>();
  const symbol = (routeSymbol || '').trim().toUpperCase();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [activeTab, setActiveTab] = useState<DiagnosticTab>('all');
  const { user } = useAuth();
  const hasStrategyAccess = user?.tier === 'pro' || user?.tier === 'alpha';

  const fetchData = async () => {
    if (!symbol) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch(`${API_URL}/api/public/analysis/${encodeURIComponent(symbol)}`);
      const result = await safeJsonParse(response);
      if (!response.ok || result?.error) {
        throw new Error(result?.error || 'No research data is available for this stock.');
      }
      setData(result);
    } catch (error) {
      setData(null);
      setLoadError(
        error instanceof Error && error.message !== 'Asset not found'
          ? error.message
          : `We could not find research data for ${symbol}.`,
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [symbol]);

  const share = async () => {
    const shareData = {
      title: `${symbol} stock research | MarketBeacon Pro`,
      text: `Review the rules-based research report for ${symbol}.`,
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Report link copied');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') toast.error('Could not share this report');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-[var(--background)] px-4 py-12" aria-busy="true">
        <div className="mx-auto max-w-7xl animate-pulse">
          <div className="h-5 w-44 rounded bg-[var(--secondary)]" />
          <div className="mt-10 h-44 rounded-[2rem] bg-[var(--secondary)]" />
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            <div className="h-52 rounded-3xl bg-[var(--secondary)]" />
            <div className="h-52 rounded-3xl bg-[var(--secondary)]" />
            <div className="h-52 rounded-3xl bg-[var(--secondary)]" />
          </div>
          <p className="mt-6 text-center text-sm font-semibold text-[var(--muted-foreground)]">
            Loading {symbol} research…
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[70vh] bg-[var(--background)] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-7 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--secondary)]">
            <AlertTriangle className="h-7 w-7 text-[var(--warning)]" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-[var(--foreground)]">Stock report unavailable</h1>
          <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
            {loadError || 'Choose a stock to open its research report.'}
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/analysis/"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-bold text-[var(--primary-foreground)]"
            >
              <Search className="h-4 w-4" />
              Browse stock directory
            </Link>
            {symbol && (
              <button
                type="button"
                onClick={fetchData}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-5 py-3 text-sm font-bold text-[var(--foreground)]"
              >
                <RefreshCw className="h-4 w-4" />
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const score = Number(data.score || 0);
  const [scoreLabel, scoreText, tone] = scoreMeaning(score);
  const scoreBorderClasses: Record<string, string> = {
    emerald: 'border-[var(--success)]/40 bg-[var(--card)] text-[var(--foreground)]',
    blue: 'border-[var(--info)]/40 bg-[var(--card)] text-[var(--foreground)]',
    amber: 'border-[var(--warning)]/40 bg-[var(--card)] text-[var(--foreground)]',
    rose: 'border-[var(--error)]/40 bg-[var(--card)] text-[var(--foreground)]',
  };
  const scoreAccentClasses: Record<string, string> = {
    emerald: 'text-[var(--success)]',
    blue: 'text-[var(--info)]',
    amber: 'text-[var(--warning)]',
    rose: 'text-[var(--error)]',
  };

  const fundamentals = [
    ['P/E ratio', number(data.fundamentals?.peRatio), 'Price relative to reported earnings'],
    ['ROE', percent(data.fundamentals?.returnOnEquity), 'Return generated on shareholder equity'],
    ['ROCE', percent(data.fundamentals?.roce), 'Return generated on capital employed'],
    ['Net debt / equity', number(data.fundamentals?.debtToEquity, 2), 'Balance-sheet leverage'],
    ['Market capitalisation', formatCrore(data.fundamentals?.marketCap), 'Company size at current market value'],
    ['Reported net profit', formatReportedCrore(data.fundamentals?.netProfit), 'Latest profit value available in source data'],
    ['Promoter holding', percent(data.fundamentals?.promoterHolding), 'Latest reported promoter ownership'],
    ['Promoter pledge', percent(data.fundamentals?.pledgePct), 'Promoter shares pledged as security'],
  ];

  const fiveYearHistory: any[] = Array.isArray(data.fiveYearHistory) ? data.fiveYearHistory : [];
  const sectorPeers: any[] = Array.isArray(data.sectorPeers) ? data.sectorPeers : [];
  const shareholdingDelta: any[] = Array.isArray(data.shareholdingDelta) ? data.shareholdingDelta : [];
  const diagnosticRaw = data.ruleDiagnostic;
  const diagnosticRules: any[] = Array.isArray(diagnosticRaw)
    ? diagnosticRaw
    : Array.isArray(diagnosticRaw?.rules)
      ? diagnosticRaw.rules
      : [];
  const diagnosticSummary: string =
    (!Array.isArray(diagnosticRaw) && diagnosticRaw?.summary) ||
    `${symbol} scores ${score}/100 under the current ruleset${data.isPass === false ? ' (model gate not passed)' : ''}.`;
  const hardRejectReasons: string[] = Array.isArray(diagnosticRaw?.hardRejectReasons)
    ? diagnosticRaw.hardRejectReasons
    : [];

  const canonicalPath = `/analysis/${encodeURIComponent(symbol)}/`;
  const description = `${symbol} rules-based stock research report: audit score ${score}/100, current price ${formatINR(data.price)} and latest reported ownership and fundamental metrics.`;
  const riskTone =
    data.risk === 'LOW'
      ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-100'
      : data.risk === 'HIGH'
        ? 'border-rose-300/40 bg-rose-400/15 text-rose-100'
        : 'border-amber-300/40 bg-amber-400/15 text-amber-100';

  const statusTone = (status: string) => {
    const upper = String(status || '').toUpperCase();
    if (upper === 'PASS' || upper === 'PASSED') return 'text-[var(--success)]';
    if (upper === 'FAIL' || upper === 'HARD_REJECT' || upper === 'REJECT') return 'text-[var(--error)]';
    return 'text-[var(--warning)]';
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <SEO
        title={`${symbol} Stock Research Report`}
        description={description}
        url={canonicalPath}
        image={`https://marketbeaconpro.com/api/og/${encodeURIComponent(symbol)}`}
      />
      <BreadcrumbSchema
        items={[
          { label: 'Home', href: '/' },
          { label: 'Stock Directory', href: '/analysis/' },
          { label: `${symbol} report`, href: canonicalPath },
        ]}
      />

      <article className="mx-auto max-w-7xl px-4 py-6 pb-14 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Breadcrumbs
            items={[
              { label: 'Stock Directory', href: '/analysis/' },
              { label: `${symbol} report` },
            ]}
          />
          <button
            type="button"
            onClick={share}
            aria-label="Share this report"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--primary)]"
          >
            <Share2 className="h-4 w-4" />
            <span className="hidden sm:inline">Share report</span>
          </button>
        </div>

        <section className="relative mt-4 overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-8 lg:p-10">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(16,185,129,.25),transparent_30%)]" />
          <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-400/15 px-3 py-1.5 text-xs font-bold text-sky-100">
                  <span className="text-sky-300">Company size</span>
                  <span>{data.basket || 'Unclassified'}</span>
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${riskTone}`}>
                  <span className="opacity-80">Model risk</span>
                  <span>{data.risk || 'Unrated'}</span>
                </span>
                {data.sector && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200">
                    {data.sector}
                  </span>
                )}
              </div>
              <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-2">
                <h1 className="text-4xl font-black tracking-tight sm:text-6xl">{data.symbol}</h1>
                <div className="pb-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Current market price</p>
                  <p className="mt-1 text-2xl font-black">{formatINR(data.price)}</p>
                </div>
              </div>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">
                A rules-based summary of business quality, valuation, ownership and active strategy conditions. Last calculated: {formatDateISO(data.lastUpdated)}.
              </p>
              <DataFreshnessBadge lastUpdated={data.lastUpdated} size="sm" className="mt-4" />
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/charts?symbol=${encodeURIComponent(data.symbol)}&return=${encodeURIComponent(canonicalPath)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
              >
                <BarChart3 className="h-4 w-4" />
                Open chart
              </Link>
              <Link
                to={`/stock/${encodeURIComponent(data.symbol)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-100 hover:bg-slate-700"
              >
                Full data
                <ExternalLink className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
          <article className={`rounded-3xl border p-6 shadow-sm ${scoreBorderClasses[tone]}`}>
            <p className={`text-xs font-black uppercase tracking-[.16em] ${scoreAccentClasses[tone]}`}>Fundamental audit score</p>
            <div className="mt-3 flex items-end gap-3">
              <strong className={`text-5xl font-black leading-none ${scoreAccentClasses[tone]}`}>{score}</strong>
              <span className="pb-1 text-lg font-bold text-[var(--foreground)]">/100 · {scoreLabel}</span>
            </div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--secondary)]">
              <div
                className={`h-full rounded-full bg-current ${scoreAccentClasses[tone]}`}
                style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
              />
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--muted-foreground)]">{scoreText}</p>
          </article>

          <article className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.16em] text-[var(--muted-foreground)]">Reported ownership</p>
                <h2 className="mt-2 text-xl font-black">Promoter + FII + DII holding</h2>
              </div>
              <ShieldCheck className="h-7 w-7 text-[var(--primary)]" />
            </div>
            <div className="mt-5 flex items-end gap-3">
              <strong className="text-4xl font-black">{percent(data.smartMoney)}</strong>
              <span className="pb-1 text-sm text-[var(--muted-foreground)]">latest available reporting period</span>
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--muted-foreground)]">
              This combines reported holdings. It does not prove future buying, conviction or price direction.
            </p>
          </article>
        </section>

        <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[.16em] text-[var(--primary)]">Key fundamentals</p>
              <h2 className="mt-2 text-2xl font-black">Read the numbers with context</h2>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">Missing source values appear as “Not available”.</p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {fundamentals.map(([label, value, helper]) => (
              <div key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4">
                <p className="text-xs font-bold text-[var(--muted-foreground)]">{label}</p>
                <p className="mt-2 text-xl font-black text-[var(--foreground)]">{value}</p>
                <p className="mt-2 text-xs leading-5 text-[var(--muted-foreground)]">{helper}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-3 text-sm text-[var(--foreground)]">
            P/E median: 3Y {number(data.fundamentals?.peMedians?.pe3Y)} · 5Y {number(data.fundamentals?.peMedians?.pe5Y)} · 10Y{' '}
            {number(data.fundamentals?.peMedians?.pe10Y)}. Compare the current P/E with its own history; a lower number is not automatically better.
          </div>
        </section>

        {/* P1-06 Diagnostic Sections with Accessible Filter Tabs */}
        <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm sm:p-7 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[.16em] text-[var(--primary)]">Deep Research Evidence</p>
              <h2 className="mt-1 text-2xl font-black">Rules, 5Y Trajectory, Peers &amp; 4Q Ownership</h2>
            </div>
            <div className="mb-tablist" role="tablist" aria-label="Deep research sections">
              {(
                [
                  ['all', 'All Evidence'],
                  ['rules', 'Rule Diagnostic'],
                  ['history', '5Y Trajectory'],
                  ['peers', 'Sector Peers'],
                  ['ownership', '4Q Ownership'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="mb-tab"
                  aria-selected={activeTab === id}
                  onClick={() => setActiveTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(activeTab === 'all' || activeTab === 'rules') && (
            <div className="space-y-3" role="tabpanel">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4">
                <h3 className="text-base font-black text-[var(--foreground)]">Plain-English Rule Pass / Fail Summary</h3>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">{diagnosticSummary}</p>
                {hardRejectReasons.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-xs font-semibold text-[var(--error)]">
                    {hardRejectReasons.map((reason, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {diagnosticRules.length > 0 && (
                <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="rule-diagnostic-caption">
                  <table className="audit-table">
                    <caption id="rule-diagnostic-caption" className="sr-only">
                      Plain-English fundamental rule pass and fail diagnostic for {symbol}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Rule / Check</th>
                        <th scope="col">Category</th>
                        <th scope="col">Observed Value</th>
                        <th scope="col">Status</th>
                        <th scope="col">Interpretation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diagnosticRules.map((rule, idx) => (
                        <tr key={rule.label || idx}>
                          <th scope="row">{rule.label || 'Check'}</th>
                          <td data-label="Category" className="text-[var(--muted-foreground)]">{rule.category || 'Audit'}</td>
                          <td data-label="Observed Value" className="font-semibold">
                            {rule.value !== undefined && rule.value !== null && rule.value !== '' ? String(rule.value) : 'Not available'}
                          </td>
                          <td data-label="Status" className={`font-bold ${statusTone(rule.status)}`}>{rule.status || 'REVIEW'}</td>
                          <td data-label="Interpretation" className="text-xs text-[var(--muted-foreground)]">{rule.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'history') && (
            <div className="space-y-3" role="tabpanel">
              <h3 className="text-base font-black text-[var(--foreground)]">5-Year Fundamental Trajectory</h3>
              {fiveYearHistory.length > 0 ? (
                <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="five-year-caption">
                  <table className="audit-table">
                    <caption id="five-year-caption" className="sr-only">
                      5-year ROE, ROCE, sales and net profit trajectory for {symbol}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Period</th>
                        <th scope="col">ROE %</th>
                        <th scope="col">ROCE %</th>
                        <th scope="col">Sales</th>
                        <th scope="col">Net Profit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fiveYearHistory.map((row, idx) => (
                        <tr key={row.year || idx}>
                          <th scope="row">{row.year || `Year ${idx + 1}`}</th>
                          <td data-label="ROE %">{percent(row.roe)}</td>
                          <td data-label="ROCE %">{percent(row.roce)}</td>
                          <td data-label="Sales">{formatReportedCrore(row.sales)}</td>
                          <td data-label="Net Profit">{formatReportedCrore(row.netProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4 text-sm text-[var(--muted-foreground)]">
                  Multi-year historical series is not available for {symbol} in the current snapshot.
                </p>
              )}
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'peers') && (
            <div className="space-y-3" role="tabpanel">
              <h3 className="text-base font-black text-[var(--foreground)]">Sector Peer Comparison</h3>
              {sectorPeers.length > 0 ? (
                <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="sector-peers-caption">
                  <table className="audit-table">
                    <caption id="sector-peers-caption" className="sr-only">
                      Sector peer audit scores, ROE, debt-to-equity and P/E comparison for {symbol}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Peer Symbol</th>
                        <th scope="col">Audit Score</th>
                        <th scope="col">ROE %</th>
                        <th scope="col">Net D/E</th>
                        <th scope="col">P/E Ratio</th>
                        <th scope="col">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectorPeers.map((peer) => (
                        <tr key={peer.symbol}>
                          <th scope="row">
                            <Link to={`/analysis/${encodeURIComponent(peer.symbol)}/`} className="text-[var(--primary)] hover:underline">
                              {peer.symbol}
                            </Link>
                          </th>
                          <td data-label="Audit Score" className="font-bold">
                            {peer.score != null ? `${Math.round(Number(peer.score))}/100` : 'Not available'}
                          </td>
                          <td data-label="ROE %">{percent(peer.roe)}</td>
                          <td data-label="Net D/E">{number(peer.debtToEquity, 2)}</td>
                          <td data-label="P/E Ratio">{number(peer.peRatio)}</td>
                          <td data-label="Price">{peer.price != null ? formatINR(peer.price) : 'Not available'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4 text-sm text-[var(--muted-foreground)]">
                  No direct sector peers are mapped in the current universe for {symbol}.
                </p>
              )}
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'ownership') && (
            <div className="space-y-3" role="tabpanel">
              <h3 className="text-base font-black text-[var(--foreground)]">4-Quarter Shareholding Delta</h3>
              {shareholdingDelta.length > 0 ? (
                <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="shareholding-delta-caption">
                  <table className="audit-table">
                    <caption id="shareholding-delta-caption" className="sr-only">
                      4-quarter promoter, FII, DII and public shareholding changes for {symbol}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Quarter</th>
                        <th scope="col">Promoter %</th>
                        <th scope="col">FII %</th>
                        <th scope="col">DII %</th>
                        <th scope="col">Public %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shareholdingDelta.map((q, idx) => (
                        <tr key={q.quarter || idx}>
                          <th scope="row">{q.quarter || `Q${idx + 1}`}</th>
                          <td data-label="Promoter %">{percent(q.promoter, 2)}</td>
                          <td data-label="FII %">{percent(q.fii, 2)}</td>
                          <td data-label="DII %">{percent(q.dii, 2)}</td>
                          <td data-label="Public %">{percent(q.public, 2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4 text-sm text-[var(--muted-foreground)]">
                  Quarterly shareholding trend breakdown is not available in the current snapshot.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <article className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm sm:p-7">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[.16em] text-[var(--primary)]">Current signals</p>
                <h2 className="mt-2 text-2xl font-black">Strategy conditions</h2>
              </div>
              <TrendingUp className="h-7 w-7 text-[var(--primary)]" />
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
              A condition means the rule is currently triggered. It does not mean the stock must be bought.
            </p>
            <div className="mt-5 space-y-3">
              {data.strategies?.length ? (
                data.strategies.map((strategy: any) => (
                  <div
                    key={strategy.id || strategy.name}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--card)] text-[var(--success)] border border-[var(--border)]">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                      <span>
                        <b className="block text-sm text-[var(--foreground)]">{strategy.name}</b>
                        <small className="text-xs text-[var(--muted-foreground)]">Condition currently met</small>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--muted-foreground)]" />
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-6 text-center">
                  <Clock3 className="mx-auto h-7 w-7 text-[var(--muted-foreground)]" />
                  <p className="mt-3 text-sm font-bold">No strategy condition is active</p>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    The stock can still be researched; it simply has no current model trigger.
                  </p>
                </div>
              )}
            </div>
          </article>

          <article className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-5 text-white shadow-sm sm:p-7">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-300">Strategy levels</p>
                <h2 className="mt-2 text-2xl font-black">A–D reference ladder</h2>
              </div>
              {hasStrategyAccess ? <Target className="h-7 w-7 text-emerald-300" /> : <Lock className="h-7 w-7 text-slate-300" />}
            </div>

            {hasStrategyAccess ? (
              <div className="mt-5 grid grid-cols-2 gap-3">
                {(['a', 'b', 'c', 'd'] as const).map(level => (
                  <div key={level} className="rounded-2xl border border-white/10 bg-white/[.06] p-4">
                    <p className="text-xs font-bold uppercase text-emerald-300">Level {level}</p>
                    <p className="mt-2 text-xl font-black">{formatINR(data.abcd?.[level]?.price, 0)}</p>
                    <p className="mt-1 text-xs text-slate-300">
                      {data.abcd?.[level]?.date ? formatDateISO(data.abcd[level].date) : 'Not triggered'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="relative rounded-2xl border border-white/10 bg-white/[.04] p-4">
                  <div className="grid grid-cols-2 gap-2.5 blur-[4px] select-none pointer-events-none" aria-hidden="true">
                    <div className="rounded-xl border border-white/10 bg-white/[.05] p-3">
                      <span className="text-xs text-emerald-300 font-bold">Level A (Base)</span>
                      <div className="text-lg font-black mt-1">₹X,XXX</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[.05] p-3">
                      <span className="text-xs text-emerald-300 font-bold">Level B (-10%)</span>
                      <div className="text-lg font-black mt-1">₹X,XXX</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[.05] p-3">
                      <span className="text-xs text-emerald-300 font-bold">Level C (-19%)</span>
                      <div className="text-lg font-black mt-1">₹X,XXX</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[.05] p-3">
                      <span className="text-xs text-emerald-300 font-bold">Level D (-27%)</span>
                      <div className="text-lg font-black mt-1">₹X,XXX</div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-emerald-200 font-semibold">
                    <span>Blurred Pro / Alpha Preview</span>
                    <span>Code: ALPHA7 (7-day free trial)</span>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-200">
                  <li><strong>Pro (₹99/mo):</strong> Unlocks ABCD Ladder, 52W Scanner, SMA+BCD &amp; Cup-with-Handle.</li>
                  <li><strong>Alpha (₹199/mo):</strong> Adds 67% Reset, Velocity 20%, S&amp;R Logic &amp; full Alpha Hub baskets.</li>
                </ul>

                {user ? (
                  <button
                    type="button"
                    onClick={() => setShowUpgrade(true)}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
                  >
                    <Sparkles className="h-4 w-4" />
                    View upgrade options
                  </button>
                ) : (
                  <Link
                    to={`/login?trial=ALPHA7&return=${encodeURIComponent(canonicalPath)}`}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
                  >
                    Start 7-Day ALPHA7 Trial
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}

                <Link to="/license-desk" className="block text-center text-xs font-bold text-slate-300 hover:text-white underline py-1">
                  Compare Free ₹0 · Pro ₹99 · Alpha ₹199 plans
                </Link>
              </div>
            )}

            <p className="mt-5 text-xs leading-5 text-slate-300">
              Levels are model references, not instructions, guarantees or promised returns.
            </p>
          </article>
        </section>

        <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--secondary)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" />
            <div>
              <h2 className="text-sm font-black text-[var(--foreground)]">Use this report as research evidence</h2>
              <p className="mt-1 text-xs leading-5 text-[var(--muted-foreground)]">
                MarketBeacon Pro is not a SEBI-registered investment adviser. Market prices and company data can change; verify the latest exchange disclosures before making a financial decision.
              </p>
            </div>
          </div>
          <Link
            to="/analysis/"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm font-bold text-[var(--foreground)] hover:border-[var(--primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Browse Stock Directory
          </Link>
        </section>
      </article>

      <UpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} requiredTier="pro" userEmail={user?.email} />
    </div>
  );
};

export default PublicAnalysisPage;
