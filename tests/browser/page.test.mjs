import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { makeServer } from '../../src/app.ts';
import { fixtureReader } from '../../src/fixture.ts';
test('offline visitor sees both editions and correctly decodable QR, never live evidence',async()=>{
 const q='notice=room-change&locale=es&edition=e1';
 let delayed=false, testAge=false;
 const s=makeServer({mode:'fixture',read:async(sel)=>{
  if(delayed)await new Promise(r=>setTimeout(r,100));
  const m=await fixtureReader(sel,true);
  return testAge?{...m,ttlMs:800}:m;
 }});
 const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 const origin='http://127.0.0.1:'+s.address().port;
 try{
  const r=await fetch(origin+'/qr?'+q), png=PNG.sync.read(Buffer.from(await r.arrayBuffer()));
  assert.equal(jsQR(Uint8ClampedArray.from(png.data),png.width,png.height)?.data,origin+'/?'+q);
  const page=await browser.newPage();
  await page.goto(origin+'/?'+q);
  await page.getByText('OFFLINE FIXTURE — no testnet proof').waitFor();
  await page.getByText('Offline example: Source changed').waitFor();
  await page.getByText('Offline example: Current edition').waitFor();
  assert.equal(await page.getByRole('link',{name:'Observed ledger'}).count(),0);
  assert.equal(await page.getByRole('button',{name:/Publish/}).isVisible(),false);
  testAge=true; delayed=true;await page.getByRole('button',{name:'Check now'}).click();
  await page.getByText('Offline example: Source changed').waitFor();
  await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}));
  await page.waitForTimeout(850);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.getByText('Offline example: Current edition').count(),0);
 }finally{await browser.close();s.closeAllConnections();s.close();}
});
test('mock receipt remains historical on tab restoration when current proof expires',async()=>{
 const s=makeServer({mode:'fixture',read:async(sel)=>fixtureReader(sel,true)});
 const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 const origin='http://127.0.0.1:'+s.address().port;
 try{
  const page=await browser.newPage();
  const fixture=await fixtureReader({notice:'room-change',locale:'es',edition:'e1'},true);
  let supplied='b'.repeat(64);
  await page.route('**/mode',r=>r.fulfill({json:{mode:'live',operator:false,receiptHash:'a'.repeat(64)}}));
  await page.route('**/check?**',r=>r.fulfill({json:{report:{...fixture,mode:'live',ledger:9,ttlMs:1300},receipt:{hash:supplied,ledger:8,paired:true,status:'Synthetic test double'}}}));
  await page.goto(origin);
  await page.getByText('Current edition as of Testnet ledger 9').waitFor();
  assert.equal(await page.getByRole('link',{name:'Historical Testnet transaction'}).count(),0);
  assert.equal(await page.getByText('Update and unchanged control observed together at ledger 9.').count(),0);
  supplied='a'.repeat(64);
  await page.getByRole('button',{name:'Check now'}).click();
  await page.getByText('Update and unchanged control observed together at ledger 9.').waitFor();
  await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}));
  await page.waitForTimeout(1450);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.getByRole('link',{name:'Historical Testnet transaction'}).count(),1);
  assert.equal(await page.getByText('Update and unchanged control observed together at ledger 9.').count(),0);
  assert.equal(await page.getByText('Current edition as of Testnet ledger 9').count(),0);
 }finally{await browser.close();s.closeAllConnections();s.close();}
});
