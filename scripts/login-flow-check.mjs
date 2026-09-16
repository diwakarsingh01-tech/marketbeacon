import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const browser = await puppeteer.launch({headless:true});
const base = 'http://127.0.0.1:5173';
const headers = {'access-control-allow-origin':base,'access-control-allow-credentials':'true','access-control-allow-headers':'Content-Type, Authorization','access-control-allow-methods':'GET, POST, OPTIONS'};
const results=[];
await fs.mkdir('audit_reports/login-revamp',{recursive:true});
async function setup(width=390, google=false) {
 const context=await browser.createBrowserContext();
 const page=await context.newPage();
 await page.setViewport({width,height:900});
 await page.setBypassServiceWorker(true);
 await page.setCacheEnabled(false);
 let mode='failure', count=0;
 await page.setRequestInterception(true);
 page.on('request', async request=>{
  if(request.url().includes('accounts.google.com')){
   if(!google)return request.abort();
   if(request.url().includes('/gsi/client'))return request.respond({status:200,contentType:'application/javascript',body:"window.google={accounts:{id:{initialize(c){window.__googleCallback=c.callback;},renderButton(p){p.innerHTML='<button type=\"button\" id=\"mock-google\">Continue with Google</button>';p.firstChild.onclick=()=>window.__googleCallback({credential:'mock-credential'});},cancel(){}}}};"});
   return request.abort();
  }
  if(!request.url().includes('/api/'))return request.continue();
  if(request.method()==='OPTIONS')return request.respond({headers,status:204});
  if(request.url().endsWith('/api/auth/me'))return request.respond({headers,status:401,contentType:'application/json',body:'{}'});
  if(request.url().includes('/api/auth/login')||request.url().includes('/api/auth/google')||request.url().includes('/api/auth/verify-pin')||request.url().includes('/api/auth/register')||request.url().includes('/api/auth/2fa')){
   count++;
   await new Promise(resolve=>setTimeout(resolve,300));
   if(mode==='network')return request.abort();
   const body=mode==='mfa'?{requiresTwoFactor:true,challengeToken:'test-challenge'}:mode==='success'?{token:'mock-session',user:{id:1,name:'Preview',email:'preview@example.test',tier:'free',role:'user'}}:{error:'Invalid email or password. Please try again.'};
   return request.respond({headers,status:mode==='failure'?401:200,contentType:'application/json',body:JSON.stringify(body)});
  }
  return request.respond({headers,status:503,contentType:'application/json',body:'{"error":"Preview unavailable"}'});
 });
 await page.goto(base+'/login',{waitUntil:'networkidle2'});
 await page.waitForFunction(()=>!document.querySelector('#login-email')?.disabled);
 return {page,context,setMode(value){mode=value;},count:()=>count};
}
try{
 for(const width of [320,390,1440]){
  const {page,context}=await setup(width);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:'audit_reports/login-revamp/login-'+width+'.png',fullPage:true});
  assert(await page.$('#login-email'));assert(await page.$('#login-password'));
  await page.type('#login-password','Example-password!');
  await page.click('[aria-label="Show password"]');
  assert.equal(await page.$eval('#login-password',node=>node.type),'text');
  await page.click('[aria-label="Hide password"]');
  assert.equal(await page.$eval('#login-password',node=>node.type),'password');
  await page.click('.login-tabs button:nth-child(2)');
  assert.equal(await page.$eval('#login-password',node=>node.minLength),8);
  assert(await page.$('#login-name'));
  if(width===320) await page.waitForFunction(()=>document.querySelector('.login-google')?.textContent?.includes('unavailable right now'));
  results.push({width,layout:'passed',passwordToggle:'passed',registrationValidation:'passed'});
  await context.close();
 }
 {
  const {page,context,setMode,count}=await setup(390,true);
  await page.type('#login-email','preview@example.test');await page.type('#login-password','Example-password!');
  await page.click('.login-submit');await page.click('.login-submit');
  await page.waitForSelector('[role="alert"]');
  assert.equal(count(),1);
  assert.equal(await page.$eval('#login-email',node=>node.value),'preview@example.test');
  assert(await page.$('#mock-google'),'Google button must survive failed email sign-in');
  setMode('network');await page.click('.login-submit');
  await page.waitForFunction(()=>document.querySelector('[role="alert"]')?.textContent?.includes('could not connect'));
  assert.equal(await page.$eval('.login-submit',node=>node.disabled),false);
  setMode('failure');await page.click('#mock-google');
  await page.waitForFunction(()=>document.querySelector('[role="alert"]')?.textContent?.includes('Invalid email'));
  setMode('mfa');
  await page.evaluate(()=>sessionStorage.setItem('mb_login_return_to','/trades'));
  await page.click('.login-submit');
  await page.waitForFunction(()=>location.pathname==='/login/verify');
  await page.waitForSelector('#authenticator-code');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('mb_mfa_challenge')),'test-challenge');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mb_token')),null);
  setMode('success');
  await page.type('#authenticator-code','123456');
  await page.click('form button');
  await page.waitForFunction(()=>location.pathname==='/trades');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('mb_mfa_challenge')),null);
  results.push({emailRetry:'passed',duplicateSubmission:'blocked',networkRecovery:'passed',googleRetry:'passed',mfaRedirect:'passed'});
  await context.close();
 }
 {
  const {page,context,setMode}=await setup();
  await page.evaluate(()=>sessionStorage.setItem('mb_login_return_to','/check'));
  await page.click('.login-tabs button:nth-child(2)');
  await page.type('#login-name','Preview Member');
  await page.type('#login-email','preview@example.test');
  await page.type('#login-password','Example-password!');
  setMode('success');await page.click('.login-submit');
  await page.waitForFunction(()=>location.pathname==='/check');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mb_token')),'mock-session');
  results.push({registrationSuccess:'passed',returnToRequestedPage:'passed',mandatoryPinPopup:'removed'});
  await context.close();
 }
 {
  const {page,context,setMode,count}=await setup();
  await page.evaluate(()=>sessionStorage.setItem('mb_login_return_to','/trades'));
  await page.goto(base+'/pin-login',{waitUntil:'networkidle2'});
  await page.waitForSelector('#login-pin');
  await page.type('#pin-email','preview@example.test');await page.type('#login-pin','1234');
  assert.equal(count(),0,'Typing PIN must not auto-submit');
  setMode('failure');await page.click('.login-submit');await page.waitForSelector('[role="alert"]');
  assert.equal(await page.$eval('#login-pin',node=>node.value),'');
  results.push({pinManualSubmit:'passed',pinFailure:'passed'});
  await context.close();
 }
 await fs.writeFile('audit_reports/login-revamp/browser-results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
}finally{await browser.close();}
