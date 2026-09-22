import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, RefreshCw, ReceiptText } from 'lucide-react';
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getApiUrl } from '../lib/api-utils';

interface Overview {
  meta: { initial_capital: number };
  current: { portfolio_value: number; total_return_pct: number; realized_pnl: number; unrealized_pnl: number; holdings_count: number };
  data_freshness: { last_calculation: string | null };
}
interface JournalPoint { date: string; portfolio_value: number }
interface ClosedTrade { symbol: string; strategy: string; entry_date: string | null; entry_price: number | null; date: string; price: number; pnl: number | null }
interface Snapshot { overview: Overview; history: JournalPoint[] | null; trade: ClosedTrade | null; tradeAvailable: boolean }
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const price = (value: number | null) => value == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
const dateLabel = (value: string | null | undefined) => value ? new Date(`${value.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Not recorded';
const tone = (value: number) => value < 0 ? 'text-[var(--signal-sell)]' : 'text-[var(--signal-buy)]';

export default function ModelPortfolioSnapshot() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    const get = async (path: string) => {
      const response = await fetch(`${getApiUrl()}/api/model-portfolio/${path}`, { signal: controller.signal });
      if (!response.ok) throw new Error('Snapshot unavailable');
      return response.json();
    };
    setError(false);
    void Promise.allSettled([get('overview'), get('compounding'), get('journal?limit=1&txn_type=FULL_BOOK')]).then(([overview, history, ledger]) => {
      if (!active) return;
      if (overview.status !== 'fulfilled' || !Number.isFinite(overview.value?.current?.portfolio_value) || !Number.isFinite(overview.value?.current?.total_return_pct) || !Number.isFinite(overview.value?.current?.realized_pnl) || !Number.isFinite(overview.value?.meta?.initial_capital)) {
        setError(true); return;
      }
      setData({ overview: overview.value, history: history.status === 'fulfilled' && Array.isArray(history.value?.journals) ? history.value.journals.filter((point: JournalPoint) => point?.date && Number.isFinite(point.portfolio_value)).sort((a: JournalPoint, b: JournalPoint) => a.date.localeCompare(b.date)) : null, trade: ledger.status === 'fulfilled' ? ledger.value?.txns?.[0] || null : null, tradeAvailable: ledger.status === 'fulfilled' });
    }).finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  const current = data?.overview.current;
  const initial = data?.overview.meta.initial_capital;
  const history = data?.history;
  const trade = data?.trade;
  return <section aria-labelledby="model-snapshot-title" className="border-y border-[var(--border-primary)] bg-[var(--bg-secondary)] py-5 sm:py-6 px-3 sm:px-5">
    <div className="flex flex-wrap justify-between items-start gap-4">
      <div><p className="text-xs font-semibold text-[var(--signal-buy)]">The strategy. The trades. The outcome.</p><h2 id="model-snapshot-title" className="mt-1 text-xl font-bold text-[var(--text-primary)]">Model portfolio</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Educational simulation{data && ` · ${money(data.overview.meta.initial_capital)} starting capital · As of ${dateLabel(data.overview.data_freshness.last_calculation)}`}</p></div>
      <Link to="/model-portfolio" className="inline-flex items-center gap-2 rounded-lg bg-[var(--signal-buy)] text-white px-4 py-2.5 text-sm font-bold hover:opacity-90">Explore the portfolio <ArrowRight size={16}/></Link>
    </div>
    {error ? <div role="status" className="min-h-40 flex flex-wrap items-center justify-center gap-3 text-sm text-[var(--text-muted)]"><p>Portfolio snapshot is temporarily unavailable.</p><button onClick={() => setAttempt(n => n + 1)} className="inline-flex items-center gap-2 p-2 font-semibold text-[var(--text-primary)]"><RefreshCw size={16}/>Retry</button></div> : !data || !current || initial == null ? <div role="status" aria-label="Loading model portfolio snapshot" className="min-h-64 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]"><RefreshCw size={18} className="animate-spin"/>Loading portfolio snapshot</div> : <>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5 mt-6 pb-5 border-b border-[var(--border-primary)]">
        <Metric label="Portfolio value" value={money(current.portfolio_value)} note={`${current.holdings_count} open positions`} />
        <Metric label="Overall return" value={`${current.total_return_pct >= 0 ? '+' : ''}${current.total_return_pct.toFixed(2)}%`} note={`${money(current.portfolio_value - initial)} including open positions`} color={tone(current.total_return_pct)}/>
        <Metric label="Booked profit / loss" value={money(current.realized_pnl)} note="Realized from model exits" color={tone(current.realized_pnl)}/>
        <Metric label="Open profit / loss" value={money(current.unrealized_pnl)} note="Unrealized on current holdings" color={tone(current.unrealized_pnl)}/>
      </dl>
      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-6 pt-5">
        <div className="min-w-0"><div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-sm font-semibold text-[var(--text-primary)]">Portfolio journey</h3><span className="text-xs text-[var(--text-muted)]">{history?.length ? `${dateLabel(history[0].date)} - ${dateLabel(history[history.length - 1].date)}` : 'Recorded values'}</span></div>
          <div className="h-40 mt-3 w-full min-w-0" role="img" aria-label={history?.length ? `Portfolio value from ${money(history[0].portfolio_value)} on ${dateLabel(history[0].date)} to ${money(history[history.length - 1].portfolio_value)} on ${dateLabel(history[history.length - 1].date)}. Starting capital ${money(initial)}.` : 'Portfolio history not available'}>
            {history && history.length > 1 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={history} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}><XAxis dataKey="date" tickFormatter={dateLabel} minTickGap={50} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false}/><YAxis width={55} domain={['auto', 'auto']} tickFormatter={value => `${(Number(value) / 100000).toFixed(1)}L`} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false}/><Tooltip labelFormatter={value => dateLabel(String(value))} formatter={value => [money(Number(value)), 'Portfolio value']} contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-primary)', borderRadius: 6, fontSize: 12, color: 'var(--text-primary)' }}/><ReferenceLine y={initial} ifOverflow="extendDomain" stroke="var(--text-muted)" strokeDasharray="4 4"/><Line type="linear" dataKey="portfolio_value" stroke={current.total_return_pct < 0 ? 'var(--signal-sell)' : 'var(--signal-buy)'} strokeWidth={2.5} dot={history.length <= 15 ? { r: 2 } : false} activeDot={{ r: 4 }} isAnimationActive={false}/></LineChart></ResponsiveContainer> : <div className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]">{history == null ? 'Performance history unavailable.' : 'Performance history is building.'}</div>}
          </div><p className="text-[11px] text-[var(--text-muted)]">Recorded portfolio value · Dashed line: starting capital</p>
        </div>
        <div className="min-w-0 lg:border-l lg:border-[var(--border-primary)] lg:pl-6"><h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"><ReceiptText size={16} className="text-blue-500"/>Latest closed trade</h3>
          {trade ? <><div className="mt-4 flex flex-wrap items-baseline justify-between gap-2"><Link to={`/analysis/${trade.symbol}`} className="text-lg font-bold text-[var(--text-primary)] hover:underline">{trade.symbol}</Link><span className={`text-lg font-bold tabular-nums ${tone(trade.pnl || 0)}`}>{trade.pnl == null ? 'P&L not recorded' : money(trade.pnl)}</span></div><p className="mt-1 text-xs text-[var(--text-muted)]">{trade.strategy || 'Strategy not recorded'}</p><dl className="mt-4 grid grid-cols-2 gap-4"><div><dt className="text-xs text-[var(--text-muted)]">Bought · {dateLabel(trade.entry_date)}</dt><dd className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{price(trade.entry_price)}</dd></div><div><dt className="text-xs text-[var(--text-muted)]">Sold · {dateLabel(trade.date)}</dt><dd className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{price(trade.price)}</dd></div></dl></> : <p className="mt-4 text-sm text-[var(--text-muted)]">{data.tradeAvailable ? 'No closed trades recorded yet.' : 'Recent trade details unavailable.'}</p>}
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold"><Link to="/model-portfolio?view=closed" className="inline-flex items-center gap-1.5 text-[var(--signal-buy)]">All booked trades <ArrowRight size={14}/></Link><Link to="/model-portfolio?view=calendar" className="inline-flex items-center gap-1.5 text-blue-500"><CalendarDays size={14}/>Profit calendar</Link></div>
        </div>
      </div>
      <p className="mt-5 text-[11px] leading-5 text-[var(--text-muted)]">Simulated results, before costs and taxes. Booked profit is only part of the overall return. Past performance does not guarantee future results.</p>
    </>}
  </section>;
}

function Metric({ label, value, note, color = 'text-[var(--text-primary)]' }: { label: string; value: string; note: string; color?: string }) {
  return <div className="min-w-0"><dt className="text-xs text-[var(--text-muted)]">{label}</dt><dd className={`mt-1.5 text-xl sm:text-2xl font-bold tabular-nums break-words ${color}`}>{value}</dd><p className="mt-1 text-[11px] leading-4 text-[var(--text-muted)]">{note}</p></div>;
}
