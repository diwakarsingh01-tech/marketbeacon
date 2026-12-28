import { useEffect, useState } from 'react';
import { ArrowUpRight, Info, Newspaper } from 'lucide-react';
import { getApiUrl } from '../../lib/api-utils';

interface NewsItem {
  title: string;
  url: string;
  source: string;
  category: string;
  publishedAt: string | null;
}
interface NewsPayload {
  items: NewsItem[];
  fetchedAt: string;
  stale: boolean;
  disclaimer: string;
}

const DISCLAIMER = 'Educational Research Only. News is provided for information and does not constitute investment advice.';
const REFRESH_MS = 15 * 60 * 1000;
const ALLOWED_HOSTS = new Set(['hindi.moneycontrol.com', 'www.moneycontrol.com', 'moneycontrol.com']);

function validItem(value: unknown): value is NewsItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as NewsItem;
  if (typeof item.title !== 'string' || !item.title.trim() || typeof item.source !== 'string' ||
      typeof item.category !== 'string' || typeof item.url !== 'string' ||
      !(item.publishedAt === null || typeof item.publishedAt === 'string')) return false;
  try {
    const url = new URL(item.url);
    return ['https:', 'http:'].includes(url.protocol) && ALLOWED_HOSTS.has(url.hostname) &&
      !url.username && !url.password && (!url.port || ['80', '443'].includes(url.port));
  } catch { return false; }
}

function formatTime(date: string) {
  return new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  }) + ' IST';
}

export default function LiveMarketNews() {
  const [news, setNews] = useState<NewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState(Date.now);

  useEffect(() => {
    let disposed = false;
    let active: AbortController | undefined;
    async function refresh() {
      // Always load on mount, even in a background tab: the panel must not
      // sit on skeletons forever when the user returns to it later.
      if (active) return;
      const controller = new AbortController();
      active = controller;
      const timeout = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const response = await fetch(`${getApiUrl()}/api/public/live-news`, {
          signal: controller.signal, cache: 'no-store',
        });
        if (!response.ok) throw new Error('News unavailable');
        const data = await response.json();
        if (!Array.isArray(data?.items) || typeof data.fetchedAt !== 'string' ||
            !Number.isFinite(Date.parse(data.fetchedAt)) || typeof data.stale !== 'boolean') {
          throw new Error('Invalid news response');
        }
        const items = data.items.filter(validItem).slice(0, 3);
        if (!items.length) throw new Error('No valid headlines');
        if (!disposed) {
          setNews({ ...data, items, disclaimer: typeof data.disclaimer === 'string' && data.disclaimer.trim() ? data.disclaimer : DISCLAIMER });
          setFailed(false);
        }
      } catch {
        if (!disposed) setFailed(true);
      } finally {
        window.clearTimeout(timeout);
        if (active === controller) active = undefined;
        if (!disposed) { setLoading(false); setCheckedAt(Date.now()); }
      }
    }
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      active?.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Do not retain old headlines indefinitely if the browser loses connectivity.
  const expired = news && checkedAt - Date.parse(news.fetchedAt) >= 6 * 60 * 60 * 1000;
  const hasNews = !!news && !expired;
  const stale = hasNews && (failed || news.stale || checkedAt - Date.parse(news.fetchedAt) >= REFRESH_MS);
  const status = loading ? 'Loading headlines' : !hasNews ? 'News temporarily unavailable' :
    stale ? 'Cached headlines · Updates delayed' : 'Refreshes every 15 minutes';

  return (
    <section id="market-news" className="mb-news" aria-labelledby="market-news-title">
      <div className="mb-news-heading">
        <div>
          <p className="mb-eyebrow">Market context</p>
          <h2 id="market-news-title">Live Indian Market News</h2>
        </div>
        <p className="mb-news-status" role="status">
          <span className={hasNews && !stale ? 'mb-status-dot' : 'mb-status-dot mb-status-muted'} aria-hidden="true" />
          {status}
        </p>
      </div>
      {hasNews && <p className="mb-news-meta">Last fetched: {formatTime(news.fetchedAt)} · Publication times shown on each story · Headlines may be in Hindi.</p>}
      <div className="mb-news-grid" aria-busy={loading}>
        {loading && [0, 1, 2].map(i => (
          <div key={i} className="mb-news-card mb-news-skeleton" aria-hidden="true">
            <div /><div /><div />
          </div>
        ))}
        {!loading && hasNews && news.items.map(item => (
          <article className="mb-news-card" key={item.url}>
            <span className="mb-news-category">{item.category}</span>
            <h3 dir="auto">{item.title}</h3>
            <p className="mb-news-meta">{item.source}{item.publishedAt && Number.isFinite(Date.parse(item.publishedAt)) &&
              <> · <time dateTime={item.publishedAt}>{formatTime(item.publishedAt)}</time></>}</p>
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              Read full story <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only">: {item.title} (opens in a new tab)</span>
            </a>
          </article>
        ))}
      </div>
      {!loading && !hasNews && <div className="mb-news-empty">
        <Newspaper size={24} aria-hidden="true" />
        <p>Market news is temporarily unavailable. Please check back shortly.</p>
      </div>}
      <p className="mb-news-disclaimer"><Info size={19} aria-hidden="true" />{news?.disclaimer || DISCLAIMER}</p>
    </section>
  );
}
