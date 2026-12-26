import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Check, ChevronRight, CircleHelp, LoaderCircle, Search, ShieldCheck, SlidersHorizontal, Sparkles, Target } from 'lucide-react';
import SEO from '../components/SEO';
import { BASKETS } from '../data/stocks';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { formatINR } from '../lib/formatters';
import type { StockSearchResult } from '../types';

const ALL_STOCKS = Array.from(new Set(Object.values(BASKETS).flat())).sort();
const API_URL = getApiUrl();
const POPULAR = ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'SBIN'];
const cleanSymbol = (value: string) => value.trim().toUpperCase().replace(/\.(NS|BO)$/i, '');

const PublicStockCheck: React.FC = () => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<StockSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [message, setMessage] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requestRef = useRef<AbortController | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('symbol') || params.get('s');
    if (requested?.trim()) navigate(`/analysis/${cleanSymbol(requested)}/`, { replace: true });
  }, [navigate]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestRef.current?.abort();
  }, []);

  const searchStocks = (value: string) => {
    setQuery(value.toUpperCase());
    setMessage('');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestRef.current?.abort();
    if (value.trim().length < 2) {
      setSuggestions([]); setIsOpen(false); setIsSearching(false); return;
    }
    setIsSearching(true); setIsOpen(true);
    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController(); requestRef.current = controller;
      try {
        const timer = window.setTimeout(() => controller.abort(), 5000);
        const response = await fetch(`${API_URL}/api/search/stock?q=${encodeURIComponent(value.trim())}`, { signal: controller.signal });
        window.clearTimeout(timer);
        const data = await safeJsonParse(response);
        const remote = response.ok && Array.isArray(data?.results) ? data.results.slice(0, 7) : [];
        const local = ALL_STOCKS.filter(stock => stock.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 7);
        const results = remote.length ? remote : local.map(stock => ({ symbol: stock, baskets: [], strategies: [], price: 0, change: 0, peMedians: {} }));
        setSuggestions(results); setSelectedIndex(0);
        setMessage(results.length ? '' : 'No matching symbol found. Check the spelling or enter a valid NSE/BSE symbol.');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          const local = ALL_STOCKS.filter(stock => stock.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 7);
          setSuggestions(local.map(stock => ({ symbol: stock, baskets: [], strategies: [], price: 0, change: 0, peMedians: {} })));
          setMessage(local.length ? '' : 'Search is taking longer than expected. Enter the exact symbol to continue.');
        }
      } finally { if (!controller.signal.aborted) setIsSearching(false); }
    }, 220);
  };

  const openAnalysis = (value = query) => {
    const symbol = cleanSymbol(value);
    if (!symbol) { setMessage('Enter a stock name or symbol first.'); return; }
    setQuery(symbol); setIsOpen(false); navigate(`/analysis/${encodeURIComponent(symbol)}/`);
  };

  const submitSearch = () => {
    if (isOpen && suggestions[selectedIndex]) openAnalysis(suggestions[selectedIndex].symbol);
    else openAnalysis();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setIsOpen(false); return; }
    if (!isOpen || !suggestions.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setSelectedIndex(i => (i + 1) % suggestions.length); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setSelectedIndex(i => (i - 1 + suggestions.length) % suggestions.length); }
    if (event.key === 'Enter' && suggestions[selectedIndex]) { event.preventDefault(); openAnalysis(suggestions[selectedIndex].symbol); }
  };

  return <div className="bg-[var(--background)] text-[var(--foreground)]">
    <SEO title="Free Indian Stock Check" description="Search an NSE or BSE stock and review its fundamentals, ownership, strategy status, risk checks and research levels in one clear report." url="/check" />
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--card)]">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(16,185,129,.13),transparent_26%),radial-gradient(circle_at_88%_30%,rgba(59,130,246,.10),transparent_24%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:px-8 lg:py-20">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-3 py-1.5 text-xs font-bold text-[var(--primary)]"><Sparkles className="h-3.5 w-3.5" /> Free stock research</div>
          <h1 className="mt-5 max-w-2xl text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">Understand a stock before you act.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[var(--muted-foreground)] sm:text-lg">Search by company name or NSE/BSE symbol. See the important fundamentals, ownership data, strategy status and risk checks in one readable report.</p>

          <div ref={searchRef} className="relative mt-8 max-w-2xl">
            <form onSubmit={event => { event.preventDefault(); submitSearch(); }}>
              <label htmlFor="stock-check-search" className="mb-2 block text-sm font-bold text-[var(--foreground)]">Which stock do you want to check?</label>
              <div className="flex items-center rounded-2xl border border-[var(--border)] bg-[var(--background)] p-2 shadow-lg focus-within:border-[var(--primary)]">
                {isSearching ? <LoaderCircle className="ml-2 h-5 w-5 shrink-0 animate-spin text-[var(--primary)]" /> : <Search className="ml-2 h-5 w-5 shrink-0 text-[var(--muted-foreground)]" />}
                <input id="stock-check-search" value={query} onChange={e => searchStocks(e.target.value)} onFocus={() => query.trim().length >= 2 && setIsOpen(true)} onKeyDown={handleKeyDown} placeholder="Try RELIANCE, Infosys or HDFCBANK" autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={isOpen} aria-controls="stock-check-results" aria-activedescendant={isOpen && suggestions[selectedIndex] ? `stock-option-${selectedIndex}` : undefined} className="min-w-0 min-h-11 flex-1 border-0 bg-transparent px-3 py-2 text-base font-semibold uppercase text-[var(--foreground)] outline-none placeholder:normal-case placeholder:font-normal placeholder:text-[var(--placeholder)] sm:text-lg" />
                <button type="submit" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-bold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] sm:px-6"><span className="hidden sm:inline">View stock report</span><span className="sm:hidden">Check</span><ArrowRight className="h-4 w-4" /></button>
              </div>
            </form>
            {isOpen && (isSearching || suggestions.length > 0 || message) && <div id="stock-check-results" role="listbox" className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-left shadow-2xl">
              {isSearching && !suggestions.length && <div className="flex items-center gap-2 px-4 py-4 text-sm text-[var(--muted-foreground)]"><LoaderCircle className="h-4 w-4 animate-spin" /> Searching listed stocks…</div>}
              {suggestions.map((item, index) => <button id={`stock-option-${index}`} role="option" aria-selected={index === selectedIndex} key={`${item.symbol}-${index}`} type="button" onMouseEnter={() => setSelectedIndex(index)} onClick={() => openAnalysis(item.symbol)} className={`flex w-full min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-left transition ${index === selectedIndex ? 'bg-[var(--secondary)] text-[var(--primary)]' : 'hover:bg-[var(--secondary)]'}`}><span><b className="block text-sm text-[var(--foreground)]">{item.symbol}</b>{item.baskets?.[0] && <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">{item.baskets[0]}</span>}</span><span className="flex items-center gap-3 text-xs font-semibold text-[var(--muted-foreground)]">{item.price > 0 && formatINR(item.price)}<ChevronRight className="h-4 w-4" /></span></button>)}
              {message && !isSearching && !suggestions.length && <div className="px-4 py-4 text-sm leading-6 text-[var(--muted-foreground)]">{message}</div>}
            </div>}
            <p aria-live="polite" className={`mt-2 min-h-5 text-sm ${message ? 'text-[var(--warning)]' : 'text-[var(--muted-foreground)]'}`}>{message}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs font-semibold text-[var(--muted-foreground)]">Popular:</span>{POPULAR.map(stock => <button key={stock} type="button" onClick={() => openAnalysis(stock)} className="min-h-11 rounded-full border border-[var(--border)] bg-[var(--background)] px-3.5 py-1.5 text-xs font-bold text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]">{stock}</button>)}<Link to="/analysis/" className="min-h-11 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-3.5 py-1.5 text-xs font-bold text-[var(--primary)] hover:border-[var(--primary)]">Browse full directory →</Link></div>
        </div>

        <div className="rounded-[2rem] border border-slate-800 bg-slate-950 p-5 text-white shadow-2xl sm:p-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-5"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">Your report explains</p><h2 className="mt-2 text-2xl font-black">One stock. One clear view.</h2></div><BarChart3 className="h-9 w-9 text-emerald-400" /></div>
          <div className="mt-5 space-y-3">
            {[[ShieldCheck, 'Business quality', 'Profitability, debt and operating strength.'], [SlidersHorizontal, 'Valuation context', 'Key ratios shown with context, not as isolated numbers.'], [Target, 'Strategy and levels', 'Active setup status and research levels in plain language.']].map(([Icon, title, body]) => { const RowIcon = Icon as React.ElementType; return <div key={String(title)} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.06] p-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15"><RowIcon className="h-5 w-5 text-emerald-300" /></span><div><h3 className="font-bold">{String(title)}</h3><p className="mt-1 text-sm leading-6 text-slate-300">{String(body)}</p></div></div>; })}
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-2xl bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-100"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" />The report supports research decisions. It is educational information, not a buy or sell recommendation.</div>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid gap-5 md:grid-cols-3">{[['1', 'Search the company', 'Use the stock name or exchange symbol. Suggestions help you pick the correct listed company.'], ['2', 'Read the evidence', 'Review the score with fundamentals, ownership, valuation and strategy conditions.'], ['3', 'Decide your next step', 'Open charts or deeper tools only when needed. No forced sign-up to start checking.']].map(([step, title, body]) => <article key={step} className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--secondary)] text-sm font-black text-[var(--primary)]">{step}</span><h2 className="mt-5 text-lg font-black">{title}</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">{body}</p></article>)}</div>
      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] px-5 py-4 text-sm text-[var(--muted-foreground)] sm:flex-row sm:items-center sm:justify-between"><span className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--primary)]" />Covers Indian equities available in the MarketBeacon research universe.</span><span>Data availability and calculation dates appear inside each report.</span></div>
    </section>
  </div>;
};

export default PublicStockCheck;
