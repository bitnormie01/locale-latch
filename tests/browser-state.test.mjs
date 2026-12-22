import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGuard } from '../public/status.mjs';
test('late and expired responses cannot restore verification on a restored tab',()=>{
 let n=0;const g=createGuard(()=>n);
 const old=g.begin(); n=10;const active=g.begin();n=30;
 assert.equal(g.accept(old,{ttlMs:200,state:'old green'}),false);
 assert.equal(g.accept(active,{ttlMs:120,state:'current'}),true);
 assert.equal(g.current().state,'current');
 n=130;assert.equal(g.current(),null);
 assert.equal(g.accept(active,{ttlMs:120,state:'restore old green'}),false);
 const next=g.begin();n=200;assert.equal(g.accept(next,{ttlMs:50,state:'expired in transport'}),false);
 const pending=g.begin();g.invalidate();assert.equal(g.accept(pending,{ttlMs:999,state:'invalidated'}),false);
});
