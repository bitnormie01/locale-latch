import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrKey } from '@stellar/stellar-sdk';
import { readSnapshot } from '../src/horizon.ts';
const P=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,1)), T=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,2)), now=Date.parse('2026-12-22T00:00:00Z');
function network(a:string|null,b:string|null,closedAt:string,ledger=11):typeof fetch{
 return async input=>{
  const u=new URL(String(input)); assert.equal(u.origin,'https://horizon-testnet.stellar.org');
  const who=u.pathname.split('/').at(-1);
  if(who===P||who===T){
   const h=who===P?a:b;
   return Response.json({account_id:who,last_modified_ledger:1000,data:{}},{headers:h?{'Latest-Ledger':h}:{}});
  }
  assert.equal(u.pathname,'/ledgers/11');
  return Response.json({sequence:ledger,closed_at:closedAt});
 };
}
test('only the common response ledger and recent exact close qualify',async()=>{
 const close='2026-12-21T23:59:50Z';
 assert.equal((await readSnapshot({publisher:P,translator:T},network('11','11',close),()=>now)).ledger,11);
 for(const [a,b,date,n] of [['11','12',close,11],['11',null,close,11],['011','011',close,11],['11','11','2026-12-21T23:59:10Z',11],['11','11','2026-12-22T00:00:06Z',11],['11','11',close,12]] as const)
  await assert.rejects(readSnapshot({publisher:P,translator:T},network(a,b,date,n),()=>now));
});
