export const NEWS_TTL_MS = 15 * 60 * 1000;
export const NEWS_MAX_AGE_MS = 6 * 60 * 60 * 1000;
export const NEWS_RETRY_MS = 60 * 1000;
export const NEWS_DISCLAIMER = 'Educational Research Only. News is provided for information and does not constitute investment advice.';

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  category: string;
  publishedAt: string | null;
}

export class NewsUnavailableError extends Error {
  constructor() { super('Market news is temporarily unavailable.'); }
}

// One refresh shared by all concurrent requests. Failed refreshes are cooled down;
// last-known-good data is served for at most six hours and always marked stale.
export function createNewsCache(
  load: () => Promise<NewsItem[]>,
  now = Date.now,
  onError: (error: unknown) => void = () => {},
) {
  let cache: { items: NewsItem[]; fetchedAt: number } | undefined;
  let pending: Promise<void> | undefined;
  let retryAt = 0;

  return async function getNews() {
    if (!cache || now() - cache.fetchedAt >= NEWS_TTL_MS) {
      if (!pending && now() >= retryAt) {
        pending = Promise.resolve().then(async () => {
          try {
            const items = await load();
            if (!items.length) throw new Error('Feed contained no valid headlines');
            cache = { items, fetchedAt: now() };
            retryAt = 0;
          } catch (error) {
            retryAt = now() + NEWS_RETRY_MS;
            onError(error);
          } finally {
            pending = undefined;
          }
        });
      }
      if (pending) await pending;
    }

    if (!cache || now() - cache.fetchedAt >= NEWS_MAX_AGE_MS) throw new NewsUnavailableError();
    return {
      items: cache.items,
      fetchedAt: new Date(cache.fetchedAt).toISOString(),
      stale: now() - cache.fetchedAt >= NEWS_TTL_MS,
      refreshIntervalSeconds: NEWS_TTL_MS / 1000,
      disclaimer: NEWS_DISCLAIMER,
    };
  };
}
