import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmedLedger,confirmedPair } from '../src/proof.ts';
import type { Report } from '../src/report.ts';
const hash='a'.repeat(64),p='publisher',key='ll:v1:source:room-change',v=Buffer.alloc(32,7).toString('base64');
const tx={hash,source_account:p,successful:true,ledger:11,operation_count:1};
const op={type:'manage_data',transaction_hash:hash,transaction_successful:true,source_account:p,name:key,value:v};
test('effective operation source, exact key/bytes, one success',()=>{
 assert.equal(confirmedLedger(hash,p,key,v,tx,[op]),11);
 for(const ops of [[],[op,op],[{...op,source_account:undefined}],[{...op,source_account:'other'}],[{...op,name:'wrong'}],[{...op,value:'AA=='}],[{...op,transaction_hash:'wrong'}]])
  assert.equal(confirmedLedger(hash,p,key,v,tx,ops),null);
 assert.equal(confirmedLedger(hash,p,key,v,{...tx,hash:'wrong'},[op]),null);
 assert.equal(confirmedLedger(hash,p,key,v,{...tx,successful:false},[op]),null);
});
test('a coherent fresh changed/control pair is required independently of receipt',()=>{
 const base={translation:null,currentSource:null,editionSource:null,selected:false,title:''};
 const r:Report={mode:'live',ledger:11,ttlMs:10,accounts:[],cards:[
  {...base,notice:'room-change',state:'source-changed',sourceRecord:'new',editionRecord:'target-e1'},
  {...base,notice:'garden-chat',state:'current',sourceRecord:'same',editionRecord:'control-e1'}
 ]};
 const bytes={targetSource:'new',targetEdition:'target-e1',controlSource:'same',controlEdition:'control-e1'};
 assert.equal(confirmedPair(r,bytes,11,0),true);
 assert.equal(confirmedPair({...r,ledger:10},bytes,11,0),false);
 assert.equal(confirmedPair(r,bytes,11,10),false);
 assert.equal(confirmedPair({...r,mode:'fixture'},bytes,11,0),false);
 r.cards[1].sourceRecord='modified';
 assert.equal(confirmedPair(r,bytes,11,0),false);
});
