import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
const base=process.env.QA_BASE_URL||'https://marketbeaconpro.com';
const out=path.resolve(process.env.QA_OUTPUT||'audit_reports/full_product_2026-09-14/live-browser');
fs.mkdirSync(out,{recursive:true});
const routes=['/','/login','/pricing','/license-desk','/check','/analysis/TCS','/analysis/TATAMOTORS','/blog','/methodology','/model-portfolio','/guide','/docs/introduction','/about','/contact','/connect','/privacy-policy','/terms','/disclaimer','/pin-login','/app','/screener','/alpha-hub','/short-term','/market','/portfolio','/trades','/profile','/stock/TCS','/education','/charts','/ai-assistant','/screener-verify','/admin','/admin/growth-lab','/not-a-real-page'];
const browser=await puppeteer.launch({headless:true});
const results=[];
try {
for(const route of routes){
 const page=await browser.newPage();await page.setViewport({width:1440,height:1000});
 const errors=[],badResponses=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))badResponses.push({status:r.status(),url:r.url().replace(base,'')})});
 const started=Date.now();let record={route};
 try{const response=await page.goto(base+route,{waitUntil:'networkidle2',timeout:25000});
 record={...record,status:response?.status(),finalUrl:page.url(),ms:Date.now()-started,...await page.evaluate(()=>({title:document.title,text:document.body.innerText.slice(0,12000),links:[...document.querySelectorAll('a[href]')].map(a=>({label:a.innerText.trim().slice(0,70),href:a.getAttribute('href')})),buttons:[...document.querySelectorAll('button')].map(b=>({text:b.innerText,disabled:b.disabled})),overflow:document.documentElement.scrollWidth>innerWidth}))};
 if(['/','/login','/check','/model-portfolio','/pricing'].includes(route))await page.screenshot({path:path.join(out,(route.replaceAll('/','_')||'home')+'.png'),fullPage:true});
 }catch(e){record.error=e.message}
 record.errors=errors;record.badResponses=badResponses;results.push(record);fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({route,status:record.status,finalUrl:record.finalUrl,errors,badResponses,ms:record.ms,error:record.error}));await page.close();
}
for(const route of ['/','/login','/check']){
 const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.goto(base+route,{waitUntil:'networkidle2',timeout:25000});await page.screenshot({path:path.join(out,'mobile'+(route.replaceAll('/','_')||'home')+'.png'),fullPage:true});console.log('mobile',route,await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,width:document.documentElement.scrollWidth})));await page.close();
}
}finally{await browser.close()}
