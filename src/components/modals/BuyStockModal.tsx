import React, { useEffect, useState } from 'react';
import { X, BookOpen, Briefcase, Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { authFetch } from '../../lib/authFetch';
import { safeJsonParse } from '../../lib/api-utils';
import { STRATEGIES } from '../../data/stocks';

export interface BuyStockPrefill {
  symbol: string;
  currentPrice?: number;
  strategy?: string;
  tranche?: string;
  target?: number;
  stopLoss?: number;
}

interface BuyStockModalProps {
  prefill: BuyStockPrefill | null;
  onClose: () => void;
}

interface UserPortfolio {
  id: number;
  name: string;
}

const inputCls =
  'w-full bg-[var(--bg-primary)] border-2 border-[var(--border-primary)] rounded-xl px-4 py-2.5 text-sm font-bold focus:border-[#00d09c] transition-all outline-none text-[var(--text-primary)]';
const labelCls =
  'text-[10px] font-bold text-[var(--text-tertiary)] uppercase tracking-wider ml-1 mb-1 block';

const BuyStockModal: React.FC<BuyStockModalProps> = ({ prefill, onClose }) => {
  const [toJournal, setToJournal] = useState(true);
  const [toPortfolio, setToPortfolio] = useState(true);
  const [portfolios, setPortfolios] = useState<UserPortfolio[]>([]);
  const [portfolioId, setPortfolioId] = useState<string>('');
  const [newPfName, setNewPfName] = useState('My Holdings');
  const [newPfCapital, setNewPfCapital] = useState('100000');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [stopLoss, setStopLoss] = useState('');
  const [target, setTarget] = useState('');
  const [strategy, setStrategy] = useState(STRATEGIES[0]?.name || '');
  const [tranche, setTranche] = useState('A');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.currentPrice) setPrice(String(prefill.currentPrice));
    if (prefill.strategy) {
      const match = STRATEGIES.find(
        (s) => s.name === prefill.strategy || s.id === prefill.strategy
      );
      setStrategy(match ? match.name : prefill.strategy);
    }
    if (prefill.tranche && /^[A-D]$/.test(prefill.tranche)) setTranche(prefill.tranche);
    if (prefill.target) setTarget(String(prefill.target));
    if (prefill.stopLoss) setStopLoss(String(prefill.stopLoss));
    setQty('1');
    setNotes('');
    setToJournal(true);
    setToPortfolio(true);
  }, [prefill]);

  useEffect(() => {
    if (!prefill) return;
    (async () => {
      try {
        const res = await authFetch('/api/portfolios');
        const data = (await safeJsonParse(res)) as any;
        const list: UserPortfolio[] = Array.isArray(data) ? data : [];
        setPortfolios(list);
        if (list.length > 0) setPortfolioId(String(list[0].id));
      } catch (e) {
        console.error('Failed to load portfolios', e);
      }
    })();
  }, [prefill]);

  if (!prefill) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toJournal && !toPortfolio) {
      toast.error('Choose Journal, Portfolio, or both.');
      return;
    }
    const qtyNum = parseInt(qty);
    const priceNum = parseFloat(price);
    if (!qtyNum || qtyNum <= 0 || !priceNum || priceNum <= 0) {
      toast.error('Enter a valid quantity and buy price.');
      return;
    }
    setSaving(true);
    try {
      let pfId = portfolioId;
      if (toPortfolio && !pfId) {
        const cap = parseFloat(newPfCapital) || 0;
        if (!newPfName.trim() || cap <= 0) {
          toast.error('Enter a portfolio name and capital.');
          setSaving(false);
          return;
        }
        const res = await authFetch('/api/portfolios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newPfName.trim(), total_capital: cap, stocks_json: '[]' }),
        });
        const data = (await safeJsonParse(res)) as any;
        if (!res.ok || data?.error) throw new Error(data?.error || 'Failed to create portfolio');
        const listRes = await authFetch('/api/portfolios');
        const list = (await safeJsonParse(listRes)) as any;
        pfId = String(Array.isArray(list) && list.length > 0 ? list[0].id : '');
        if (!pfId) throw new Error('Portfolio created but could not be selected');
      }
      if (toJournal) {
        const res = await authFetch('/api/trades', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symbol: prefill.symbol,
            entry_date: date,
            entry_price: priceNum,
            quantity: qtyNum,
            strategy,
            target_price: target ? parseFloat(target) : priceNum * 1.25,
            stop_loss: stopLoss ? parseFloat(stopLoss) : undefined,
            notes,
            level: tranche,
          }),
        });
        const data = (await safeJsonParse(res)) as any;
        if (!res.ok || data?.error) throw new Error(data?.error || 'Failed to save journal entry');
      }
      if (toPortfolio) {
        const res = await authFetch(`/api/portfolios/${pfId}/positions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symbol: prefill.symbol,
            qty: qtyNum,
            buy_price: priceNum,
            buy_date: date,
            stop_loss: stopLoss ? parseFloat(stopLoss) : null,
            target: target ? parseFloat(target) : null,
            strategy,
            tranche,
            notes,
          }),
        });
        const data = (await safeJsonParse(res)) as any;
        if (!res.ok || data?.error) throw new Error(data?.error || 'Failed to add to portfolio');
      }
      const dest =
        toJournal && toPortfolio ? 'Journal + Portfolio' : toJournal ? 'Journal' : 'Portfolio';
      toast.success(`${prefill.symbol} × ${qtyNum} saved to ${dest}`, {
        action: { label: 'View', onClick: () => (window.location.href = toJournal ? '/trades' : '/dashboard') },
      });
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overscroll-contain"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      tabIndex={-1}
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">
            Buy {prefill.symbol}
            {prefill.currentPrice ? (
              <span className="ml-2 text-emerald-400 font-mono">₹{prefill.currentPrice.toLocaleString('en-IN')}</span>
            ) : null}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => setToJournal((v) => !v)}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border-2 transition-all ${
              toJournal ? 'border-[#00d09c] bg-[#00d09c]/10 text-[#00d09c]' : 'border-[var(--border-primary)] text-[var(--text-muted)]'
            }`}
          >
            {toJournal && <Check className="h-3.5 w-3.5" />}
            <BookOpen className="h-3.5 w-3.5" /> Journal
          </button>
          <button
            type="button"
            onClick={() => setToPortfolio((v) => !v)}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border-2 transition-all ${
              toPortfolio ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-[var(--border-primary)] text-[var(--text-muted)]'
            }`}
          >
            {toPortfolio && <Check className="h-3.5 w-3.5" />}
            <Briefcase className="h-3.5 w-3.5" /> Portfolio
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Qty</label>
              <input type="number" min="1" step="1" required value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Buy Price ₹</label>
              <input type="number" min="0" step="0.05" required value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Date</label>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Stop Loss ₹ (optional)</label>
              <input type="number" min="0" step="0.05" value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Target ₹ (optional)</label>
              <input type="number" min="0" step="0.05" value={target} onChange={(e) => setTarget(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Strategy</label>
              <select value={strategy} onChange={(e) => setStrategy(e.target.value)} className={inputCls}>
                {STRATEGIES.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tranche</label>
              <select value={tranche} onChange={(e) => setTranche(e.target.value)} className={inputCls}>
                {['A', 'B', 'C', 'D'].map((t) => (
                  <option key={t} value={t}>Tranche {t}</option>
                ))}
              </select>
            </div>
          </div>

          {toPortfolio && (
            <div>
              <label className={labelCls}>Portfolio</label>
              {portfolios.length > 0 ? (
                <select value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)} className={inputCls}>
                  {portfolios.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.name}</option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <input value={newPfName} onChange={(e) => setNewPfName(e.target.value)} placeholder="Portfolio name" className={inputCls} />
                  <input type="number" min="1" value={newPfCapital} onChange={(e) => setNewPfCapital(e.target.value)} placeholder="Capital ₹" className={inputCls} />
                </div>
              )}
            </div>
          )}

          <div>
            <label className={labelCls}>Notes (optional)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Why this buy…" className={`${inputCls} resize-none`} />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 bg-gradient-to-r from-[#00d09c] to-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-[0.15em] shadow-lg shadow-[#00d09c]/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {saving ? 'Saving…' : `Confirm Buy ${prefill.symbol}`}
          </button>
        </form>
      </div>
    </div>
  );
};

export default BuyStockModal;

/** Self-contained Buy trigger: renders the button + modal. Drop anywhere with a prefill. */
export const BuyTriggerButton: React.FC<{
  prefill: BuyStockPrefill;
  variant?: 'icon' | 'full';
  className?: string;
}> = ({ prefill, variant = 'icon', className = '' }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === 'full' ? (
        <button
          onClick={() => setOpen(true)}
          className={`w-full py-3.5 bg-gradient-to-r from-[#00d09c] to-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-[0.15em] shadow-lg shadow-[#00d09c]/20 transition-all active:scale-95 flex items-center justify-center gap-2 ${className}`}
        >
          <Plus className="h-4 w-4" /> Buy {prefill.symbol}
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          title={`Buy ${prefill.symbol}`}
          className={`p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all inline-flex items-center ${className}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
      {open && <BuyStockModal prefill={prefill} onClose={() => setOpen(false)} />}
    </>
  );
};
