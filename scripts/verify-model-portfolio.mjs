import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2] || 'http://127.0.0.1:5181';
const output = new URL('../audit_reports/model-portfolio/', import.meta.url);
await mkdir(output, { recursive: true });
const get = async path => {
  const response = await fetch(`https://marketbeaconpro.com${path}`);
  assert.equal(response.status, 200, path);
  return response.json();
};
const overview = await get('/api/model-portfolio/overview');
const ledger = await get('/api/model-portfolio/journal?limit=500');
assert.equal(ledger.total, ledger.txns.length, 'QA dataset must contain complete history');
const exits = ledger.txns.filter(t => ['FULL_BOOK', 'PARTIAL_BOOK', 'STOP'].includes(t.txn_type));
assert.ok(exits.length > 0);
assert.ok(exits.every(t => t.entry_date && t.entry_price != null && t.entries.length));
assert.ok(Math.abs(exits.reduce((s, t) => s + t.pnl, 0) - overview.current.realized_pnl) < 0.01);
assert.equal(overview.coverage.strategies.length, 10);
assert.equal(overview.coverage.baskets.length, 4);
const filtered = await get('/api/model-portfolio/journal?limit=1&txn_type=FULL_BOOK');
assert.ok(filtered.txns[0].entries.length, 'Filtered exits must retain entry history');
const browser = await puppeteer.launch({ headless: true });
const errors = [];
const results = [];
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage();
    await page.setBypassServiceWorker(true);
    await page.setViewport({ width, height: 1000, deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    if (base.includes('127.0.0.1')) {
      await page.evaluateOnNewDocument(base => localStorage.setItem('mb_api_override', base), base);
      await page.setRequestInterception(true);
      page.on('request', async request => {
        const url = new URL(request.url());
        if (!url.pathname.startsWith('/api/')) return request.continue();
        try {
          const response = await fetch(`https://marketbeaconpro.com${url.pathname}${url.search}`);
          await request.respond({ status: response.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: await response.text() });
        } catch (error) { console.log('API forwarding error', url.pathname, error.message); if (!request.isInterceptResolutionHandled()) await request.abort(); }
      });
    }
    await page.goto(`${base}/model-portfolio`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('nav[aria-label="Model portfolio sections"]', { timeout: 20000 }).catch(async error => {
      console.log(await page.$eval('body', element => element.innerText));
      console.log(errors);
      throw error;
    });
    const clickTab = async label => {
      await page.evaluate(label => [...document.querySelectorAll('nav[aria-label="Model portfolio sections"] button')].find(b => b.textContent.includes(label)).click(), label);
      await page.waitForFunction(label => document.querySelector('nav[aria-label="Model portfolio sections"] button[aria-pressed="true"]')?.textContent.includes(label), {}, label);
    };
    for (const tab of ['Closed / Booked Profit', 'P&L Calendar', 'Strategies & Baskets', 'Holdings', 'Transactions']) {
      await clickTab(tab);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Horizontal overflow: ${tab} ${width}`);
      if (tab === 'Closed / Booked Profit') {
        assert.equal(await page.$$eval('article', nodes => nodes.length), exits.length);
        await page.type('input[aria-label="Filter booked trades by stock"]', 'NO_SUCH_STOCK');
        assert.equal(await page.$$eval('article', nodes => nodes.length), 0);
        await page.$eval('input[aria-label="Filter booked trades by stock"]', input => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(input, ''); input.dispatchEvent(new Event('input', { bubbles: true })); });
      }
      if (tab === 'P&L Calendar') {
        const month = overview.data_freshness.last_calculation.slice(0, 7);
        const expected = exits.filter(t => t.date.startsWith(month)).reduce((s, t) => s + t.pnl, 0);
        const formatted = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(expected);
        assert.ok(await page.evaluate(text => document.querySelector('main').textContent.includes(text), formatted));
        const day = exits.find(t => t.date.startsWith(month))?.date;
        if (day) {
          const label = new Date(`${day}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          await page.evaluate(label => [...document.querySelectorAll('button[aria-label]')].find(b => b.getAttribute('aria-label').startsWith(`${label}:`)).click(), label);
          assert.equal(await page.$$eval('article', nodes => nodes.length), exits.filter(t => t.date === day).length);
        }
        await page.click('button[aria-label="Previous month"]');
        await page.click('button[aria-label="Next month"]');
      }
      await page.screenshot({ path: new URL(`${base.includes('127.0.0.1') ? 'preview' : 'live'}-${width}-${tab.replace(/[^a-zA-Z]/g, '')}.png`, output).pathname, fullPage: true });
      results.push({ width, tab, passed: true });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  const summary = { base, transactions: ledger.total, exits: exits.length, realized: overview.current.realized_pnl, coverage: overview.coverage, results, errors };
  await writeFile(new URL('verification.json', output), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally { await browser.close(); }
