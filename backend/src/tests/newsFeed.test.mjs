import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNewsFeed } from '../../dist/services/liveNews.js';

const item = (title, link, date = 'Mon, 28 Dec 2020 10:00:00 GMT') =>
  `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate></item>`;
const rss = items => `<?xml version="1.0"?><rss version="2.0"><channel><title>Test feed</title>${items}</channel></rss>`;
const url = suffix => `https://hindi.moneycontrol.com/news/markets/${suffix}.html`;

test('parser keeps plain titles, original links and normalized dates', () => {
  const result = parseNewsFeed(rss(item('Market &amp; economy update', url('one'))));
  assert.equal(result[0].title, 'Market & economy update');
  assert.equal(result[0].url, url('one'));
  assert.equal(result[0].publishedAt, '2020-12-28T10:00:00.000Z');
});

test('parser rejects unsafe URLs and lookalike publisher hosts', () => {
  const result = parseNewsFeed(rss(
    item('Unsafe URL', 'javascript:alert(1)') +
    item('Other host', 'https://hindi.moneycontrol.com.attacker.example/news') +
    item('Credentials', 'https://user:pass@hindi.moneycontrol.com/news') +
    item('Unexpected port', 'https://hindi.moneycontrol.com:8443/news') +
    item('Valid item', url('safe'))
  ));
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'Valid item');
});

test('parser deduplicates both titles and URLs', () => {
  const result = parseNewsFeed(rss(
    item('First headline', url('one')) +
    item('Different headline', url('one')) +
    item('FIRST HEADLINE', url('two'))
  ));
  assert.equal(result.length, 1);
});

test('parser rejects HTML, entity definitions and oversized feeds', () => {
  assert.throws(() => parseNewsFeed('<html><body>Upstream error</body></html>'));
  assert.throws(() => parseNewsFeed('<!DOCTYPE rss><rss><channel /></rss>'));
  assert.throws(() => parseNewsFeed('x'.repeat(1_000_001)));
});

test('parser removes embedded markup, tolerates missing dates and caps output', () => {
  const result = parseNewsFeed(rss(
    item('<b>Plain headline</b>', url('zero'), 'invalid') +
    Array.from({ length: 9 }, (_, i) => item(`Headline ${i}`, url(String(i)))).join('')
  ));
  assert.equal(result.length, 6);
  const plain = parseNewsFeed(rss(item('<b>Plain headline</b>', url('zero'), 'invalid')));
  assert.equal(plain[0].title, 'Plain headline');
  assert.equal(plain[0].publishedAt, null);
});
