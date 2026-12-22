import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeServer } from '../src/app.ts';
import { emptyReport } from '../src/report.ts';
test('the default reader has QR and rejects write path and unknown fields',async()=>{
 const s=makeServer({mode:'fixture',read:async()=>emptyReport('fixture','unavailable')});
 s.listen(0,'127.0.0.1'); await once(s,'listening');
 const addr=s.address(); if(!addr||typeof addr==='string')throw Error('no address');
 const origin='http://127.0.0.1:'+addr.port;
 try{
  const html=await fetch(origin);
  assert.equal(html.status,200);assert.match(await html.text(),/Locale Latch/);
  const q='notice=room-change&locale=es&edition=e1';
  assert.match((await fetch(origin+'/qr?'+q)).headers.get('content-type')??'',/image\/png/);
  assert.equal((await fetch(origin+'/qr?'+q+'&issuer=evil')).status,400);
  assert.equal((await fetch(origin+'/operator/publish',{method:'POST'})).status,404);
  assert.equal((await fetch(origin+'/.env')).status,404);
 }finally{s.closeAllConnections();s.close();}
});
