import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base64,catalog,digest,editionKey,parseSelection,sourceKey } from '../src/catalog.ts';
test('only exact allowlisted tuples and bytes', () => {
 const good='notice=room-change&locale=es&edition=e1';
 assert.deepEqual(parseSelection(new URLSearchParams(good)),{notice:'room-change',locale:'es',edition:'e1'});
 for (const q of [good+'&issuer=bad',good+'&notice=room-change',good.replace('es','zz'),good.replace('e1','e2')])
  assert.equal(parseSelection(new URLSearchParams(q)),null);
 assert.equal(sourceKey('room-change'),'ll:v1:source:room-change');
 assert.equal(editionKey('garden-chat','es','e1'),'ll:v1:edition:garden-chat:es:e1');
 assert.notDeepEqual(digest(catalog['room-change'].r1),digest(catalog['room-change'].r2));
 const d=digest(catalog['garden-chat'].es);
 assert.deepEqual(base64(d.toString('base64'),32),d);
 assert.equal(base64(d.toString('base64').replace(/=$/,''),32),null);
 assert.equal(base64('QQ==',32),null);
});
