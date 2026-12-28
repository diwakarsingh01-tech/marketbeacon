import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { createLiveNewsRouter } from '../../dist/routes/liveNews.js';

const payload = {
  items: [{ title: 'Test headline', url: 'https://hindi.moneycontrol.com/news/test.html', source: 'Test publisher', category: 'Markets', publishedAt: null }],
  fetchedAt: '2026-12-28T00:00:00.000Z',
  stale: false, refreshIntervalSeconds: 900, disclaimer: 'Educational Research Only.',
};

async function withServer(load, run) {
  const app = express();
  app.use(createLiveNewsRouter(load));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}

test('both public paths return JSON and the dynamic disclaimer', async () => {
  await withServer(async () => payload, async base => {
    for (const path of ['/api/public/live-news', '/api/live-news']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /application\/json/);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), payload);
    }
  });
});

test('upstream failure returns 503, retry header and disclaimer', async () => {
  await withServer(async () => { throw new Error('Feed down'); }, async base => {
    const response = await fetch(base + '/api/public/live-news');
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('retry-after'), '60');
    const data = await response.json();
    assert.deepEqual(data.items, []);
    assert.match(data.disclaimer, /Educational Research Only/);
  });
});

test('aliases share the client limit and nginx appends the trusted client address', async () => {
  await withServer(async () => payload, async base => {
    for (let i = 0; i < 60; i++) {
      const response = await fetch(base + (i % 2 ? '/api/live-news' : '/api/public/live-news'), {
        headers: { 'X-Forwarded-For': `203.0.113.${i}, 198.51.100.20` },
      });
      assert.equal(response.status, 200);
      await response.text();
    }
    const blocked = await fetch(base + '/api/live-news', { headers: { 'X-Forwarded-For': '198.51.100.20' } });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('cache-control'), 'no-store');
    const other = await fetch(base + '/api/live-news', { headers: { 'X-Forwarded-For': '198.51.100.21' } });
    assert.equal(other.status, 200);
  });
});
