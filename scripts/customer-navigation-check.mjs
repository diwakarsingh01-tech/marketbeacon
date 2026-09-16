import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const browser = await puppeteer.launch({ headless: true });
const base = process.env.NAV_CHECK_URL || 'http://127.0.0.1:5173';
const results = [];
const headers = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true' };
await fs.mkdir('audit_reports/customer-navigation', { recursive: true });
try {
 for (const width of [390, 1440]) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setCacheEnabled(false);
  await page.setViewport({ width, height: 900 });
  await page.setRequestInterception(true);
  page.on('request', request => {
   if (request.url().includes('/api/auth/me')) return request.respond({ headers, status: 401, contentType:'application/json', body:'{}' });
   if (request.url().includes('/api/search/stock')) return request.respond({headers,status:200,contentType:'application/json',body:JSON.stringify({results:[{symbol:'TCS'}]})});
   if (request.url().includes('/api/')) return request.respond({headers,status:503,contentType:'application/json',body:'{"error":"Preview unavailable"}'});
   request.continue();
  });
  await page.goto(base, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.customer-header');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'Home must fit viewport');
  await page.click('[aria-label="Open main menu"]');
  await page.waitForSelector('[role="dialog"]');
  assert.equal(await page.$$eval('.customer-menu-link',links=>links.length),15);
  assert(await page.$('.customer-menu-link[href="/portfolio"]'));
  assert(await page.$('.customer-menu-link[href="/model-portfolio"]'));
  await page.screenshot({path:'audit_reports/customer-navigation/menu-'+width+'.png'});
  await page.keyboard.press('Escape');
  assert.equal(await page.$('[role="dialog"]'),null);
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Open main menu');
  await page.keyboard.down('Control');await page.keyboard.press('k');await page.keyboard.up('Control');
  await page.waitForSelector('#global-stock-search');
  await page.type('#global-stock-search','TCS');
  await page.waitForFunction(()=>document.querySelector('#stock-result-0')?.textContent?.includes('TCS'));
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
  await page.waitForFunction(()=>location.pathname==='/analysis/TCS');
  await page.waitForFunction(()=>document.querySelector('.customer-bottom-nav')?.getBoundingClientRect().height > 0 || innerWidth >= 768);
  assert.equal(await page.$('[role="dialog"]'),null);
  if(width<768){
   await page.goto(base+'/license-desk', {waitUntil:'networkidle2'});
   await page.waitForSelector('[aria-label="Open all navigation"]', {visible:true});
   await page.click('[aria-label="Open all navigation"]');
   await page.waitForSelector('.customer-menu');
   await page.click('.customer-menu-link[href="/check"]');
   await page.waitForFunction(()=>location.pathname==='/check');
   await page.waitForSelector('.customer-header');
   await page.screenshot({path:'audit_reports/customer-navigation/plans-mobile.png'});
  }
  results.push({width,guestNavigation:'passed',keyboardSearch:'passed',publicStockRoute:'passed'});
  await page.close();
 }
 // Auth is mocked locally only to inspect the member navigation without touching accounts.
 const page=await browser.newPage();
 await page.setBypassServiceWorker(true);
 await page.setCacheEnabled(false);
 await page.setViewport({width:390,height:900});
 await page.setRequestInterception(true);
 page.on('request',request=>{
  if(request.url().includes('/api/auth/me'))return request.respond({headers,status:200,contentType:'application/json',body:JSON.stringify({user:{id:1,name:'Preview member',email:'preview@example.test',role:'user',tier:'free',daysRemaining:null}})});
  if(request.url().includes('/api/notifications'))return request.respond({headers,status:200,contentType:'application/json',body:'[]'});
  if(request.url().includes('/api/'))return request.respond({headers,status:503,contentType:'application/json',body:JSON.stringify({error:'Preview: account data unavailable'})});
  request.continue();
 });
 await page.goto(base+'/profile',{waitUntil:'networkidle2'});
 await page.waitForSelector('.customer-avatar');
 assert.equal(await page.$eval('.customer-bottom-nav',node=>node.textContent),'HomeScreenerPortfolioJournalMenu');
 await page.click('[aria-label="Open account menu"]');
 await page.waitForSelector('.customer-account');
 assert(await page.$('.customer-account a[href="/license-desk"]'));
 await page.keyboard.press('Escape');
 await page.click('[aria-label="Open main menu"]');
 assert.equal(await page.$('.customer-menu-link[href="/admin"]'),null);
 results.push({memberNavigation:'passed',adminLinksHidden:'passed'});
 await fs.writeFile('audit_reports/customer-navigation/browser-results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
} finally { await browser.close(); }
