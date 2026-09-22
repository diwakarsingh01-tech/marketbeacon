import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Activity, ArrowLeft, ArrowUpRight, Banknote, BookOpen, ChevronDown, CircleDollarSign, Info, Layers3, PieChart, ReceiptText, RefreshCw, ShieldCheck, TrendingDown, TrendingUp, WalletCards } from 'lucide-react';
import { getApiUrl } from '../lib/api-utils';
import { ClosedTrades, PortfolioCoverage, ProfitCalendar, TradeDetails } from '../components/ModelPortfolioHistory';

const API_URL = getApiUrl();
type Tab = 'overview' | 'holdings' | 'closed' | 'calendar' | 'coverage' | 'activity' | 'methodology';
const money = (n: number, digits = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: digits }).format(n || 0);
const pct = (n: number) => `${n >= 0 ? '+' : ''}${(n || 0).toFixed(2)}%`;
const dateLabel = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not available';

const ModelPortfolio: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('view');
  const tab: Tab = requestedTab && ['overview', 'holdings', 'closed', 'calendar', 'coverage', 'activity', 'methodology'].includes(requestedTab) ? requestedTab as Tab : 'overview';
  const setTab = (next: Tab) => setSearchParams({ view: next }, { replace: true });
  const [overview, setOverview] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const [overviewResponse, ledgerResponse] = await Promise.all([
        fetch(`${API_URL}/api/model-portfolio/overview`, { signal: controller.signal }),
        fetch(`${API_URL}/api/model-portfolio/journal?limit=500`, { signal: controller.signal }),
      ]);
      if (!overviewResponse.ok || !ledgerResponse.ok) throw new Error('Portfolio data is temporarily unavailable.');
      const [overviewData, ledgerData] = await Promise.all([overviewResponse.json(), ledgerResponse.json()]);
      const allTransactions = Array.isArray(ledgerData?.txns) ? [...ledgerData.txns] : [];
      while (allTransactions.length < ledgerData.total) {
        const response = await fetch(`${API_URL}/api/model-portfolio/journal?limit=500&offset=${allTransactions.length}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Unable to load the complete trade history. Please retry.');
        const page = await response.json();
        if (!page.txns?.length) throw new Error('Trade history is incomplete. Please retry.');
        allTransactions.push(...page.txns);
      }
      setOverview(overviewData);
      setTransactions(allTransactions);
    } catch (reason: any) {
      setError(reason?.name === 'AbortError' ? 'The portfolio took too long to load. Please try again.' : reason?.message || 'Unable to load portfolio data.');
    } finally { window.clearTimeout(timeout); setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const groupedTransactions = useMemo(() => {
    const grouped = new Map<string, any[]>();
    transactions.forEach(t => grouped.set(t.date, [...(grouped.get(t.date) || []), t]));
    return [...grouped.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [transactions]);

  if (loading) return <main className="min-h-[70vh] bg-white flex items-center justify-center"><div className="text-center"><RefreshCw className="w-6 h-6 animate-spin text-emerald-500 mx-auto"/><p className="mt-3 text-sm font-semibold text-slate-600">Loading the model portfolio…</p></div></main>;
  if (error || !overview) return <main className="min-h-[70vh] bg-white flex items-center justify-center px-6"><div className="max-w-md text-center border rounded-3xl p-8"><Info className="w-7 h-7 text-amber-500 mx-auto"/><h1 className="mt-3 text-xl font-black">Portfolio data could not be loaded</h1><p className="mt-2 text-sm text-slate-600">{error}</p><button onClick={() => void load()} className="mt-5 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold">Try again</button></div></main>;

  const meta = overview.meta || {};
  const current = overview.current || {};
  const holdings = overview.holdings || [];
  const initial = meta.initial_capital || 1_000_000;
  const value = current.portfolio_value || 0;
  const netPnl = value - initial;
  const netReturn = initial ? netPnl / initial * 100 : 0;
  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'holdings', label: `Holdings (${holdings.length})`, icon: PieChart },
    { id: 'closed', label: 'Closed / Booked Profit', icon: Banknote },
    { id: 'calendar', label: 'P&L Calendar', icon: Activity },
    { id: 'coverage', label: 'Strategies & Baskets', icon: Layers3 },
    { id: 'activity', label: 'Transactions', icon: ReceiptText },
    { id: 'methodology', label: 'How it works', icon: BookOpen },
  ];

  return <>
    <Helmet><title>₹10 Lakh Model Portfolio | MarketBeacon Pro</title><meta name="description" content="MarketBeacon Pro research model portfolio holdings, transactions, performance and rules." /></Helmet>
    <main className="min-h-screen bg-slate-50/60 text-slate-900"><div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900"><ArrowLeft className="w-4 h-4"/> Back to home</Link>

      <section className="mt-5 rounded-[28px] bg-slate-950 text-white p-6 sm:p-9 overflow-hidden relative">
        <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-emerald-400/10 blur-2xl"/>
        <div className="relative max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300"><Layers3 className="w-3.5 h-3.5"/> Rules-based research model</div>
          <h1 className="mt-4 text-3xl sm:text-5xl font-black tracking-tight">₹10 lakh model portfolio</h1>
          <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-slate-300">A transparent simulation showing how MarketBeacon’s published screening and risk rules would manage a ₹10 lakh starting portfolio. It is an educational research record, not a customer account or a promise of returns.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-white text-slate-900 px-3 py-2">Started {dateLabel(meta.start_date)}</span><span className="rounded-full bg-white text-slate-900 px-3 py-2">Last calculated {dateLabel(overview.data_freshness?.last_calculation)}</span><span className="rounded-full bg-emerald-400/15 text-emerald-300 px-3 py-2">Rule version {meta.rule_version || '—'}</span></div>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3"><Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"/><p className="text-xs sm:text-sm leading-relaxed text-amber-950"><b>Reading the numbers:</b> Portfolio value equals current holdings plus uninvested cash. Net return includes realized and unrealized gains or losses. Prices use the latest completed model calculation shown above and may differ from today’s live market price.</p></section>

      <nav className="mt-6 grid grid-cols-2 sm:flex sm:flex-wrap gap-2" aria-label="Model portfolio sections">{tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={`min-h-11 px-4 py-2.5 rounded-lg border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 ${tab === item.id ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'}`}><item.icon className="w-4 h-4 shrink-0"/> {item.label}</button>)}</nav>

      {tab === 'closed' && <ClosedTrades transactions={transactions} />}
      {tab === 'calendar' && <ProfitCalendar transactions={transactions} startDate={meta.start_date || '2026-04-01'} lastCalculation={overview.data_freshness?.last_calculation} />}
      {tab === 'coverage' && <PortfolioCoverage coverage={overview.coverage} />}

      {tab === 'overview' && <div className="mt-6 space-y-6">
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Metric label="Current portfolio value" value={money(value)} note={`Started with ${money(initial)}`} icon={WalletCards} tone="dark"/>
          <Metric label="Net return" value={pct(netReturn)} note={`${netPnl >= 0 ? 'Gain' : 'Loss'} ${money(Math.abs(netPnl))}`} icon={netPnl >= 0 ? TrendingUp : TrendingDown} tone={netPnl >= 0 ? 'positive' : 'negative'}/>
          <Metric label="Holdings at cost" value={money(current.invested)} note={`${holdings.length} open positions`} icon={CircleDollarSign}/>
          <Metric label="Available cash" value={money(current.cash)} note={`${(current.cash / initial * 100).toFixed(1)}% of starting capital`} icon={Banknote}/>
        </section>
        <section className="grid lg:grid-cols-[1.2fr_.8fr] gap-5">
          <div className="rounded-3xl border bg-white p-5 sm:p-6"><h2 className="text-lg font-black">Where the return comes from</h2><p className="mt-1 text-sm text-slate-500">Realized results are from closed trades. Unrealized results change with open holdings.</p><div className="mt-5 grid sm:grid-cols-2 gap-3"><Pnl label="Realized P&L" value={current.realized_pnl || 0} note={`${overview.stats?.wins || 0} profitable and ${overview.stats?.losses || 0} losing exits`}/><Pnl label="Unrealized P&L" value={current.unrealized_pnl || 0} note={`Across ${holdings.length} positions still open`}/></div><div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"><b className="text-slate-900">Current equation:</b> {money(current.invested)} holdings at cost + {money(current.unrealized_pnl)} open P&L + {money(current.cash)} cash = <b>{money(value)}</b>.</div></div>
          <div className="rounded-3xl border bg-white p-5 sm:p-6"><h2 className="text-lg font-black">Portfolio guardrails</h2><p className="mt-1 text-sm text-slate-500">Position-count targets used to spread exposure across company sizes.</p><div className="mt-5 space-y-4">{(['LARGE','MID','SMALL'] as const).map(cap => <Allocation key={cap} label={`${cap[0]}${cap.slice(1).toLowerCase()} cap`} actual={current.cap_alloc?.actual?.[cap] || 0} target={current.cap_alloc?.target?.[cap] || 0}/>)}</div><div className="mt-5 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-900"><ShieldCheck className="w-4 h-4 shrink-0"/> No sector may exceed {meta.sector_limit_pct || 20}% of portfolio value at entry.</div></div>
        </section>
        <section className="rounded-3xl border bg-white p-5 sm:p-6"><div className="flex justify-between gap-3"><div><h2 className="text-lg font-black">Latest recorded transactions</h2><p className="text-sm text-slate-500">Only executed model transactions appear here.</p></div><button onClick={() => setTab('activity')} className="text-xs font-bold text-emerald-700 flex items-center gap-1">View all <ArrowUpRight className="w-4 h-4"/></button></div><div className="mt-4 divide-y">{transactions.slice(0,5).map(t => <Transaction key={t.txn_id} item={t}/>)}{!transactions.length && <Empty text="No model transactions have been recorded yet."/>}</div></section>
      </div>}

      {tab === 'holdings' && <section className="mt-6 rounded-3xl border bg-white overflow-hidden"><div className="p-5 sm:p-6 border-b"><h2 className="text-xl font-black">Open holdings</h2><p className="mt-1 text-sm text-slate-500">Cost is the model’s average purchase price. Model price is from the last calculation, not a guaranteed live quote.</p></div><div className="divide-y md:hidden">{holdings.map((h:any) => <HoldingCard key={h.symbol} h={h}/>)}</div><div className="hidden md:block overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="text-left p-4">Stock</th><th className="text-right p-4">Quantity</th><th className="text-right p-4">Average cost</th><th className="text-right p-4">Model price</th><th className="text-right p-4">Current value</th><th className="text-right p-4">Open P&L</th><th className="text-left p-4">Classification</th></tr></thead><tbody>{holdings.map((h:any) => <HoldingRow key={h.symbol} h={h}/>)}</tbody></table></div>{!holdings.length && <Empty text="The model currently holds no open positions."/>}</section>}

      {tab === 'activity' && <div className="mt-6 space-y-4"><section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 flex gap-3"><ReceiptText className="w-5 h-5 shrink-0"/><p>This ledger shows model actions only: purchases, averaging transactions and exits. Days without a transaction are intentionally omitted.</p></section>{groupedTransactions.map(([date, items]) => { const open = expandedDate === date; const buys = items.filter(i => ['BUY','AVERAGE'].includes(i.txn_type)); return <section key={date} className="rounded-2xl border bg-white overflow-hidden"><button onClick={() => setExpandedDate(open ? null : date)} className="w-full p-4 sm:p-5 flex justify-between gap-4 text-left hover:bg-slate-50"><div><div className="font-black">{dateLabel(date)}</div><div className="mt-1 text-xs text-slate-500">{buys.length} purchases · {items.length - buys.length} exits · {items.length} total actions</div></div><ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${open ? 'rotate-180':''}`}/></button>{open && <div className="border-t px-4 sm:px-5 divide-y">{items.map(i => <Transaction key={i.txn_id} item={i} detailed/>)}</div>}</section>; })}{!groupedTransactions.length && <div className="rounded-3xl border bg-white"><Empty text="No transactions have been recorded."/></div>}</div>}

      {tab === 'methodology' && <div className="mt-6 grid lg:grid-cols-2 gap-5"><Rules title="How a stock enters" rules={[["1","Start with the defined universe","The engine scans the four MarketBeacon research baskets. It cannot add a stock from outside that universe."],["2","Pass the fundamental audit",`A company needs a fundamental score of at least ${meta.fund_threshold || 60}/100 and the required source data.`],["3","Wait for a strategy signal","A passing company is purchased only when an active strategy marks it inside its permitted buy zone."],["4","Apply risk limits",`The model checks position size, the ${meta.sector_limit_pct || 20}% sector cap, company-size allocation and available cash.`]]}/><Rules title="How a stock leaves or grows" rules={[["A","ABCD entries are conditional","The model may average only when the strategy produces a valid B, C or D signal. A falling price alone is not enough."],["B","Exits follow recorded targets","A position closes when its stored strategy target is reached. The ledger records price, quantity, P&L and reason."],["C","Cash remains visible","Sale proceeds return to cash. A later qualifying purchase may use it; reinvestment is never assumed without a transaction."],["D","No look-ahead data","Historical decisions use market information available on or before the calculation date."]]}/><section className="lg:col-span-2 rounded-3xl bg-slate-950 text-white p-6"><h2 className="text-xl font-black">What this page does and does not show</h2><div className="mt-4 grid sm:grid-cols-2 gap-4 text-sm text-slate-300"><p><b className="text-white">It shows:</b> a rules-based simulation, current holdings, recorded transactions, cash, P&L and calculation date.</p><p><b className="text-white">It does not show:</b> a managed customer account, guaranteed execution, taxes, brokerage, slippage or promised returns.</p></div></section></div>}

      <footer className="mt-8 rounded-2xl border bg-white p-4 flex gap-3 text-xs leading-relaxed text-slate-600"><ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0"/><p><b className="text-slate-900">Educational disclosure:</b> This is a simulated research portfolio based on predefined rules. It is not investment advice or evidence that displayed prices could be achieved in live trading. Past simulated performance does not predict future returns.</p></footer>
    </div></main>
  </>;
};

const Metric = ({label,value,note,icon:Icon,tone='plain'}:any) => { const style=tone==='dark'?'bg-slate-950 text-white border-slate-950':tone==='positive'?'bg-emerald-50 text-emerald-950 border-emerald-200':tone==='negative'?'bg-rose-50 text-rose-950 border-rose-200':'bg-white border-slate-200'; return <div className={`rounded-2xl border p-5 ${style}`}><div className="flex justify-between gap-3"><span className="text-xs font-bold uppercase opacity-70">{label}</span><Icon className="w-5 h-5 opacity-70"/></div><div className="mt-3 text-2xl font-black">{value}</div><div className="mt-1 text-xs opacity-70">{note}</div></div>; };
const Pnl = ({label,value,note}:any) => <div className="rounded-2xl border p-4"><div className="text-xs font-bold uppercase text-slate-500">{label}</div><div className={`mt-2 text-2xl font-black ${value>=0?'text-emerald-600':'text-rose-600'}`}>{money(value)}</div><div className="mt-1 text-xs text-slate-500">{note}</div></div>;
const Allocation = ({label,actual,target}:any) => <div><div className="flex justify-between text-sm"><b>{label}</b><span className="text-slate-500">{actual} of {target} positions</span></div><div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500" style={{width:`${target?Math.min(100,actual/target*100):0}%`}}/></div></div>;
const HoldingCard = ({h}:any) => <div className="p-5"><div className="flex justify-between gap-3"><div><Link to={`/analysis/${h.symbol}`} className="font-black text-lg hover:text-emerald-700">{h.symbol}</Link><div className="text-xs text-slate-500">Bought {dateLabel(h.entry_date)}</div></div><div className={`text-right font-black ${(h.unrealized_pnl||0)>=0?'text-emerald-600':'text-rose-600'}`}>{money(h.unrealized_pnl)}<div className="text-xs">{pct(h.unrealized_pct||0)}</div></div></div><div className="mt-4 grid grid-cols-3 gap-2 text-xs"><Small label="Quantity" value={h.quantity}/><Small label="Avg. cost" value={money(h.avg_cost,2)}/><Small label="Model price" value={money(h.cmp,2)}/></div><div className="mt-3 text-xs space-y-2"><p><b>Strategy:</b> {h.strategy || 'Not recorded'}</p><p><b>Target:</b> {h.target_price == null ? 'Not recorded' : money(h.target_price,2)}</p><p><b>Current baskets:</b> {h.current_baskets?.join(', ') || 'Not available'}</p></div></div>;
const HoldingRow = ({h}:any) => <tr className="border-t hover:bg-slate-50"><td className="p-4"><Link to={`/analysis/${h.symbol}`} className="font-black hover:text-emerald-700">{h.symbol}</Link><div className="text-xs text-slate-500">Bought {dateLabel(h.entry_date)}</div><div className="text-xs text-slate-600 mt-2">{h.strategy || 'Strategy not recorded'}<br/>Target {h.target_price == null ? 'not recorded' : money(h.target_price,2)}</div></td><td className="p-4 text-right">{h.quantity}</td><td className="p-4 text-right">{money(h.avg_cost,2)}</td><td className="p-4 text-right">{money(h.cmp,2)}</td><td className="p-4 text-right font-bold">{money(h.current_value)}</td><td className={`p-4 text-right font-bold ${(h.unrealized_pnl||0)>=0?'text-emerald-600':'text-rose-600'}`}>{money(h.unrealized_pnl)}<div className="text-xs">{pct(h.unrealized_pct||0)}</div></td><td className="p-4">{h.sector||'—'}<div className="text-xs text-slate-500">{h.cap_category||'—'} · Score {Math.round(h.fund_score||0)}</div><div className="text-xs text-slate-500 mt-2">Current baskets: {h.current_baskets?.join(', ') || 'Not available'}</div></td></tr>;
const Transaction = ({item,detailed=false}:any) => { const buy=['BUY','AVERAGE'].includes(item.txn_type); return <div className="py-4"><div className="flex justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><span className={`rounded-md px-2 py-1 text-[10px] font-black ${buy?'bg-blue-50 text-blue-700':'bg-emerald-50 text-emerald-700'}`}>{item.txn_type?.replaceAll('_',' ')}</span><Link to={`/analysis/${item.symbol}`} className="font-black hover:text-emerald-700">{item.symbol}</Link></div><div className="mt-1 text-xs text-slate-500">{dateLabel(item.date)} · {item.quantity} shares at {money(item.price,2)}</div><div className="mt-1 text-xs text-slate-600">{item.strategy || 'Strategy not recorded'} · Target {item.target_price == null ? 'not recorded' : money(item.target_price,2)}</div></div><div className="text-right"><div className="font-black">{money(buy?item.capital_deployed:item.capital_released)}</div>{item.pnl!=null&&<div className={`text-xs font-bold ${item.pnl>=0?'text-emerald-600':'text-rose-600'}`}>P&amp;L {money(item.pnl)}</div>}</div></div>{detailed && <TradeDetails trade={item}/>}</div>; };
const Rules = ({title,rules}:any) => <section className="rounded-3xl border bg-white p-6"><h2 className="text-xl font-black">{title}</h2><div className="mt-5 space-y-5">{rules.map(([n,t,x]:string[]) => <div key={n} className="flex gap-3"><div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-black shrink-0">{n}</div><div><h3 className="font-black">{t}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">{x}</p></div></div>)}</div></section>;
const Small = ({label,value}:any) => <div className="rounded-xl bg-slate-50 p-2"><div className="text-slate-400">{label}</div><div className="mt-1 font-bold truncate">{value}</div></div>;
const Empty = ({text}:{text:string}) => <div className="p-8 text-center text-sm text-slate-500">{text}</div>;
export default ModelPortfolio;
