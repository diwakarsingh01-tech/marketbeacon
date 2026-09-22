import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const root = path.resolve(import.meta.dirname, '..');
const source = fs.readFileSync(path.join(root, 'public/brand-mark.svg'), 'utf8');
const sourceUrl = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
const browser = await puppeteer.launch({ headless: true });

async function renderIcon(size, output, options = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  const inset = options.maskable ? Math.round(size * 0.16) : 0;
  await page.setContent(`
    <style>
      html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: ${options.maskable ? '#0A1628' : 'transparent'}; }
      body { display: grid; place-items: center; }
      img { display: block; width: ${size - inset * 2}px; height: ${size - inset * 2}px; }
    </style>
    <img src="${sourceUrl}" alt="">
  `);
  await page.screenshot({ path: path.join(root, output), omitBackground: !options.maskable });
  await page.close();
}

async function renderSvg(input, output, width, height) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  const svg = fs.readFileSync(path.join(root, input), 'utf8');
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}img{display:block;width:100%;height:100%}</style><img src="${dataUrl}" alt="">`);
  await page.screenshot({ path: path.join(root, output) });
  await page.close();
}

await renderIcon(16, 'public/icons/favicon-16.png');
await renderIcon(32, 'public/icons/favicon-32.png');
await renderIcon(180, 'public/icons/apple-touch-icon.png');
await renderIcon(192, 'public/icons/icon-192.png');
await renderIcon(512, 'public/icons/icon-512.png');
await renderIcon(512, 'public/icons/maskable-512.png', { maskable: true });
await renderSvg('public/og-preview.svg', 'public/og-preview.png', 1200, 630);

await browser.close();
console.log('Generated MarketBeacon brand assets from public/brand-mark.svg');
