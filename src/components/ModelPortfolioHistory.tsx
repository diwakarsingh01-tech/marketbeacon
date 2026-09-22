import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { Link } from 'react-router-dom';

const money = (value: number | null | undefined) => value == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
const date = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
const isExit = (t: any) => ['FULL_BOOK', 'PARTIAL_BOOK', 'STOP'].includes(t.txn_type);
const pnlClass = (value: number) => value < 0 ? 'text-rose-700' : 'text-emerald-700';

export function TradeDetails({ trade }: { trade: any }) {
  return <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs mt-3">
    <Detail label="Strategy" value={trade.strategy || trade.strategy_id || 'Not recorded'} />
    <Detail label="Target at transaction" value={money(trade.target_price)} />
    <Detail label="Recorded basket" value={trade.recorded_basket || trade.bucket || 'Not recorded historically'} />
    <Detail label="Current basket membership" value={trade.current_baskets?.join(', ') || 'Not available'} />
    <Detail label="Average cost" value={money(trade.avg_cost)} />
    <Detail label="Rule / reason" value={trade.reason || trade.exit_reason || 'Not recorded'} />
    {isExit(trade) && <><Detail label="First buy date" value={date(trade.entry_date)} /><Detail label="First buy price" value={money(trade.entry_price)} /><Detail label="Holding period" value={trade.holding_days == null ? 'Not recorded' : `${trade.holding_days} days`} /></>}
  </dl>;
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-slate-500">{label}</dt><dd className="mt-1 font-semibold break-words text-slate-900">{value}</dd></div>;
}

export function ClosedTrades({ transactions, selectedDate }: { transactions: any[]; selectedDate?: string }) {
  const [symbol, setSymbol] = useState('');
  const [strategy, setStrategy] = useState('');
  const [month, setMonth] = useState('');
  const exits = transactions.filter(isExit);
  const filtered = exits.filter(t => (!selectedDate || t.date === selectedDate) && t.symbol.toLowerCase().includes(symbol.toLowerCase()) && (!strategy || t.strategy_id === strategy) && (!month || t.date.startsWith(month)));
  const strategies = [...new Map(exits.map(t => [t.strategy_id, t.strategy])).entries()];
  const exportCsv = () => {
    const rows = [['Stock', 'Status', 'Strategy', 'Recorded basket', 'First buy date', 'First buy price', 'Average cost', 'Quantity sold', 'Target', 'Sell date', 'Sell price', 'Booked P&L', 'Return %', 'Holding days', 'Exit reason'], ...filtered.map(t => [t.symbol, t.txn_type, t.strategy, t.recorded_basket, t.entry_date, t.entry_price, t.avg_cost, t.quantity, t.target_price, t.date, t.price, t.pnl, t.pnl_pct, t.holding_days, t.exit_reason || t.reason])];
    const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/^[=+@\t\r]/, "'$&").replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'model-portfolio-booked-trades.csv'; link.click(); URL.revokeObjectURL(url);
  };
  return <section className="mt-6 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Closed / Booked Profit {selectedDate && <span className="text-sm font-normal">{date(selectedDate)}</span>}</h2><button onClick={exportCsv} title="Download booked trades CSV" aria-label="Download booked trades CSV" className="p-2 border rounded-lg bg-white"><Download size={18} /></button></div>
    <p className="text-sm text-slate-600 mt-2">{filtered.length} exits · Booked P&amp;L <b className={pnlClass(filtered.reduce((s, t) => s + (t.pnl || 0), 0))}>{money(filtered.reduce((s, t) => s + (t.pnl || 0), 0))}</b> · Before charges and taxes</p>
    <div className="flex flex-wrap gap-3 my-4">
      <label className="text-xs text-slate-600">Stock<input aria-label="Filter booked trades by stock" value={symbol} onChange={e => setSymbol(e.target.value)} className="block mt-1 p-2 border rounded-lg bg-white w-40" /></label>
      <label className="text-xs text-slate-600">Strategy<select aria-label="Filter booked trades by strategy" value={strategy} onChange={e => setStrategy(e.target.value)} className="block mt-1 p-2 border rounded-lg bg-white max-w-full"><option value="">All strategies</option>{strategies.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      {!selectedDate && <label className="text-xs text-slate-600">Sell month<select aria-label="Filter booked trades by month" value={month} onChange={e => setMonth(e.target.value)} className="block mt-1 p-2 border rounded-lg bg-white"><option value="">All months</option>{[...new Set(exits.map(t => t.date.slice(0, 7)))].sort().reverse().map(m => <option key={m}>{m}</option>)}</select></label>}
    </div>
    <div className="divide-y border-y bg-white">{filtered.map(t => <article key={t.id} className="p-4 sm:p-5">
      <div className="flex flex-wrap justify-between gap-3"><div><Link to={`/analysis/${t.symbol}`} className="font-bold text-lg">{t.symbol}</Link><span className="ml-3 text-xs text-slate-600">{t.txn_type === 'PARTIAL_BOOK' ? 'Partial booking' : 'Closed'}</span></div><strong className={pnlClass(t.pnl || 0)}>{money(t.pnl)}{t.pnl_pct != null && <span className="ml-2 text-xs">({t.pnl_pct.toFixed(2)}%)</span>}</strong></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-sm"><Detail label="Bought" value={`${date(t.entry_date)} at ${money(t.entry_price)}`} /><Detail label="Sold" value={`${date(t.date)} at ${money(t.price)}`} /><Detail label="Quantity sold" value={t.quantity} /><Detail label="Exit reason" value={t.exit_reason?.replaceAll('_', ' ') || t.reason || 'Not recorded'} /></div>
      <TradeDetails trade={t} />
      <details className="mt-4 text-xs"><summary className="cursor-pointer font-semibold text-blue-700">Purchase and averaging history ({t.entries?.length || 0})</summary><div className="mt-2 space-y-2">{t.entries?.length ? t.entries.map((entry: any, i: number) => <p key={`${entry.txn_id}-${i}`}>{date(entry.date)} · {entry.txn_type} · {entry.quantity} shares at {money(entry.price)} · Target {money(entry.target_price)}</p>) : <p>Purchase history unavailable for this exit.</p>}</div></details>
    </article>)}{!filtered.length && <p className="p-6 text-sm text-slate-500">No booked trades for this selection.</p>}</div>
  </section>;
}

export function ProfitCalendar({ transactions, startDate, lastCalculation }: { transactions: any[]; startDate: string; lastCalculation?: string }) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [month, setMonth] = useState((lastCalculation || today).slice(0, 7));
  const [selected, setSelected] = useState<string | undefined>();
  const exits = transactions.filter(isExit);
  const daily = useMemo(() => {
    const values: Record<string, { pnl: number; count: number }> = {};
    transactions.filter(isExit).forEach(t => { const day = values[t.date] ||= { pnl: 0, count: 0 }; day.pnl += t.pnl || 0; day.count++; });
    return values;
  }, [transactions]);
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const monthly = exits.filter(t => t.date.startsWith(month));
  const total = monthly.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const move = (delta: number) => { setMonth(new Date(Date.UTC(year, monthNumber - 1 + delta, 1)).toISOString().slice(0, 7)); setSelected(undefined); };
  const monthLabel = new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return <section className="mt-6">
    <div className="flex flex-wrap justify-between items-center gap-4"><h2 className="text-xl font-bold">Profit Booking Calendar</h2><div className="flex items-center gap-2"><button aria-label="Previous month" title="Previous month" disabled={month <= startDate.slice(0, 7)} onClick={() => move(-1)} className="p-2 border rounded-lg disabled:opacity-30"><ChevronLeft size={18}/></button><span className="w-36 text-center text-sm font-semibold">{monthLabel}</span><button aria-label="Next month" title="Next month" disabled={month >= today.slice(0, 7)} onClick={() => move(1)} className="p-2 border rounded-lg disabled:opacity-30"><ChevronRight size={18}/></button></div></div>
    <div className="mt-4 mb-5 flex flex-wrap gap-6 text-sm"><span>Booked P&amp;L <strong className={pnlClass(total)}>{money(total)}</strong></span><span>{monthly.length} exits</span><span>{Object.entries(daily).filter(([d, v]) => d.startsWith(month) && v.pnl > 0).length} profitable days</span><span>{Object.entries(daily).filter(([d, v]) => d.startsWith(month) && v.pnl < 0).length} loss days</span></div>
    <div className="grid grid-cols-7 gap-1 sm:gap-2">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div key={d} className="text-center text-xs text-slate-500 py-2">{d}</div>)}{Array.from({ length: offset }, (_, i) => <div key={`blank-${i}`} />)}{Array.from({ length: days }, (_, i) => {
      const day = `${month}-${String(i + 1).padStart(2, '0')}`;
      const value = daily[day]; const available = day >= startDate && !!lastCalculation && day <= lastCalculation;
      return <button key={day} disabled={!available} onClick={() => setSelected(day)} aria-label={`${date(day)}: ${value ? `${money(value.pnl)} booked, ${value.count} exits` : available ? 'No bookings' : 'No calculation'}`} aria-pressed={selected === day} className={`min-w-0 min-h-20 sm:min-h-24 p-1 sm:p-3 border rounded-md text-left ${selected === day ? 'ring-2 ring-blue-600' : ''} ${value ? value.pnl < 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200'} disabled:opacity-40`}><span className="block text-xs text-slate-600">{i + 1}</span><span className={`block mt-2 text-[10px] sm:text-sm font-bold break-words ${pnlClass(value?.pnl || 0)}`}>{value ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value.pnl) : available ? '0' : '—'}</span>{value && <span className="block text-[9px] sm:text-xs text-slate-500">{value.count} exits</span>}</button>;
    })}</div>
    <p className="mt-3 text-xs text-slate-500">Daily amounts in INR · Realized P&amp;L only · Before charges and taxes · Calculated through {date(lastCalculation)}</p>
    {selected && <ClosedTrades key={selected} transactions={transactions} selectedDate={selected} />}
  </section>;
}

export function PortfolioCoverage({ coverage }: { coverage: any }) {
  if (!coverage) return <p className="mt-6 text-slate-500">Strategy coverage is temporarily unavailable.</p>;
  return <section className="mt-6 space-y-5"><h2 className="text-xl font-bold">Strategies &amp; Baskets</h2><p className="text-sm text-slate-600">{coverage.strategies.filter((s: any) => s.enabled).length} active strategies · {coverage.baskets.length} baskets. An active strategy needs a qualifying signal and available capital to produce a purchase.</p>
    <div className="overflow-x-auto border-y bg-white"><table className="w-full min-w-[700px] text-sm text-left"><thead className="bg-slate-100"><tr>{['Strategy', 'Scan status', 'Eligible baskets', 'Stocks', 'Purchases', 'Open', 'Booked exits'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{coverage.strategies.map((s: any) => <tr key={s.id} className="border-t"><td className="p-3 font-semibold">{s.name}</td><td className="p-3">{s.enabled ? 'Active' : 'Disabled'}</td><td className="p-3 text-xs">{s.baskets.join(', ')}</td><td className="p-3">{s.universe_count}</td><td className="p-3">{s.purchases}</td><td className="p-3">{s.open_positions}</td><td className="p-3">{s.booked_exits}</td></tr>)}</tbody></table></div>
    <div className="divide-y border-y bg-white">{coverage.baskets.map((b: any) => <div key={b.name} className="p-4 flex flex-wrap justify-between gap-2 text-sm"><strong>{b.name}</strong><span>{b.universe_count} stocks · {b.enabled_strategies} strategies · {b.open_positions} open positions · {b.purchases} historical purchases</span></div>)}</div>
    <p className="text-xs text-slate-600">Basket counts use current membership and can overlap. They are not historical basket attribution. {coverage.historical_unrecorded_baskets} historical purchases have no recorded basket; {coverage.historical_outside_current_mapping} fall outside today's strategy/basket mapping. Historical trades remain unchanged. Future entries enforce the eligible basket mapping.</p>
  </section>;
}
