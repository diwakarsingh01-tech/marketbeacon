import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2] || 'http://127.0.0.1:5182';
const output = new URL('../audit_reports/portfolio-snapshot/', import.meta.url);
await mkdir(output, { recursive: true });
const overview = await (await fetch('https://marketbeaconpro.com/api/model-portfolio/overview')).json();
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const browser = await puppeteer.launch({ headless: true });
const results = [];
const errors = [];
let failOverview = false;
let failHistory = false;
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 1000, deviceScaleFactor: 1 });
    await page.setBypassServiceWorker(true);
    await page.evaluateOnNewDocument(base => localStorage.setItem('mb_api_override', base), base);
    page.on('pageerror', error => { errors.push(error.message); console.log('Page error:', error.message); });
    await page.setRequestInterception(true);
    page.on('request', async request => {
      const url = new URL(request.url());
      if (/google-analytics|googletagmanager/.test(url.hostname)) return request.abort();
      if (!url.pathname.startsWith('/api/')) return request.continue();
      // A browser-only signed-in fixture tests the private dashboard layout.
      // No account is created and no authenticated requests reach production.
      const respond = (body, status = 200) => request.respond({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': new URL(base).origin, 'access-control-allow-credentials': 'true' }, body: JSON.stringify(body) });
      if (url.pathname === '/api/auth/me') return respond({ user: { id: 1, name: 'Preview', email: 'preview@example.test', tier: 'free', role: 'user', needsOnboarding: false } });
      if (failOverview && url.pathname.endsWith('/model-portfolio/overview')) return respond({ error: 'QA unavailable' }, 503);
      if (failHistory && (url.pathname.endsWith('/compounding') || url.pathname.endsWith('/journal'))) return respond({ error: 'QA unavailable' }, 503);
      if (url.pathname.startsWith('/api/model-portfolio/')) {
        try {
          const response = await fetch(`https://marketbeaconpro.com${url.pathname}${url.search}`);
          return respond(await response.json(), response.status);
        } catch { return respond({ error: 'Unavailable' }, 503); }
      }
      if (['/api/watchlist', '/api/trades', '/api/stock-prices'].includes(url.pathname)) return respond([]);
      return respond({ results: [], allStocks: [] });
    });
    await page.goto(`${base}/app`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('[aria-labelledby="model-snapshot-title"] .recharts-line-curve').catch(async error => {
      console.log({ url: page.url(), errors, text: (await page.$eval('body', element => element.innerText)).slice(0,6000) });
      throw error;
    });
    const section = await page.$('[aria-labelledby="model-snapshot-title"]');
    const body = await section.evaluate(element => element.innerText);
    assert.ok(body.includes(money(overview.current.portfolio_value)));
    assert.ok(body.includes(money(overview.current.realized_pnl)));
    assert.ok(body.includes(money(overview.current.unrealized_pnl)));
    assert.ok(body.includes(`${overview.current.total_return_pct.toFixed(2)}%`));
    assert.equal(await page.$('[aria-label="Market overview"]'), null);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Page overflow at ${width}`);
    assert.ok(await section.evaluate(element => element.scrollWidth <= element.clientWidth + 1), `Snapshot overflow at ${width}`);
    assert.ok(await page.$eval('.recharts-line-curve', element => element.getAttribute('d').length > 20));
    await section.screenshot({ path: new URL(`${base.includes('127.0.0.1') ? 'preview' : 'live'}-${width}.png`, output).pathname });
    for (const view of ['closed', 'calendar']) {
      await page.click(`a[href="/model-portfolio?view=${view}"]`);
      await page.waitForSelector('nav[aria-label="Model portfolio sections"]');
      const selected = await page.$eval('nav[aria-label="Model portfolio sections"] button[aria-pressed="true"]', element => element.textContent);
      assert.ok(selected.includes(view === 'closed' ? 'Booked Profit' : 'Calendar'));
      await page.goto(`${base}/app`, { waitUntil: 'networkidle2' });
      await page.waitForSelector('[aria-labelledby="model-snapshot-title"] .recharts-line-curve');
    }
    if (width === 390) {
      failOverview = true;
      await page.reload({ waitUntil: 'networkidle2' });
      await page.waitForFunction(() => document.querySelector('[aria-labelledby="model-snapshot-title"]')?.textContent.includes('temporarily unavailable'));
      failOverview = false;
      await page.evaluate(() => [...document.querySelectorAll('[aria-labelledby="model-snapshot-title"] button')].find(b => b.textContent.includes('Retry')).click());
      await page.waitForSelector('[aria-labelledby="model-snapshot-title"] .recharts-line-curve');
      failHistory = true;
      await page.reload({ waitUntil: 'networkidle2' });
      await page.waitForFunction(() => document.querySelector('[aria-labelledby="model-snapshot-title"]')?.textContent.includes('Performance history unavailable.'));
      const fallback = await page.$eval('[aria-labelledby="model-snapshot-title"]', element => element.textContent);
      assert.ok(fallback.includes(money(overview.current.portfolio_value)));
      assert.ok(fallback.includes('Recent trade details unavailable.'));
      failHistory = false;
    }
    results.push({ width, snapshot: 'passed', deepLinks: 'passed', overflow: false });
    await page.close();
  }
  assert.deepEqual(errors, []);
  const report = { base, auth: 'Browser-only fixture; portfolio values fetched from public production API', results, errorAndRetry: 'passed', partialFailure: 'passed', errors };
  await writeFile(new URL('verification.json', output), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { await browser.close(); }
