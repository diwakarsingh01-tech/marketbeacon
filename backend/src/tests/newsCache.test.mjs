import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewsCache, NEWS_TTL_MS, NEWS_RETRY_MS, NEWS_MAX_AGE_MS, NewsUnavailableError } from '../services/newsCache.ts';

const headline = { title: 'Sample market headline', url: 'https://hindi.moneycontrol.com/news/markets/sample.html', source: 'Test publisher', category: 'Markets', publishedAt: null };

test('concurrent cold requests share one upstream fetch', async () => {
  let calls = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const news = createNewsCache(async () => { calls++; await gate; return [headline]; }, () => 1000);
  const requests = Array.from({ length: 20 }, () => news());
  await Promise.resolve();
  assert.equal(calls, 1);
  release();
  const results = await Promise.all(requests);
  assert.ok(results.every(value => value.items.length === 1 && !value.stale));
  assert.equal(calls, 1);
});

test('cache holds for fifteen minutes and refreshes at expiry', async () => {
  let time = 1000;
  let calls = 0;
  const news = createNewsCache(async () => { calls++; return [headline]; }, () => time);
  await news();
  time += NEWS_TTL_MS - 1;
  await news();
  assert.equal(calls, 1);
  time++;
  await news();
  assert.equal(calls, 2);
});

test('a failed refresh serves last good data with a stale flag and original timestamp', async () => {
  let time = 1000;
  let fail = false;
  let errors = 0;
  const news = createNewsCache(async () => { if (fail) throw new Error('Feed down'); return [headline]; }, () => time, () => errors++);
  const first = await news();
  time += NEWS_TTL_MS;
  fail = true;
  const stale = await news();
  assert.equal(stale.stale, true);
  assert.equal(stale.fetchedAt, first.fetchedAt);
  assert.equal(errors, 1);
});

test('cold failures cool down and recover on the next allowed attempt', async () => {
  let time = 1000;
  let calls = 0;
  const news = createNewsCache(async () => { if (++calls === 1) throw new Error('Feed down'); return [headline]; }, () => time);
  await assert.rejects(news(), NewsUnavailableError);
  await assert.rejects(news(), NewsUnavailableError);
  assert.equal(calls, 1);
  time += NEWS_RETRY_MS;
  assert.equal((await news()).items.length, 1);
  assert.equal(calls, 2);
});

test('empty upstream data never replaces a valid cache', async () => {
  let time = 1000;
  let empty = false;
  const news = createNewsCache(async () => empty ? [] : [headline], () => time);
  await news();
  time += NEWS_TTL_MS;
  empty = true;
  const result = await news();
  assert.equal(result.stale, true);
  assert.deepEqual(result.items, [headline]);
});

test('cache older than six hours is rejected when the upstream is unavailable', async () => {
  let time = 1000;
  let fail = false;
  const news = createNewsCache(async () => { if (fail) throw new Error('Feed down'); return [headline]; }, () => time);
  await news();
  time += NEWS_MAX_AGE_MS;
  fail = true;
  await assert.rejects(news(), NewsUnavailableError);
});

test('cache recovers after a synchronous loader exception', async () => {
  let time = 1000;
  let calls = 0;
  const news = createNewsCache(() => { if (++calls === 1) throw new Error('Synchronous error'); return Promise.resolve([headline]); }, () => time);
  await assert.rejects(news(), NewsUnavailableError);
  time += NEWS_RETRY_MS;
  assert.equal((await news()).stale, false);
  assert.equal(calls, 2);
});

test('successful recovery replaces stale headlines and advances the timestamp', async () => {
  let time = 1000;
  let calls = 0;
  const news = createNewsCache(async () => {
    calls++;
    if (calls === 2) throw new Error('Feed down');
    return [{ ...headline, title: calls > 2 ? 'Updated headline' : headline.title }];
  }, () => time);
  const first = await news();
  time += NEWS_TTL_MS;
  assert.equal((await news()).stale, true);
  time += NEWS_RETRY_MS;
  const recovered = await news();
  assert.equal(recovered.stale, false);
  assert.equal(recovered.items[0].title, 'Updated headline');
  assert.notEqual(recovered.fetchedAt, first.fetchedAt);
});
