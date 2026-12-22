import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog,digest,sourceKey,editionKey } from '../src/catalog.ts';
import { toReport } from '../src/report.ts';
const ids=['room-change','garden-chat'] as const;
const s={
 ledger:11,closeMs:1000,expiresMs:31_000,
 source:Object.fromEntries(ids.map(i=>[sourceKey(i),digest(catalog[i].r1).toString('base64')])),
 edition:Object.fromEntries(ids.map(i=>[editionKey(i,'es','e1'),Buffer.concat([digest(catalog[i].r1),digest(catalog[i].es)]).toString('base64')]))
};
const pins={publisher:'G'+'A'.repeat(55),translator:'G'+'B'.repeat(55)};
const sel={notice:'room-change',locale:'es',edition:'e1'} as const;
test('match both then one valid superseded edition, not incorrect translation',()=>{
 assert.deepEqual(toReport(s,pins,'live',sel,2000).cards.map(c=>c.state),['current','current']);
 s.source[sourceKey('room-change')]=digest(catalog['room-change'].r2!).toString('base64');
 assert.deepEqual(toReport(s,pins,'live',sel,2100).cards.map(c=>c.state),['source-changed','current']);
 assert.equal(toReport(s,pins,'fixture',sel,2100).accounts.length,0);
 assert.equal(toReport(s,pins,'live',sel,31_000).cards[0].state,'unavailable');
 s.edition[editionKey('room-change','es','e1')]='QQ==';
 assert.equal(toReport(s,pins,'live',sel,2100).cards[0].state,'mismatched');
});
