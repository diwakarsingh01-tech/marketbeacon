import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Filter, Search, ShieldCheck } from 'lucide-react';
import SEO from '../components/SEO';
import { BreadcrumbSchema } from '../components/StructuredData';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import { BASKETS } from '../data/stocks';
import { getApiUrl, safeJsonParse } from '../lib/api-utils';
import { formatDateISO, formatINR } from '../lib/formatters';

interface DirectoryItem {
  symbol: string;
  sector?: string;
  basket?: string;
  capBucket?: string | null;
  score?: number | null;
  price?: number | null;
  risk?: string | null;
  lastUpdated?: string | null;
}

const PAGE_SIZE = 50;
const API_URL = getApiUrl();

const LOCAL_UNIVERSE: DirectoryItem[] = (() => {
  const seen = new Map<string, DirectoryItem>();
  for (const [basket, syms] of Object.entries(BASKETS)) {
    for (const sym of syms) {
      if (!seen.has(sym)) {
        seen.set(sym, { symbol: sym, basket, sector: 'NSE Equity' });
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.symbol.localeCompare(b.symbol));
})();

const AnalysisDirectoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const sector = searchParams.get('sector') || '';
  const basket = searchParams.get('basket') || '';
  const [query, setQuery] = useState(searchParams.get('q') || '');

  const [items, setItems] = useState<DirectoryItem[]>([]);
  const [total, setTotal] = useState<number>(LOCAL_UNIVERSE.length);
  const [totalPages, setTotalPages] = useState<number>(Math.max(1, Math.ceil(LOCAL_UNIVERSE.length / PAGE_SIZE)));
  const [sectors, setSectors] = useState<string[]>([]);
  const [baskets, setBaskets] = useState<string[]>(Object.keys(BASKETS));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (sector) params.set('sector', sector);
    if (basket) params.set('basket', basket);

    fetch(`${API_URL}/api/public/analysis?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Directory API unavailable');
        return safeJsonParse(res);
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : null;
        if (!list) throw new Error('Invalid directory payload');
        setItems(list);
        const totalCount = Number(data?.total ?? list.length);
        setTotal(totalCount);
        setTotalPages(Math.max(1, Number(data?.totalPages ?? Math.ceil(totalCount / PAGE_SIZE))));
        if (Array.isArray(data?.sectors) && data.sectors.length) setSectors(data.sectors);
        if (Array.isArray(data?.baskets) && data.baskets.length) setBaskets(data.baskets);
      })
      .catch(() => {
        if (!active) return;
        const filtered = LOCAL_UNIVERSE.filter(item => (!basket || item.basket === basket));
        const start = (page - 1) * PAGE_SIZE;
        setItems(filtered.slice(start, start + PAGE_SIZE));
        setTotal(filtered.length);
        setTotalPages(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [page, sector, basket]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return items;
    return items.filter(item =>
      item.symbol.includes(q) || (item.sector || '').toUpperCase().includes(q),
    );
  }, [items, query]);

  const buildPageHref = (targetPage: number, nextSector = sector, nextBasket = basket) => {
    const p = new URLSearchParams();
    if (targetPage > 1) p.set('page', String(targetPage));
    if (nextSector) p.set('sector', nextSector);
    if (nextBasket) p.set('basket', nextBasket);
    const qs = p.toString();
    return qs ? `/analysis/?${qs}` : '/analysis/';
  };

  const updateFilters = (nextSector: string, nextBasket: string) => {
    const p = new URLSearchParams();
    if (nextSector) p.set('sector', nextSector);
    if (nextBasket) p.set('basket', nextBasket);
    setSearchParams(p);
  };

  const pageNumbers = useMemo(() => {
    const nums: number[] = [];
    for (let i = 1; i <= totalPages; i += 1) nums.push(i);
    return nums;
  }, [totalPages]);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <SEO
        title={page > 1 ? `NSE Stock Research Directory (Page ${page})` : 'NSE Stock Research Directory'}
        description="Browse rules-based fundamental audit scores, risk classifications, and ABCD reference reports across MarketBeacon Pro's NSE stock directory."
        url={page > 1 ? `/analysis/?page=${page}` : '/analysis/'}
      />
      <BreadcrumbSchema items={[{ label: 'Home', href: '/' }, { label: 'Stock Directory', href: '/analysis/' }]} />

      <div className="mx-auto max-w-7xl px-4 py-8 pb-16 sm:px-6 lg:px-8 space-y-6">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Stock Directory' }]} />

        <header className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
                <ShieldCheck className="h-4 w-4" />
                <span>{total} Audited NSE Equities · Page {page} of {totalPages}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">NSE Stock Research Directory</h1>
              <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                Explore public 100-point fundamental audit reports, ownership context, peer benchmarks, and strategy conditions. Educational research only.
              </p>
            </div>
            <Link
              to="/check"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-bold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] transition-colors"
            >
              <Search className="h-4 w-4" />
              <span>Quick Stock Search</span>
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="dir-filter-symbol" className="block text-xs font-bold text-[var(--muted-foreground)] mb-1.5">Filter current page</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-foreground)]" />
                <input
                  id="dir-filter-symbol"
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Filter by symbol or sector..."
                  className="w-full min-h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--placeholder)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dir-filter-basket" className="block text-xs font-bold text-[var(--muted-foreground)] mb-1.5">Research basket</label>
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-foreground)] pointer-events-none" />
                <select
                  id="dir-filter-basket"
                  value={basket}
                  onChange={e => updateFilters(sector, e.target.value)}
                  className="w-full min-h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm font-semibold text-[var(--foreground)]"
                >
                  <option value="">All baskets</option>
                  {baskets.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="dir-filter-sector" className="block text-xs font-bold text-[var(--muted-foreground)] mb-1.5">Sector</label>
              <select
                id="dir-filter-sector"
                value={sector}
                onChange={e => updateFilters(e.target.value, basket)}
                className="w-full min-h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-semibold text-[var(--foreground)]"
              >
                <option value="">All sectors</option>
                {sectors.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </header>

        <section aria-label="Stock directory table">
          {loading ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center text-sm text-[var(--muted-foreground)]">
              Loading stock directory…
            </div>
          ) : (
            <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="directory-table-caption">
              <table className="audit-table">
                <caption id="directory-table-caption" className="sr-only">
                  Paginated NSE stock research directory showing symbol, sector, basket, audit score, price, risk, and calculation date
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Symbol</th>
                    <th scope="col">Sector</th>
                    <th scope="col">Basket</th>
                    <th scope="col">Audit Score</th>
                    <th scope="col">Last Price</th>
                    <th scope="col">Risk</th>
                    <th scope="col">Updated</th>
                    <th scope="col">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map(item => (
                    <tr key={item.symbol}>
                      <th scope="row">
                        <Link to={`/analysis/${encodeURIComponent(item.symbol)}/`} className="font-black text-[var(--primary)] hover:underline">
                          {item.symbol}
                        </Link>
                      </th>
                      <td data-label="Sector" className="text-[var(--muted-foreground)]">{item.sector || 'NSE Equity'}</td>
                      <td data-label="Basket">{item.basket || item.capBucket || '—'}</td>
                      <td data-label="Audit Score" className="font-bold">
                        {item.score != null && Number.isFinite(Number(item.score)) ? `${Math.round(Number(item.score))}/100` : 'View report'}
                      </td>
                      <td data-label="Last Price">{item.price != null ? formatINR(item.price) : 'View report'}</td>
                      <td data-label="Risk">{item.risk || '—'}</td>
                      <td data-label="Updated" className="text-xs text-[var(--muted-foreground)]">
                        {item.lastUpdated ? formatDateISO(item.lastUpdated) : '—'}
                      </td>
                      <td data-label="Report">
                        <Link
                          to={`/analysis/${encodeURIComponent(item.symbol)}/`}
                          className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-[var(--primary)] hover:underline"
                        >
                          <span>Open audit</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {visibleItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-[var(--muted-foreground)]">
                        No symbols match your current filter. <button type="button" onClick={() => { setQuery(''); updateFilters('', ''); }} className="underline font-bold text-[var(--primary)] ml-1">Reset filters</button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {totalPages > 1 && (
          <nav aria-label="Directory pagination" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
            <div className="text-xs font-semibold text-[var(--muted-foreground)]">
              Showing page {page} of {totalPages} ({total} symbols)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {page > 1 && (
                <Link
                  to={buildPageHref(page - 1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-bold text-[var(--foreground)] hover:border-[var(--primary)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </Link>
              )}
              {pageNumbers.map(num => (
                <Link
                  key={num}
                  to={buildPageHref(num)}
                  aria-current={num === page ? 'page' : undefined}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors ${
                    num === page
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[var(--primary)]'
                  }`}
                >
                  {num}
                </Link>
              ))}
              {page < totalPages && (
                <Link
                  to={buildPageHref(page + 1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-bold text-[var(--foreground)] hover:border-[var(--primary)]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};

export default AnalysisDirectoryPage;
