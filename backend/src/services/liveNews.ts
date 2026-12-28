import axios from 'axios';
import { load } from 'cheerio';
import { createNewsCache } from './newsCache.js';
import type { NewsItem } from './newsCache.js';

// The publisher lists this market feed on https://hindi.moneycontrol.com/rss.
// Only headlines and original links are used; no article text or images.
const FEED_URL = 'https://hindi.moneycontrol.com/news/rss/feeds/markets.xml';
const SOURCE = 'Moneycontrol Hindi';
const ALLOWED_HOSTS = new Set(['hindi.moneycontrol.com', 'www.moneycontrol.com', 'moneycontrol.com']);

function safeArticleUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || !ALLOWED_HOSTS.has(url.hostname) ||
        url.username || url.password || (url.port && !['80', '443'].includes(url.port))) return null;
    url.hash = '';
    return url.href;
  } catch { return null; }
}

export function parseNewsFeed(xml: string): NewsItem[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || Buffer.byteLength(xml, 'utf8') > 1_000_000) {
    throw new Error('Unsupported or oversized RSS payload');
  }
  const $ = load(xml, { xmlMode: true });
  if (!$('rss > channel').length) throw new Error('Upstream did not return an RSS channel');

  const items: NewsItem[] = [];
  const seen = new Set<string>();
  $('channel > item').each((_, element) => {
    const item = $(element);
    // Feed text can contain encoded HTML; strip it before returning plain text.
    const title = load(item.children('title').text()).text().replace(/\s+/g, ' ').trim().slice(0, 240);
    const url = safeArticleUrl(item.children('link').text().trim());
    const rawDate = item.children('pubDate').text().trim();
    const timestamp = Date.parse(rawDate);
    const dedupeKey = title.toLocaleLowerCase();
    if (!title || !url || seen.has(url) || seen.has(dedupeKey)) return;
    seen.add(url);
    seen.add(dedupeKey);
    items.push({
      title, url, source: SOURCE, category: 'Markets',
      publishedAt: Number.isFinite(timestamp) && timestamp <= Date.now() + 300_000
        ? new Date(timestamp).toISOString() : null,
    });
  });
  return items.sort((a, b) =>
    Date.parse(b.publishedAt || '1970-01-01') - Date.parse(a.publishedAt || '1970-01-01')
  ).slice(0, 6);
}

async function fetchHeadlines(): Promise<NewsItem[]> {
  const response = await axios.get<string>(FEED_URL, {
    timeout: 8_000,
    responseType: 'text',
    maxRedirects: 0,
    maxContentLength: 1_000_000,
    maxBodyLength: 1_000_000,
    headers: {
      Accept: 'application/rss+xml, application/xml, text/xml',
      'User-Agent': 'MarketBeaconPro/LiveNews (+https://marketbeaconpro.com)',
    },
  });
  if (typeof response.data !== 'string') throw new Error('Upstream RSS was not text');
  return parseNewsFeed(response.data);
}

export const getLiveNews = createNewsCache(fetchHeadlines, Date.now, error => {
  const detail = axios.isAxiosError(error)
    ? `HTTP ${error.response?.status || 'unavailable'} / ${error.code || 'request error'}`
    : error instanceof Error ? error.message : 'Unknown feed error';
  console.warn('[live-news] Refresh failed:', detail);
});
