# Locale Latch Implementation Plan

**Goal:** Show whether a fictional translated flyer edition matches the publisher’s observed current source and demonstrate one genuine Testnet update that changes only its targeted card.
**Architecture:** One loopback Node app with bounded local QR routes, pure edition/status checks and a fixed Horizon Testnet adapter. Separate consented operator actions seed two disposable accounts and publish one fixed change; offline/fixture checks never substitute for live evidence.
**Tech Stack:** Node ≥22.12 (cloud 24.24.0); npm 11.21.3 observed; TypeScript 5.9.3; Stellar JS SDK 17.4.0; qrcode 1.5.4; Playwright 1.60.0 and compatible Chromium; jsqr 1.4.0; pngjs 7.0.0. No Solidity, Rust/Soroban build, external database, paid API or user credentials.
**Source spec:** docs/superpowers/specs/2026-12-21-locale-latch-design.md

---

## File structure
- Root package, lockfile, strict tsconfig and gitignore define preparatory tool requirements; scripts in the generated package are future execution entry points, not present during architect review.
- src/types.ts and src/catalog.ts define bounded catalog, synthetic bytes and local types; src/horizon.ts and src/report.ts verify each observed pair; src/proof.ts checks transaction and post-write proof.
- public/index.html, public/view.mjs, public/status.mjs and src/app.ts implement the local visitor flow. src/fixture.ts is offline-only; fixture and live modes are separate.
- src/operator.ts owns one persisted non-secret hash and pure orchestration; src/testnet.ts and src/main.ts isolate real Stellar SDK runtime and writer mode; src/setup.ts prepares and verifies separately gated local setup. .env and .local/ remain ignored and never go to workers, logs, or commits.
- Tests are declared within their tasks; no hidden side effects beyond ordinary ignored npm/browser caches and Git-excluded per-gate state. README is final ordinary task.
- Per Step 0 calendar approval, if a required live capability is unavailable, park the dependent live path, continue permitted offline work, and label the missing proof. The gate lead runs explicitly consented action classes separately; no executor auto-dispatches a key/faucet/transaction step.

---

### Task 1: Initialize the local TypeScript and browser-test package

**Files:**
- Create: `package.json`
- Create: `package-lock.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `src/types.ts`
- Test: `tests/setup.test.mjs`
**Effort:** low
**Model tier:** fast
**Provides:** `type Pins = { publisher: string; translator: string }`, `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`

- [ ] **Step 1: Write the failing test**
      File `tests/setup.test.mjs` (complete contents):
      ```javascript
      import { test } from 'node:test';
      import assert from 'node:assert/strict';
      import { readFileSync } from 'node:fs';
      test('pin and keep local runtime files out of Git', () => {
        const p = JSON.parse(readFileSync('package.json', 'utf8'));
        assert.equal(p.engines.node, '>=22.12.0');
        assert.equal(p.dependencies['@stellar/stellar-sdk'],'17.4.0');
        const ignored = readFileSync('.gitignore','utf8').split(/\r?\n/);
        for (const item of ['.env','.local/','node_modules/']) assert(ignored.includes(item));
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --test tests/setup.test.mjs`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `package.json` (complete contents):
      ```json
      {
        "name": "locale-latch",
        "private": true,
        "version": "0.1.0",
        "type": "module",
        "engines": {
          "node": ">=22.12.0"
        },
        "scripts": {
          "start": "node --experimental-strip-types src/main.ts",
          "check": "tsc --noEmit",
          "test:offline": "node --experimental-strip-types --test tests/*.test.ts tests/*.test.mjs"
        },
        "dependencies": {
          "@stellar/stellar-sdk": "17.4.0",
          "qrcode": "1.5.4"
        },
        "devDependencies": {
          "@types/node": "22.15.3",
          "@types/qrcode": "1.5.5",
          "typescript": "5.9.3",
          "playwright": "1.60.0",
          "jsqr": "1.4.0",
          "pngjs": "7.0.0"
        }
      }
      ```
      File `tsconfig.json` (complete contents):
      ```json
      {"compilerOptions":{"target":"ES2022","module":"NodeNext","moduleResolution":"NodeNext","strict":true,"noEmit":true,"allowImportingTsExtensions":true,"types":["node"],"esModuleInterop":true},"include":["src/**/*.ts"]}
      ```
      File `.gitignore` (complete contents):
      ```text
      .env
      .local/
      node_modules/
      playwright-report/
      test-results/
      ```
      File `src/types.ts` (complete contents):
      ```ts
      export type Pins = { publisher: string; translator: string };
      export type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> };
      ```
      Run `npm install --no-audit --no-fund` once from the project to generate package-lock.json; no key, service sign-in, browser installation or testnet action.

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --test tests/setup.test.mjs && npm run check && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `chore: initialize local Locale Latch package`

---

### Task 2: Bind two known flyer editions to immutable byte fixtures

**Files:**
- Create: `src/catalog.ts`
- Test: `tests/catalog.test.ts`

**Depends on:** Task 1
**Effort:** medium
**Model tier:** top
**Provides:** `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `parseSelection(params: URLSearchParams): Selection | null`, `digest(bytes: string): Buffer`, `base64(input: unknown, size: number): Buffer | null`, `const catalog: Record<NoticeId, Notice>`, `type NoticeId = "room-change" | "garden-chat"`, `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`

- [ ] **Step 1: Write the failing test**
      File `tests/catalog.test.ts` (complete contents):
      ```ts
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/catalog.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/catalog.ts` (complete contents):
      ```ts
      import { createHash } from 'node:crypto';
      export type NoticeId='room-change'|'garden-chat';
      export type Notice={ title:string; r1:string; r2:string|null; es:string };
      export type Selection={notice:NoticeId;locale:'es';edition:'e1'};
      export const catalog:Record<NoticeId,Notice>={
       'room-change':{title:'Making Workshop',r1:'Making workshop is in Room 2.',r2:'Making workshop is in Room 4.',es:'El taller de creación es en la sala 2.'},
       'garden-chat':{title:'Garden Chat',r1:'Garden chat meets in the courtyard.',r2:null,es:'La charla de jardinería es en el patio.'}
      };
      export function digest(bytes:string):Buffer {return createHash('sha256').update(Buffer.from(bytes,'utf8')).digest();}
      export function base64(input:unknown,size:number):Buffer|null {
       if(typeof input!=='string')return null;
       const b=Buffer.from(input,'base64');
       return b.length===size&&b.toString('base64')===input?b:null;
      }
      export function sourceKey(notice:string):string{return 'll:v1:source:'+notice;}
      export function editionKey(notice:string,locale:string,edition:string):string{return 'll:v1:edition:'+notice+':'+locale+':'+edition;}
      export function parseSelection(params:URLSearchParams):Selection|null{
       const keys=[...params.keys()];const notice=params.get('notice');
       if(keys.length!==3||new Set(keys).size!==3||params.get('locale')!=='es'||params.get('edition')!=='e1')return null;
       if(notice!=='room-change'&&notice!=='garden-chat')return null;
       return {notice,locale:'es',edition:'e1'};
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/catalog.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: bind exact synthetic flyer editions`

---

### Task 3: Read one recent shared Horizon observation

**Files:**
- Create: `src/horizon.ts`
- Test: `tests/horizon.test.ts`

**Depends on:** Task 1
**Effort:** high
**Model tier:** top
**Provides:** `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`
**Requires:** `type Pins = { publisher: string; translator: string }`, `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`

- [ ] **Step 1: Write the failing test**
      File `tests/horizon.test.ts` (complete contents):
      ```ts
      import { test } from 'node:test';
      import assert from 'node:assert/strict';
      import { readSnapshot } from '../src/horizon.ts';
      const P='G'+'A'.repeat(55), T='G'+'B'.repeat(55), now=Date.parse('2026-12-22T00:00:00Z');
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/horizon.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/horizon.ts` (complete contents):
      ```ts
      import type { Pins,Snapshot } from './types.ts';
      const origin='https://horizon-testnet.stellar.org';
      function number(s:string|null):number {
       if(!s||!/^[1-9][0-9]*$/.test(s))throw new Error('Malformed Latest-Ledger');
       const n=Number(s);if(!Number.isSafeInteger(n))throw new Error('Unsafe watermark');return n;
      }
      function map(value:unknown):Record<string,string>{
       if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid account data');
       const entries=Object.entries(value);
       if(entries.some(([,v])=>typeof v!=='string'))throw new Error('Invalid account data value');
       return Object.fromEntries(entries) as Record<string,string>;
      }
      export async function readSnapshot(pins:Pins,fetcher:typeof fetch=fetch,now:()=>number=Date.now):Promise<Snapshot>{
       if(![pins.publisher,pins.translator].every(p=>/^G[A-Z2-7]{55}$/.test(p))||pins.publisher===pins.translator)
        throw new Error('Invalid pinned actors');
       const deadline=now()+10_000;
       async function read(path:string){const ms=deadline-now();if(ms<=0)throw new Error('Read deadline');
        const r=await fetcher(origin+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(ms)});
        if(!r.ok)throw new Error('Testnet read unavailable');
        const data:unknown=await r.json();
        if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Malformed Testnet response');
        return {r,data:data as Record<string,unknown>};}
       async function account(pin:string){
        const {r,data}=await read('/accounts/'+pin);
        if(data.account_id!==pin)throw new Error('Unexpected account');
        return {n:number(r.headers.get('Latest-Ledger')),d:map(data.data)};
       }
       for(let attempt=0;attempt<2;attempt++){
        const [p,t]=await Promise.all([account(pins.publisher),account(pins.translator)]);
        if(p.n!==t.n)continue;
        const {data}=await read('/ledgers/'+p.n);
        const closeMs=typeof data.closed_at==='string'?Date.parse(data.closed_at):NaN;
        const observed=now();
        if(data.sequence!==p.n||!Number.isFinite(closeMs)||closeMs>observed+5000||closeMs+30_000<=observed||observed>deadline)
         throw new Error('Unacceptable ledger close');
        return {ledger:p.n,closeMs,expiresMs:closeMs+30_000,source:p.d,edition:t.d};
       }
       throw new Error('Accounts not observed in a shared ledger');
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/horizon.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: require a shared recent Testnet observation`

---

### Task 4: Classify the two notices without authenticating paper

**Files:**
- Create: `src/report.ts`
- Test: `tests/report.test.ts`

**Depends on:** Task 1, Task 2, Task 3
**Effort:** medium
**Model tier:** top
**Provides:** `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `emptyReport(mode: Mode, state: "unavailable" | "mismatched"): Report`, `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`
**Requires:** `type Pins = { publisher: string; translator: string }`, `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`, `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `digest(bytes: string): Buffer`, `base64(input: unknown, size: number): Buffer | null`, `const catalog: Record<NoticeId, Notice>`, `type NoticeId = "room-change" | "garden-chat"`, `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`
- `sourceKey(notice: string): string`
- `editionKey(notice: string, locale: string, edition: string): string`
- `digest(bytes: string): Buffer`
- `base64(input: unknown, size: number): Buffer | null`
- `const catalog: Record<NoticeId, Notice>`
- `type NoticeId = "room-change" | "garden-chat"`
- `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`

- [ ] **Step 1: Write the failing test**
      File `tests/report.test.ts` (complete contents):
      ```ts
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/report.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/report.ts` (complete contents):
      ```ts
      import { base64,catalog,digest,editionKey,sourceKey } from './catalog.ts';
      import type { NoticeId,Selection } from './catalog.ts';
      import type { Pins,Snapshot } from './types.ts';
      export type Mode='live'|'fixture';
      type State='current'|'source-changed'|'mismatched'|'unavailable';
      export type Card={notice:NoticeId; title:string; state:State; translation:string|null; currentSource:string|null; editionSource:string|null; sourceRecord:string|null; editionRecord:string|null; selected:boolean};
      export type Report={mode:Mode;ledger:number|null;ttlMs:number;accounts:string[];cards:Card[]};
      const ids=['room-change','garden-chat'] as const;
      function blank(i:NoticeId,state:State,selected=false):Card{
       return {notice:i,title:catalog[i].title,state,translation:null,currentSource:null,editionSource:null,sourceRecord:null,editionRecord:null,selected};
      }
      export function emptyReport(mode:Mode,state:'unavailable'|'mismatched'):Report{
       return {mode,ledger:null,ttlMs:0,accounts:[],cards:ids.map(i=>blank(i,state))};
      }
      export function toReport(snapshot:Snapshot,pins:Pins,mode:Mode,selection:Selection,now:number):Report{
       if(!Number.isFinite(now)||snapshot.expiresMs<=now||snapshot.closeMs>now+5000)return emptyReport(mode,'unavailable');
       const cards=ids.map(i=>{
        const selected=selection.notice===i,item=catalog[i];
        const s=snapshot.source[sourceKey(i)],t=snapshot.edition[editionKey(i,'es','e1')];
        if(s===undefined||t===undefined)return blank(i,'unavailable',selected);
        const sd=base64(s,32), td=base64(t,64);
        if(!sd||!td||!td.subarray(32).equals(digest(item.es)))return blank(i,'mismatched',selected);
        const versions=[item.r1,...(item.r2?[item.r2]:[])];
        const current=versions.find(v=>digest(v).equals(sd)), prior=versions.find(v=>digest(v).equals(td.subarray(0,32)));
        if(current===undefined||prior===undefined)return blank(i,'mismatched',selected);
        return { ...blank(i,sd.equals(td.subarray(0,32))?'current':'source-changed',selected),translation:item.es,currentSource:current,editionSource:prior,sourceRecord:s,editionRecord:t};
       });
       return {mode,ledger:mode==='live'?snapshot.ledger:null,ttlMs:snapshot.expiresMs-now,accounts:mode==='live'?[pins.publisher,pins.translator]:[],cards};
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/report.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: classify exact flyer editions at observed ledger`

---

### Task 5: Prevent generation races and expired green state

**Files:**
- Create: `public/status.mjs`
- Test: `tests/browser-state.test.mjs`

**Depends on:** Task 4
**Effort:** high
**Model tier:** top
**Provides:** `createGuard(clock: () => number): Guard`

- [ ] **Step 1: Write the failing test**
      File `tests/browser-state.test.mjs` (complete contents):
      ```javascript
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --test tests/browser-state.test.mjs`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `public/status.mjs` (complete contents):
      ```javascript
      export function createGuard(clock){
       let gen=0, active=null, value=null, until=0;
       function invalidate(){gen++;active=null;value=null;until=0;}
       function begin(){invalidate();active={id:gen,start:clock()};return active;}
       function accept(ticket,result){
        if(ticket!==active||ticket.id!==gen||!Number.isFinite(result.ttlMs))return false;
        active=null;const now=clock(),remain=result.ttlMs-(now-ticket.start);
        if(remain<=0)return false;
        value=result;until=now+remain;return true;
       }
       function current(){if(clock()>=until)value=null;return value;}
       return {begin,accept,current,invalidate};
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --test tests/browser-state.test.mjs && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: expire stale and out-of-order visitor results`

---

### Task 6: Serve the local reader and bounded QR routes

**Files:**
- Create: `src/app.ts`
- Create: `public/index.html`
- Create: `public/view.mjs`
- Test: `tests/web-contract.test.ts`

**Depends on:** Task 2, Task 4, Task 5
**Effort:** high
**Model tier:** top
**Provides:** `makeServer(options: Options): Server`, `type Receipt = { hash: string | null; ledger: number | null; paired: boolean; status: string }`
**Requires:** `parseSelection(params: URLSearchParams): Selection | null`, `emptyReport(mode: Mode, state: "unavailable" | "mismatched"): Report`, `createGuard(clock: () => number): Guard`, `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`, `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`

Upstream interfaces (literal):
- `parseSelection(params: URLSearchParams): Selection | null`
- `emptyReport(mode: Mode, state: "unavailable" | "mismatched"): Report`
- `createGuard(clock: () => number): Guard`
- `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`
- `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`

- [ ] **Step 1: Write the failing test**
      File `tests/web-contract.test.ts` (complete contents):
      ```ts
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/web-contract.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/app.ts` (complete contents):
      ```ts
      import { createServer } from 'node:http';
      import type { Server,ServerResponse } from 'node:http';
      import { readFile } from 'node:fs/promises';
      import QRCode from 'qrcode';
      import { parseSelection } from './catalog.ts';
      import type { Selection } from './catalog.ts';
      import { emptyReport } from './report.ts';
      import type { Mode,Report } from './report.ts';
      export type Receipt={hash:string|null;ledger:number|null;paired:boolean;status:string};
      export type Options={mode:Mode;read:(selection:Selection)=>Promise<Report>;publish?:()=>Promise<void>;receipt?:(report:Report)=>Promise<Receipt>};
      const assets={'/':['../public/index.html','text/html; charset=utf-8'],'/status.mjs':['../public/status.mjs','text/javascript; charset=utf-8'],'/view.mjs':['../public/view.mjs','text/javascript; charset=utf-8']} as const;
      function answer(r:ServerResponse,status:number,content:unknown){
       r.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});r.end(JSON.stringify(content));
      }
      export function makeServer(options:Options):Server{
       const srv=createServer(async(req,res)=>{
        try{
         const a=srv.address();
         if(!a||typeof a==='string'||a.address!=='127.0.0.1'){answer(res,403,{error:'Loopback required'});return;}
         const host='127.0.0.1:'+a.port,origin='http://'+host;
         if(req.headers.host!==host){answer(res,403,{error:'Host rejected'});return;}
         const u=new URL(req.url??'/',origin);
         if(u.origin!==origin){answer(res,403,{error:'URL rejected'});return;}
         if(u.pathname==='/operator/publish'&&options.publish&&options.mode==='live'){
          if(req.method!=='POST'||req.headers.origin!==origin||u.search||req.headers['transfer-encoding']||(req.headers['content-length']??'0')!=='0'){
           answer(res,403,{error:'Operator request rejected'});return;
          }
          await options.publish();answer(res,202,{status:'Check Testnet evidence'});return;
         }
         if(req.method!=='GET'){answer(res,404,{error:'Not found'});return;}
         if(Object.hasOwn(assets,u.pathname)){
          const [file,ct]=assets[u.pathname as keyof typeof assets];
          const data=await readFile(new URL(file,import.meta.url));
          res.writeHead(200,{'Content-Type':ct,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(data);return;
         }
         if(u.pathname==='/mode'){answer(res,200,{mode:options.mode,operator:!!options.publish&&options.mode==='live'});return;}
         if(u.pathname==='/qr'||u.pathname==='/check'){
          const selection=parseSelection(u.searchParams);
          if(!selection){answer(res,400,{report:emptyReport(options.mode,'mismatched'),receipt:null});return;}
          if(u.pathname==='/qr'){
           const exact=origin+'/?notice='+selection.notice+'&locale=es&edition=e1';
           res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});res.end(await QRCode.toBuffer(exact,{errorCorrectionLevel:'M',width:320}));return;
          }
          let report=await options.read(selection);
          const since=performance.now();
          let receipt=options.receipt&&options.mode==='live'?await options.receipt(report):null;
          report={...report,ttlMs:Math.max(0,report.ttlMs-(performance.now()-since))};
          if(report.ttlMs<=0&&report.ledger!==null){report=emptyReport(options.mode,'unavailable');if(receipt)receipt={...receipt,paired:false};}
          answer(res,200,{report,receipt});return;
         }
         answer(res,404,{error:'Not found'});
        }catch{if(!res.headersSent)answer(res,503,{report:emptyReport(options.mode,'unavailable'),receipt:null});else res.end();}
       });
       return srv;
      }
      ```
      File `public/index.html` (complete contents):
      ```html
      <!doctype html>
      <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Locale Latch</title><script type="module" src="/view.mjs"></script></head>
      <body><main><h1>Locale Latch</h1><p>Fictional library notices. Edition match does not verify printed paper, translation accuracy, or where a workshop took place.</p>
      <p id="mode">Checking mode</p><nav id="links" aria-label="Sample flyers"></nav><p id="status" aria-live="polite">Checking</p>
      <section id="cards" aria-label="Edition comparisons"></section><button id="refresh">Check now</button>
      <button id="publish" hidden>Publish room change on Stellar Testnet</button><p id="receipt" aria-live="polite"></p></main></body></html>
      ```
      File `public/view.mjs` (complete contents):
      ```javascript
      import {createGuard} from '/status.mjs';
      const guard=createGuard(()=>performance.now());
      const known=['room-change','garden-chat'];
      const statuses={current:'Current edition','source-changed':'Source changed',mismatched:'Edition mismatch',unavailable:'Unable to verify'};
      const get=id=>document.getElementById(id);
      const query=(n)=>'notice='+n+'&locale=es&edition=e1';
      const selection=location.search.slice(1)||query(known[0]);
      for(const n of known){
       const a=document.createElement('a');a.href='/?'+query(n);a.textContent=n;get('links').append(a,' ');
       const img=document.createElement('img');img.src='/qr?'+query(n);img.alt='QR linking to '+n+' Spanish edition e1';img.width=96;img.height=96;get('links').append(img,' ');
      }
      function text(tag,parent,value){const d=document.createElement(tag);d.textContent=value;parent.append(d);return d;}
      function link(parent,url,label){const a=text('a',parent,label);a.href=url;parent.append(' ');}
      let outcome='Checking',historic=null,previous=[];
      function render(){
       const active=guard.current(); const report=active?.report;
       const next=[active,historic,outcome];if(next.every((item,i)=>previous[i]===item))return;previous=next;
       get('cards').replaceChildren();get('status').textContent=report?(report.mode==='fixture'?'Fixture comparison':'Verified observation available'):outcome;
       if(!report&&outcome==='Verified observation available')get('status').textContent='Observation expired — check again';
       if(report){
        const live=report.mode==='live'&&report.ledger!==null;
        for(const c of report.cards){
         const card=text('article',get('cards'),'');text('h2',card,c.title+(c.selected?' (selected flyer)':''));
         const label=(statuses[c.state]??statuses.unavailable);
         text('p',card,live?label+' as of Testnet ledger '+report.ledger:'Offline example: '+label);
         if(c.translation)text('p',card,'Printed-language edition text: '+c.translation);
         if(c.editionSource)text('p',card,'Edition source: '+c.editionSource);
         if(c.currentSource)text('p',card,'Observed publisher source: '+c.currentSource);
         if(live){
          link(card,'https://horizon-testnet.stellar.org/ledgers/'+report.ledger,'Observed ledger');
          report.accounts.forEach((id,i)=>{if(/^G[A-Z2-7]{55}$/.test(id))link(card,'https://horizon-testnet.stellar.org/accounts/'+id,i?'Approved translator':'Publisher');});
         }
        }
       }
       const receipt=get('receipt');receipt.replaceChildren();
       if(historic?.hash&&/^[a-f0-9]{64}$/.test(historic.hash)&&historic.ledger!==null){
        link(receipt,'https://horizon-testnet.stellar.org/transactions/'+historic.hash,'Historical Testnet transaction');
        receipt.append(' Confirmed ledger '+historic.ledger+'. ');
       }
       if(active?.receipt?.paired&&report?.mode==='live')receipt.append('Update and unchanged control observed together at ledger '+report.ledger+'.');
       else if(historic)receipt.append(historic.ledger===null?historic.status:'No current verified update/control pair.');
      }
      async function refresh(){
       const t=guard.begin();const currentTicket=t;
       refresh.ticket=t;refresh.pending=true;
       outcome='Checking';render();
       try{
        const response=await fetch('/check?'+selection,{cache:'no-store'});
        const d=await response.json();if(refresh.ticket!==currentTicket)return;
        historic=d.receipt;
        if(d.report.ttlMs>0&&guard.accept(t,{report:d.report,receipt:d.receipt,ttlMs:d.report.ttlMs})){
         outcome='Verified observation available';render();return;
        }
        outcome=d.report.cards.every(c=>c.state==='mismatched')?'Edition mismatch':'Unable to verify';
       }catch{if(refresh.ticket!==currentTicket)return;outcome='Unable to verify';}
       finally{if(refresh.ticket===currentTicket)refresh.pending=false;}
       render();
      }
      fetch('/mode').then(r=>r.json()).then(m=>{
       get('mode').textContent=m.mode==='fixture'?'OFFLINE FIXTURE — no testnet proof':'Stellar Testnet';
       get('publish').hidden=!m.operator;
      }).catch(()=>{get('mode').textContent='Mode unavailable';});
      get('refresh').addEventListener('click',refresh);
      get('publish').addEventListener('click',async()=>{
       if(!confirm('Publish the one fictional room change on Stellar Testnet?'))return;
       guard.invalidate();refresh.ticket=null;refresh.pending=false;historic=null;outcome='Checking Testnet publication';render();
       try{await fetch('/operator/publish',{method:'POST'});}catch{/* reconcile by recorded hash, never automatically repeat */}
       await refresh();
      });
      addEventListener('focus',render);document.addEventListener('visibilitychange',render);
      setInterval(render,250);setInterval(()=>{if(!document.hidden&&!refresh.pending)refresh();},8000);refresh();
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/web-contract.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: add local reader and edition QR routes`

---

### Task 7: Integrate offline browser verification and QR decoding

**Files:**
- Create: `src/fixture.ts`
- Test: `tests/offline-browser.test.mjs`

**Depends on:** Task 1, Task 2, Task 4, Task 6
**Effort:** medium
**Model tier:** standard
**Provides:** `fixture(): Snapshot`, `fixtureReader(selection: Selection, changed?: boolean): Promise<Report>`
**Requires:** `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `digest(bytes: string): Buffer`, `const catalog: Record<NoticeId, Notice>`, `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `makeServer(options: Options): Server`, `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`, `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`, `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`

Upstream interfaces (literal):
- `sourceKey(notice: string): string`
- `editionKey(notice: string, locale: string, edition: string): string`
- `digest(bytes: string): Buffer`
- `const catalog: Record<NoticeId, Notice>`
- `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`
- `makeServer(options: Options): Server`
- `type Selection = { notice: NoticeId; locale: "es"; edition: "e1" }`
- `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`
- `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`

Require a verified Chromium on the build machine (managed Playwright Chromium or explicit CHROMIUM_EXECUTABLE); an unavailable browser fails this gate, rather than quietly omitting browser checks. No external website is used.

- [ ] **Step 1: Write the failing test**
      File `tests/offline-browser.test.mjs` (complete contents):
      ```javascript
      import { test } from 'node:test';
      import assert from 'node:assert/strict';
      import { once } from 'node:events';
      import { chromium } from 'playwright';
      import jsQR from 'jsqr';
      import { PNG } from 'pngjs';
      import { makeServer } from '../src/app.ts';
      import { fixtureReader } from '../src/fixture.ts';
      test('offline visitor sees both editions and correctly decodable QR, never live evidence',async()=>{
       const q='notice=room-change&locale=es&edition=e1';
       let delayed=false, testAge=false;
       const s=makeServer({mode:'fixture',read:async(sel)=>{
        if(delayed)await new Promise(r=>setTimeout(r,100));
        const m=await fixtureReader(sel,true);
        return testAge?{...m,ttlMs:800}:m;
       }});
       s.listen(0,'127.0.0.1');await once(s,'listening');
       const origin='http://127.0.0.1:'+s.address().port;
       const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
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
       s.listen(0,'127.0.0.1');await once(s,'listening');
       const origin='http://127.0.0.1:'+s.address().port;
       const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
       try{
        const page=await browser.newPage();
        const fixture=await fixtureReader({notice:'room-change',locale:'es',edition:'e1'},true);
        await page.route('**/check?**',r=>r.fulfill({json:{report:{...fixture,mode:'live',ledger:9,ttlMs:1300},receipt:{hash:'a'.repeat(64),ledger:8,paired:true,status:'Synthetic test double'}}}));
        await page.goto(origin);
        await page.getByText('Update and unchanged control observed together at ledger 9.').waitFor();
        await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}));
        await page.waitForTimeout(1450);
        await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
        assert.equal(await page.getByRole('link',{name:'Historical Testnet transaction'}).count(),1);
        assert.equal(await page.getByText('Update and unchanged control observed together at ledger 9.').count(),0);
        assert.equal(await page.getByText('Current edition as of Testnet ledger 9').count(),0);
       }finally{await browser.close();s.closeAllConnections();s.close();}
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/offline-browser.test.mjs`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/fixture.ts` (complete contents):
      ```ts
      import { catalog,digest,editionKey,sourceKey } from './catalog.ts';
      import type { Selection } from './catalog.ts';
      import { toReport } from './report.ts';
      import type { Report } from './report.ts';
      import type { Snapshot } from './types.ts';
      export function fixture():Snapshot{
       const n=Date.now(),ids=['room-change','garden-chat'] as const;
       const source=Object.fromEntries(ids.map(i=>[sourceKey(i),digest(catalog[i].r1).toString('base64')]));
       const edition=Object.fromEntries(ids.map(i=>[editionKey(i,'es','e1'),Buffer.concat([digest(catalog[i].r1),digest(catalog[i].es)]).toString('base64')]));
       return {ledger:1,closeMs:n,expiresMs:n+30_000,source,edition};
      }
      export async function fixtureReader(selection:Selection,changed=false):Promise<Report>{
       const f=fixture();
       if(changed)f.source[sourceKey('room-change')]=digest(catalog['room-change'].r2!).toString('base64');
       return toReport(f,{publisher:'',translator:''},'fixture',selection,Date.now());
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/offline-browser.test.mjs && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `test: verify the fixture and browser paths without live evidence`

---

### Task 8: Validate a successful transaction and coherent target/control pair

**Files:**
- Create: `src/proof.ts`
- Test: `tests/proof.test.ts`

**Depends on:** Task 2, Task 4
**Effort:** high
**Model tier:** top
**Provides:** `confirmedLedger(hash: string, publisher: string, key: string, value: string, tx: unknown, operations: unknown): number | null`, `confirmedPair(report: Report, expected: PairBytes, ledger: number, now: number): boolean`
**Requires:** `base64(input: unknown, size: number): Buffer | null`, `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`

Upstream interfaces (literal):
- `base64(input: unknown, size: number): Buffer | null`
- `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`
- `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`

The function’s now argument is the nonnegative monotonic elapsed milliseconds since the supplied report, not Unix wall clock. No transactions and no network in this acceptance test.

- [ ] **Step 1: Write the failing test**
      File `tests/proof.test.ts` (complete contents):
      ```ts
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
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/proof.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/proof.ts` (complete contents):
      ```ts
      import { base64 } from './catalog.ts';
      import type { Report } from './report.ts';
      export type PairBytes={targetSource:string;targetEdition:string;controlSource:string;controlEdition:string};
      function object(v:unknown):Record<string,unknown>|null{
       return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
      }
      export function confirmedLedger(hash:string,publisher:string,key:string,value:string,tx:unknown,operations:unknown):number|null{
       const t=object(tx);
       if(!t||!/^[a-f0-9]{64}$/.test(hash)||t.hash!==hash||t.source_account!==publisher||t.successful!==true||t.operation_count!==1||
          typeof t.ledger!=='number'||!Number.isSafeInteger(t.ledger)||t.ledger<1||!Array.isArray(operations)||operations.length!==1)return null;
       const o=object(operations[0]);
       const expected=base64(value,32),actual=base64(o?.value,32);
       if(!o||o.type!=='manage_data'||o.transaction_hash!==hash||o.transaction_successful!==true||o.source_account!==publisher||o.name!==key||
          !expected||!actual||!expected.equals(actual))return null;
       return t.ledger;
      }
      export function confirmedPair(report:Report,expected:PairBytes,ledger:number,now:number):boolean{
       if(report.mode!=='live'||report.ledger===null||report.ledger<ledger||!Number.isFinite(now)||now<0||report.ttlMs<=now||report.cards.length!==2)return false;
       const t=report.cards.find(c=>c.notice==='room-change'),c=report.cards.find(c=>c.notice==='garden-chat');
       return t?.state==='source-changed'&&t.sourceRecord===expected.targetSource&&t.editionRecord===expected.targetEdition&&
              c?.state==='current'&&c.sourceRecord===expected.controlSource&&c.editionRecord===expected.controlEdition;
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/proof.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: verify effective publication and unchanged control`

---

### Task 9: Persist a single pending publication and reconcile after restart

**Files:**
- Create: `src/operator.ts`
- Test: `tests/operator.test.ts`

**Depends on:** Task 1, Task 2, Task 4, Task 6, Task 7, Task 8
**Effort:** high
**Model tier:** top
**Provides:** `operator(pins: Pins, file: string, adapter: Adapter): Operator`, `type Adapter = { observe: () => Promise<Snapshot>; prepare: (key: string, value: Buffer) => Promise<{ hash: string; payload: string }>; send: (payload: string) => Promise<void>; lookup: (hash: string) => Promise<{ tx: unknown; operations: unknown } | null> }`
**Requires:** `type Pins = { publisher: string; translator: string }`, `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`, `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `digest(bytes: string): Buffer`, `const catalog: Record<NoticeId, Notice>`, `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `confirmedLedger(hash: string, publisher: string, key: string, value: string, tx: unknown, operations: unknown): number | null`, `confirmedPair(report: Report, expected: PairBytes, ledger: number, now: number): boolean`, `fixture(): Snapshot`, `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`, `type Receipt = { hash: string | null; ledger: number | null; paired: boolean; status: string }`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `type Snapshot = { ledger: number; closeMs: number; expiresMs: number; source: Record<string,string>; edition: Record<string,string> }`
- `sourceKey(notice: string): string`
- `editionKey(notice: string, locale: string, edition: string): string`
- `digest(bytes: string): Buffer`
- `const catalog: Record<NoticeId, Notice>`
- `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`
- `confirmedLedger(hash: string, publisher: string, key: string, value: string, tx: unknown, operations: unknown): number | null`
- `confirmedPair(report: Report, expected: PairBytes, ledger: number, now: number): boolean`
- `fixture(): Snapshot`
- `type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] }`
- `type Receipt = { hash: string | null; ledger: number | null; paired: boolean; status: string }`

The adapter test uses fixture-only payload strings, no secret, signature, Testnet request or network. The race test reopens the object over the same local receipt file to prove the process-restart boundary.

- [ ] **Step 1: Write the failing test**
      File `tests/operator.test.ts` (complete contents):
      ```ts
      import { test } from 'node:test';import assert from 'node:assert/strict';
      import { mkdtemp,rm } from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
      import { operator } from '../src/operator.ts';import type { Adapter } from '../src/operator.ts';
      import { fixture } from '../src/fixture.ts';import { toReport } from '../src/report.ts';
      import {catalog,digest,sourceKey} from '../src/catalog.ts';
      test('double click, uncertain send and process-style reopen never create a second send',async()=>{
       const dir=await mkdtemp(join(tmpdir(),'ll-restart-')), file=join(dir,'pending.json');
       const pins={publisher:'publisher',translator:'translator'},hash='a'.repeat(64),sel={notice:'room-change',locale:'es',edition:'e1'} as const;
       let submits=0,builds=0;const value=digest(catalog['room-change'].r2!).toString('base64');
       const adapter:Adapter={
        observe:async()=>fixture(),prepare:async()=>{builds++;return {hash,payload:'fixture-only'};},
        send:async()=>{submits++;throw Error('lost response');},
        lookup:async()=>({tx:{hash,source_account:pins.publisher,successful:true,ledger:11,operation_count:1},
         operations:[{type:'manage_data',transaction_hash:hash,transaction_successful:true,source_account:pins.publisher,name:sourceKey('room-change'),value}]})
       };
       try{
        const first=operator(pins,file,adapter);
        await Promise.all([first.publish(),first.publish()]);
        const reopened=operator(pins,file,adapter);
        await reopened.publish();assert.equal(builds,1);assert.equal(submits,1);
        const f=fixture();f.ledger=11;f.source[sourceKey('room-change')]=value;
        const r=toReport(f,pins,'live',sel,Date.now());
        assert.equal((await reopened.receipt(r)).paired,true);
        r.cards[1].sourceRecord='modified';
        const historical=await reopened.receipt(r);assert.equal(historical.ledger,11);assert.equal(historical.paired,false);
        r.ttlMs=0;assert.equal((await reopened.receipt(r)).paired,false);
       }finally{await rm(dir,{recursive:true,force:true});}
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/operator.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/operator.ts` (complete contents):
      ```ts
      import {readFile,writeFile} from 'node:fs/promises';
      import {catalog,digest,sourceKey} from './catalog.ts';
      import {toReport} from './report.ts';
      import {confirmedLedger,confirmedPair} from './proof.ts';
      import type {Pins,Snapshot} from './types.ts';
      import type {Report} from './report.ts';
      import type {Receipt} from './app.ts';
      export type Adapter={
       observe:()=>Promise<Snapshot>;
       prepare:(key:string,value:Buffer)=>Promise<{hash:string;payload:string}>;
       send:(payload:string)=>Promise<void>;
       lookup:(hash:string)=>Promise<{tx:unknown;operations:unknown}|null>;
      };
      export type Operator={publish:()=>Promise<void>;receipt:(report:Report)=>Promise<Receipt>};
      const target=catalog['room-change'],control=catalog['garden-chat'];
      const expected={
       targetSource:digest(target.r2!).toString('base64'),targetEdition:Buffer.concat([digest(target.r1),digest(target.es)]).toString('base64'),
       controlSource:digest(control.r1).toString('base64'),controlEdition:Buffer.concat([digest(control.r1),digest(control.es)]).toString('base64')
      };
      const sel={notice:'room-change',locale:'es',edition:'e1'} as const;
      const noReceipt={hash:null,ledger:null,paired:false,status:'No publication receipt'};
      export function operator(pins:Pins,file:string,adapter:Adapter):Operator{
       let busy=false;
       async function existing():Promise<string|null>{
        let raw:string;
        try{raw=await readFile(file,'utf8');}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw Error('Receipt storage unavailable');}
        const o:unknown=JSON.parse(raw);
        if(!o||typeof o!=='object'||Object.keys(o).length!==1||!('hash'in o)||typeof o.hash!=='string'||!/^[a-f0-9]{64}$/.test(o.hash))
         throw Error('Malformed receipt; do not send');
        return o.hash;
       }
       return {
        async publish(){
         if(busy)return;
         busy=true;
         try{
          if(await existing())return;
          const r=toReport(await adapter.observe(),pins,'live',sel,Date.now());
          if(r.cards.some(c=>c.state!=='current')||r.cards[0].sourceRecord!==digest(target.r1).toString('base64')||
             r.cards[0].editionRecord!==expected.targetEdition||r.cards[1].sourceRecord!==expected.controlSource||
             r.cards[1].editionRecord!==expected.controlEdition)throw Error('Initial demo scenario not verified');
          const {hash,payload}=await adapter.prepare(sourceKey('room-change'),digest(target.r2!));
          if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid generated hash');
          await writeFile(file,JSON.stringify({hash})+'\n',{flag:'wx',mode:0o600});
          try{await adapter.send(payload);}catch{/* keep the exact pending hash for reconciliation */}
         }finally{busy=false;}
        },
        async receipt(report){
         const at=performance.now(),hash=await existing();if(!hash)return noReceipt;
         let lookup=null;
         try{lookup=await adapter.lookup(hash);}catch{/* pending, no second submission */}
         const l=lookup?confirmedLedger(hash,pins.publisher,sourceKey('room-change'),expected.targetSource,lookup.tx,lookup.operations):null;
         const paired=l!==null&&confirmedPair(report,expected,l,performance.now()-at);
         return {hash,ledger:l,paired,status:l===null?'Pending or unverified Testnet transaction':'Historical confirmed Testnet transaction'};
        }
       };
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `node --experimental-strip-types --test tests/operator.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: reconcile one publication by durable hash`

---

### Task 10: Connect the local runtime to the supported Stellar SDK

**Files:**
- Create: `src/main.ts`
- Create: `src/testnet.ts`
- Test: `tests/runtime-boundaries.test.ts`

**Depends on:** Task 1, Task 3, Task 4, Task 6, Task 7, Task 8, Task 9
**Effort:** high
**Model tier:** top
**Provides:** `makeMain(args: string[], env: NodeJS.ProcessEnv): Promise<Server>`
**Requires:** `type Pins = { publisher: string; translator: string }`, `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`, `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `emptyReport(mode: Mode, state: "unavailable" | "mismatched"): Report`, `makeServer(options: Options): Server`, `fixtureReader(selection: Selection, changed?: boolean): Promise<Report>`, `operator(pins: Pins, file: string, adapter: Adapter): Operator`, `type Adapter = { observe: () => Promise<Snapshot>; prepare: (key: string, value: Buffer) => Promise<{ hash: string; payload: string }>; send: (payload: string) => Promise<void>; lookup: (hash: string) => Promise<{ tx: unknown; operations: unknown } | null> }`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`
- `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`
- `emptyReport(mode: Mode, state: "unavailable" | "mismatched"): Report`
- `makeServer(options: Options): Server`
- `fixtureReader(selection: Selection, changed?: boolean): Promise<Report>`
- `operator(pins: Pins, file: string, adapter: Adapter): Operator`
- `type Adapter = { observe: () => Promise<Snapshot>; prepare: (key: string, value: Buffer) => Promise<{ hash: string; payload: string }>; send: (payload: string) => Promise<void>; lookup: (hash: string) => Promise<{ tx: unknown; operations: unknown } | null> }`

Conservative human gating for authoring key-handling code. The planned acceptance is offline/invalid-input and exact unsigned canonical-ID checks only, does not load a real key, start the writer, hit a public endpoint, install, sign or send. The app later receives only the publisher variable through Node’s process-local env-file mode after initialization; no user-level environment persists.

- [ ] **Step 1: Write the failing test**
      File `tests/runtime-boundaries.test.ts` (complete contents):
      ```ts
      import { test } from 'node:test';import assert from 'node:assert/strict';

      import { makeMain } from '../src/main.ts';
      import { verifiedSigner } from '../src/testnet.ts';
      test('fixture and operator cannot mix, invalid modes fail before any public request',async()=>{
       await assert.rejects(makeMain(['--fixture','--operator'],{}));
       await assert.rejects(makeMain(['--mainnet'],{}));
       assert.throws(()=>verifiedSigner(undefined,'bad'));
       const fixture=await makeMain(['--fixture'],{});
       assert.equal(fixture.listening,false);fixture.close();
      });
      import { Account, BASE_FEE, Networks, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
      test('unsigned SDK transaction has a canonical offline receipt ID',()=>{
       const pub=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,7));
       const tx=new TransactionBuilder(new Account(pub,'0'),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
        .addOperation(Operation.manageData({name:'ll:v1:source:room-change',value:Buffer.from('unsigned-only')})).setTimeout(0).build();
       assert.equal(tx.signatures.length,0);
       assert(tx.hash() instanceof Uint8Array);
       const id=Buffer.from(tx.hash()).toString('hex');
       assert.match(id,/^[a-f0-9]{64}$/);
       assert.equal(id,'5bc296bae9bfd64b2e6f3ebad1d484dcbcb951f7e9454d72ba7fed5ac6f9e89b');
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/runtime-boundaries.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/testnet.ts` (complete contents):
      ```ts
      import { BASE_FEE,Horizon,Keypair,Networks,Operation,StrKey,TransactionBuilder } from '@stellar/stellar-sdk';
      import { readSnapshot } from './horizon.ts';
      import type { Pins } from './types.ts';
      import type { Adapter } from './operator.ts';
      export const testnet='https://horizon-testnet.stellar.org';
      export function verifiedSigner(input:string|undefined,pub:string):Keypair{
       if(!input||!StrKey.isValidEd25519SecretSeed(input)||!StrKey.isValidEd25519PublicKey(pub))throw Error('Testnet signer unavailable');
       const signer=Keypair.fromSecret(input);
       if(signer.publicKey()!==pub)throw Error('Testnet signer mismatch');
       return signer;
      }
      export function lensAdapter(pins:Pins,signer?:Keypair):Adapter{
       const server=new Horizon.Server(testnet);
       return {
        observe:()=>readSnapshot(pins),
        async prepare(key,value){
         if(!signer||signer.publicKey()!==pins.publisher)throw Error('Publisher not authorized');
         const account=await server.loadAccount(pins.publisher);
         const t=new TransactionBuilder(account,{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
          .addOperation(Operation.manageData({name:key,value})).setTimeout(30).build();
         t.sign(signer);return {hash:Buffer.from(t.hash()).toString('hex'),payload:t.toEnvelope().toXDR('base64')};
        },
        async send(payload){
         if(!signer)throw Error('Publisher not authorized');
         const r=await fetch(testnet+'/transactions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12_000),body:new URLSearchParams({tx:payload})});
         if(!r.ok)throw Error('Testnet send not confirmed');
        },
        async lookup(hash){
         if(!/^[a-f0-9]{64}$/.test(hash))return null;
         const opts={cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)} as const;
         const r=await fetch(testnet+'/transactions/'+hash,opts);if(!r.ok)return null;
         const o=await fetch(testnet+'/transactions/'+hash+'/operations?limit=2',opts);if(!o.ok)return null;
         const records=(await o.json())?._embedded?.records;
         return {tx:await r.json(),operations:Array.isArray(records)?records:null};
        }
       };
      }
      ```
      File `src/main.ts` (complete contents):
      ```ts
      import {readFile} from 'node:fs/promises';
      import {resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      import {StrKey} from '@stellar/stellar-sdk';
      import {makeServer} from './app.ts';
      import type {Server} from 'node:http';
      import {fixtureReader} from './fixture.ts';
      import {readSnapshot} from './horizon.ts';
      import {emptyReport,toReport} from './report.ts';
      import {lensAdapter,verifiedSigner} from './testnet.ts';
      import {operator} from './operator.ts';
      import type {Pins} from './types.ts';
      export async function makeMain(args:string[],env:NodeJS.ProcessEnv):Promise<Server>{
       if(args.length>1||args.some(x=>!['--fixture','--operator'].includes(x)))throw Error('Select read-only, fixture, or gated operator');
       if(args[0]==='--fixture')return makeServer({mode:'fixture',read:s=>fixtureReader(s,true)});
       const pins=JSON.parse(await readFile('.local/pins.json','utf8')) as Pins;
       if(![pins.publisher,pins.translator].every(k=>typeof k==='string'&&StrKey.isValidEd25519PublicKey(k))||pins.publisher===pins.translator)
        throw Error('Configure the two separate project Testnet actors');
       const writer=args[0]==='--operator';
       if(writer&&env.LL_TRANSLATOR_SEED)throw Error('Translator secret cannot enter the serving process');
       const signer=writer?verifiedSigner(env.LL_PUBLISHER_SEED,pins.publisher):undefined;
       const local=operator(pins,'.local/pending.json',lensAdapter(pins,signer));
       return makeServer({mode:'live',
        read:async s=>{try{return toReport(await readSnapshot(pins),pins,'live',s,Date.now());}catch{return emptyReport('live','unavailable');}},
        publish:writer?local.publish:undefined,receipt:local.receipt});
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       makeMain(process.argv.slice(2),process.env).then(app=>app.listen(8787,'127.0.0.1',()=>console.log('Locale Latch local server is listening on port 8787')))
       .catch(()=>{console.error('Local setup or mode is unavailable; no secrets printed.');process.exitCode=1;});
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `npm run check && node --experimental-strip-types --test tests/runtime-boundaries.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `feat: wire supported Testnet adapter behind operator mode`

---

### Task 11: Prepare explicit Testnet setup and proof commands

**Files:**
- Create: `src/setup.ts`
- Test: `tests/setup-boundaries.test.ts`

**Depends on:** Task 1, Task 2, Task 3, Task 6, Task 7, Task 10
**Effort:** high
**Model tier:** top
**Requires:** `type Pins = { publisher: string; translator: string }`, `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `digest(bytes: string): Buffer`, `const catalog: Record<NoticeId, Notice>`, `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`, `type NoticeId = "room-change" | "garden-chat"`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `sourceKey(notice: string): string`
- `editionKey(notice: string, locale: string, edition: string): string`
- `digest(bytes: string): Buffer`
- `const catalog: Record<NoticeId, Notice>`
- `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`
- `type NoticeId = "room-change" | "garden-chat"`

Author the setup tooling under the key-handling gate; its unit tests check mode names and a deterministic unsigned canonical ID, and never execute a setup command. Friendbot origin was verified via the official Horizon Testnet root discoverability link. Persist only public hashes in the ignored local receipt files; pending initialization is never blindly replayed.

- [ ] **Step 1: Write the failing test**
      File `tests/setup-boundaries.test.ts` (complete contents):
      ```ts
      import { test } from 'node:test';import assert from 'node:assert/strict';import {setupMode} from '../src/setup.ts';
      test('setup is opt-in with a closed test-only command set',()=>{
       for(const x of ['','mainnet','deploy','seed --anything'])assert.throws(()=>setupMode(x));
       for(const x of ['wallets','verify-wallets','fund','verify-funds','seed','verify-seed','verify-live'])assert.equal(setupMode(x),x);
      });
      import { Account, BASE_FEE, Networks, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
      test('unsigned SDK transaction has a canonical offline receipt ID',()=>{
       const pub=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,7));
       const tx=new TransactionBuilder(new Account(pub,'0'),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
        .addOperation(Operation.manageData({name:'ll:v1:source:garden-chat',value:Buffer.from('unsigned-initial')})).setTimeout(0).build();
       assert.equal(tx.signatures.length,0);
       assert(tx.hash() instanceof Uint8Array);
       const id=Buffer.from(tx.hash()).toString('hex');
       assert.match(id,/^[a-f0-9]{64}$/);
       assert.equal(id,'feb9eb1924fdbac3e5f1b108e33db7ad76ef7eebb38356949616da9270c6840c');
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/setup-boundaries.test.ts`
      Expected: FAIL — the new package, module, or feature is absent.

- [ ] **Step 3: Implement the minimum needed**
      File `src/setup.ts` (complete contents):
      ```ts
      import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
      import {resolve} from 'node:path';import {fileURLToPath} from 'node:url';
      import {BASE_FEE,Horizon,Keypair,Networks,Operation,TransactionBuilder,StrKey} from '@stellar/stellar-sdk';
      import {catalog,digest,editionKey,sourceKey} from './catalog.ts';
      import type {NoticeId} from './catalog.ts';
      import {readSnapshot} from './horizon.ts';import type {Pins} from './types.ts';
      const api='https://horizon-testnet.stellar.org';
      const bot='https://friendbot.stellar.org/?addr=';
      const ids=['room-change','garden-chat'] as const;
      const opt={redirect:'error',cache:'no-store'} as const;
      const modes=['wallets','verify-wallets','fund','verify-funds','seed','verify-seed','verify-live'] as const;
      type Mode=(typeof modes)[number];
      export function setupMode(v:string):Mode{if(!(modes as readonly string[]).includes(v))throw Error('Unsupported mode');return v as Mode;}
      async function pins():Promise<Pins>{
       const p=JSON.parse(await readFile('.local/pins.json','utf8')) as Pins;
       if(p.publisher===p.translator||![p.publisher,p.translator].every(x=>StrKey.isValidEd25519PublicKey(x)))throw Error('Invalid local Testnet actor config');
       return p;
      }
      function key(seed:string|undefined,pub:string):Keypair{
       if(!seed||!StrKey.isValidEd25519SecretSeed(seed))throw Error('Missing sealed Testnet actor');
       const k=Keypair.fromSecret(seed);
       if(k.publicKey()!==pub)throw Error('Wrong actor');
       return k;
      }
      function actorKeys(p:Pins){
       return {publisher:key(process.env.LL_PUBLISHER_SEED,p.publisher),translator:key(process.env.LL_TRANSLATOR_SEED,p.translator)};
      }
      const value=(n:NoticeId,role:'publisher'|'translator')=>role==='publisher'?digest(catalog[n].r1):Buffer.concat([digest(catalog[n].r1),digest(catalog[n].es)]);
      const name=(n:NoticeId,role:'publisher'|'translator')=>role==='publisher'?sourceKey(n):editionKey(n,'es','e1');
      async function exists(path:string){try{await stat(path);return true;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return false;throw e;}}
      async function account(addr:string){return fetch(api+'/accounts/'+addr,{...opt,signal:AbortSignal.timeout(6000)});}
      async function execute(m:Mode){
       if(m==='wallets'){
        if(await exists('.env')||await exists('.local/pins.json'))throw Error('Local actor files already exist');
        const publisher=Keypair.random(),translator=Keypair.random();await mkdir('.local',{recursive:true,mode:0o700});
        await writeFile('.env','LL_PUBLISHER_SEED='+publisher.secret()+'\nLL_TRANSLATOR_SEED='+translator.secret()+'\n',{flag:'wx',mode:0o600});
        await writeFile('.local/pins.json',JSON.stringify({publisher:publisher.publicKey(),translator:translator.publicKey()})+'\n',{flag:'wx',mode:0o600});
        return;
       }
       const p=await pins();
       if(m==='verify-wallets'){
        const mode=(await stat('.env')).mode;
        if((mode&0o077)!==0)throw Error('Loose secret file mode');
        actorKeys(p);return;
       }
       if(m==='fund'||m==='verify-funds'){
        for(const a of [p.publisher,p.translator]){
         const ar=await account(a);
         if(ar.ok){const x=await ar.json();if(x.account_id!==a||!x.balances?.some((b:{asset_type:string;balance:string})=>b.asset_type==='native'&&Number(b.balance)>=3))throw Error('Faucet reserve not confirmed');continue;}
         if(m!=='fund'||ar.status!==404)throw Error('Actor funding unverified');
         const f=await fetch(bot+encodeURIComponent(a),{...opt,signal:AbortSignal.timeout(10_000)});
         if(!f.ok)throw Error('Faucet not confirmed; recheck account before retry');
        }
        return;
       }
       if(m==='seed'){
        const actors=actorKeys(p);const server=new Horizon.Server(api);
        for(const role of ['publisher','translator'] as const){
         const s=await readSnapshot(p),data=role==='publisher'?s.source:s.edition;
         if(ids.every(n=>data[name(n,role)]===value(n,role).toString('base64')))continue;
         if(ids.some(n=>data[name(n,role)]!==undefined))throw Error('Unexpected existing demo data; stop');
         const a=await server.loadAccount(p[role]);
         const b=new TransactionBuilder(a,{fee:BASE_FEE,networkPassphrase:Networks.TESTNET}).setTimeout(30);
         for(const n of ids)b.addOperation(Operation.manageData({name:name(n,role),value:value(n,role)}));
         const tx=b.build();tx.sign(actors[role]);
         await writeFile('.local/seed-'+role+'.json',JSON.stringify({hash:Buffer.from(tx.hash()).toString('hex')})+'\n',{flag:'wx',mode:0o600});
         const r=await fetch(api+'/transactions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12_000),body:new URLSearchParams({tx:tx.toEnvelope().toXDR('base64')})});
         if(!r.ok)throw Error('Seed not confirmed; reconcile the persisted hash before further work');
         const receipt=await r.json();
         if(receipt.successful!==true||receipt.hash!==Buffer.from(tx.hash()).toString('hex'))throw Error('Seed response unverified');
        }
        return;
       }
       if(m==='verify-seed'){
        const s=await readSnapshot(p);
        for(const role of ['publisher','translator'] as const)
         if(!ids.every(n=>(role==='publisher'?s.source:s.edition)[name(n,role)]===value(n,role).toString('base64')))throw Error('Initial target/control pair not verified');
        return;
       }
       const local='http://127.0.0.1:8787/check?notice=room-change&locale=es&edition=e1';
       const r=await fetch(local,{...opt,signal:AbortSignal.timeout(18_000)});if(!r.ok)throw Error('No checked live result');
       const x=await r.json(),v=x.report,proof=x.receipt;
       if(v?.mode!=='live'||!(v.ttlMs>0)||!Number.isSafeInteger(v.ledger)||!proof?.paired||!Number.isSafeInteger(proof.ledger)||
        v.ledger<proof.ledger||typeof proof.hash!=='string'||!/^[a-f0-9]{64}$/.test(proof.hash)||
        v.cards?.[0]?.notice!=='room-change'||v.cards?.[0]?.state!=='source-changed'||
        v.cards?.[1]?.notice!=='garden-chat'||v.cards?.[1]?.state!=='current')throw Error('Post-write proof unverified');
       console.log('Testnet transaction '+proof.hash+'; transaction ledger '+proof.ledger+'; common observation ledger '+v.ledger);
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       Promise.resolve().then(()=>execute(setupMode(process.argv[2]??''))).then(()=>console.log('PASS')).catch(()=>{console.error('FAIL: setup gate not satisfied; use the local gate evidence, never log keys');process.exitCode=1;});
      }
      ```

- [ ] **Step 4: Run the acceptance gate**
      Run: `npm run check && node --experimental-strip-types --test tests/setup-boundaries.test.ts && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `chore: prepare manually gated local Testnet setup`

---

### Task 12: Create disposable project Testnet actors

**Files:**
      Verification only; no tracked paths change.

**Depends on:** Task 1, Task 10, Task 11
**Effort:** high
**Model tier:** top

Explicit wallet gate; only gate concierge/authorized operator after consent. This verification-only task changes no tracked files; do not make an empty Git commit outside the kit rule.

- [ ] **Step 1: Inspect prerequisites**
      Verify .env and .local/pins.json are absent and both are Git-ignored. Never read a user wallet, reuse a real identity, print a seed, or add a tracked receipt.

- [ ] **Step 2: Run the approved local actor setup**
      Run: `node --experimental-strip-types src/setup.ts wallets`
      Expected: command exits successfully, writes private .env and ignored project public IDs; no faucet or network call.

- [ ] **Step 3: Run the acceptance gate**
      Run: `git check-ignore -q .env && git check-ignore -q .local/pins.json && node --env-file=.env --experimental-strip-types src/setup.ts verify-wallets`
      Expected: PASS

- [ ] **Step 4: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `chore: record verified disposable actor gate`

---

### Task 13: Fund only the exact two disposable Testnet actors once

**Files:**
- Create: `src/retained.ts`
- Create: `src/effect-journal.ts`
- Create: `src/faucet.ts`
- Modify: `src/setup.ts`
- Test: `tests/faucet-bound.test.ts`

**Depends on:** Task 1, Task 11, Task 12
**Effort:** high
**Model tier:** top
**Provides:** `committed(id: AttemptId, active?: boolean): unknown`, `claimRetained(id: Id, proof: object): Promise<void>`, `fixedPins(): Promise<Pins>`, `requestJSON(path: string, f?: typeof fetch): Promise<JSONRead>`, `durableShape(input: unknown, id: AttemptId, actor: string, duration: number)`, `boundNow(): number`, `retained(): Retained`, `readCommitted(id: AttemptId, st: Retained, active?: boolean): unknown`, `liveClaim(st: Retained, expected: string): boolean`
**Requires:** `type Pins = { publisher: string; translator: string }`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`

Patch only the unbound legacy fund/seed entrypoints and add a separately consented faucet phase. A 404 without the official Horizon Problem Details shape, malformed success, outage and unverified balance never authorize Friendbot. A confirmed create_account for the pinned account attests creation without attributing it to Friendbot unless an exact successful receipt hash also matches. Verified already-funded actors are not asked again. One public operation-intent descriptor and append-once synchronized local claim per actor; durable evidence must exist before each first HTTP request.

Only the authorized concierge seat may run effects from the single retained canonical primary main and its owner-only authority/journal outside Git. Scope, canonical path, original owned directory identifiers (device/inode including actor store, Git and journal), and current retained main must all match the local nontransported enrollment. Public pins, an inherited Git commit or caller CWD alone never authorize any effect, including keyless Friendbot. Enroll the retained original directory only once after independent acceptance. For each effect, mint a 180-second owner-only exact-ID permit only from the fresh independently reviewed current main commit; any later commit or HOLD revokes activation, and expiry never authorizes a retry. A read-only lookup from the retained current repository does not require an active permit, but cannot replace an immutable descriptor.  Before writing any approval file, verify the project, locked consent class, two public pins from the previously accepted wallet gate, request necessity, and original local protected store. Do not create new actors. Before any effect the lead/auditor reviews the exact public descriptor and its intended authorization, commits it and the canonical ledger entry to local main, records the commit and digest, and presents the act privately to the hub. The descriptor is immutable once committed; do not replace it or edit an expired/failed attempt. No source/test gets included in the consent commit. After each action, separately record its sanitized outcome, confirmed public hash/ledger when available, or the exact uncertainty/proof gap, in the same gate ledger before the next effect; a HOLD disables sends but never prevents read-only reconciliation. No worker, .env, environment dump or reusable signed envelope goes in any packet. Git and the crash-safe local journal are mandatory, so lack of either parks the gate.

- [ ] **Step 1: Write the failing offline test**
      File `tests/faucet-bound.test.ts` (complete contents):
      ```ts
      import {test} from 'node:test';
      import assert from 'node:assert/strict';
      import {mkdir,mkdtemp,open,readFile,rm,writeFile} from 'node:fs/promises';
      import {tmpdir} from 'node:os';
      import {join} from 'node:path';
      import {execFileSync} from 'node:child_process';
      import {createHash} from 'node:crypto';
      import {claimFaucet,inspectFaucet} from '../src/faucet.ts';
      import {ledgerPath,readCommitted} from '../src/effect-journal.ts';
      import {enroll,inspectRetained,liveClaim,requirePermit} from '../src/retained.ts';
      const pins={publisher:'public-a',translator:'public-b'},id='fund-publisher' as const;
      const auth={id,actor:pins.publisher,network:'stellar-testnet',provider:'https://friendbot.stellar.org',
       action:'create-account-with-free-friendbot',from:20,until:100};
      const missing=()=>Response.json({status:404,type:'https://stellar.org/horizon-errors/not_found'},{status:404});
      test('unknown/outage is not absence; commit-bound expected recipient; one claim even after reopening',async()=>{
       const dir=await mkdtemp(join(tmpdir(),'ll-faucet-')),lock=async(i:typeof id,x:object)=>{const f=await open(join(dir,'effect-'+i+'.json'),'wx',0o600);try{await f.writeFile(JSON.stringify(x));await f.sync();}finally{await f.close();}};
       let bots=0;
       const f:typeof fetch=async input=>{
        if(String(input).startsWith('https://friendbot.stellar.org/')){
         bots++;assert.match(await readFile(join(dir,'effect-fund-publisher.json'),'utf8'),/public-a/);
         throw Error('lost response');
        }
        return missing();
       };
       try{
        await assert.rejects(claimFaucet(pins,id,{...auth,actor:pins.translator},lock,f,()=>50));
        await assert.rejects(claimFaucet(pins,id,auth,lock,async()=>Response.json({status:404},{status:404}),()=>50));
        assert.equal((await claimFaucet(pins,id,auth,lock,f,()=>50)).state,'held');
        await assert.rejects(claimFaucet(pins,id,auth,lock,f,()=>50),{code:'EEXIST'});assert.equal(bots,1);
       }finally{await rm(dir,{recursive:true,force:true});}
      });
      test('only expected distinct account, free reserve and actual create-account operation count as funding',async()=>{
       const create={type:'create_account',account:pins.publisher,transaction_successful:true,transaction_hash:'d'.repeat(64),
        starting_balance:'10000.0000000',created_at:'2026-12-20T01:00:00Z'};
       const f:typeof fetch=async input=>String(input).includes('/operations?')
        ?Response.json({_embedded:{records:[create]}})
        :Response.json({account_id:pins.publisher,balances:[{asset_type:'native',balance:'10000.0000000'}]});
       assert.equal((await inspectFaucet(pins,id,f)).state,'funded');
       create.account=pins.translator;assert.equal((await inspectFaucet(pins,id,f)).state,'unavailable');
      });

      test('only enrolled primary identity/current reviewed head can authorize the same public intent',async()=>{
       const base=await mkdtemp(join(tmpdir(),'ll-authority-'));
       const root=join(base,'retained'),vault=join(base,'protected'),other=join(base,'reference'),place={root,vault};
       const git=(cwd:string,...args:string[])=>execFileSync('git',['-c','user.name=Fixture','-c','user.email=f@example.test',...args],
        {cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
       const path='docs/gates/testnet-attempts/'+id+'.json';
       try{
        await mkdir(root,{mode:0o700});git(root,'init','-b','main');
        await mkdir(join(root,'.local'),{mode:0o700});await mkdir(join(root,'docs/gates/testnet-attempts'),{recursive:true});
        const data=JSON.stringify(auth)+'\n',marker='AUTHORIZED TESTNET '+id+' '+createHash('sha256').update(data).digest('hex')+'\n';
        await writeFile(join(root,path),data);await writeFile(join(root,ledgerPath),marker);
        git(root,'add',path,ledgerPath);git(root,'commit','-m','fixture authority');
        await enroll(place,root);const st=inspectRetained(place,root);
        assert.throws(()=>requirePermit(st,id,50));
        await writeFile(join(vault,'permit.json'),JSON.stringify({head:st.head,id,from:20,until:100}),{mode:0o600});
        requirePermit(st,id,50);assert.throws(()=>readCommitted(id,{...st},false),/Unverified/);assert.throws(()=>requirePermit(st,id,100),/fresh/);
        assert.deepEqual(readCommitted(id,st,false),auth);
        git(base,'clone',root,other);assert.equal(git(other,'rev-parse','HEAD'),st.head);
        assert.throws(()=>inspectRetained(place,other),/retained protected checkout/);
        assert.throws(()=>inspectRetained({root:other,vault},other));
        await writeFile(join(root,ledgerPath),marker+'HOLD TESTNET '+id+'\n');
        git(root,'add',ledgerPath);git(root,'commit','-m','fixture hold');
        const now=inspectRetained(place,root);
        assert.throws(()=>requirePermit(now,id,50),/fresh/);
        assert.throws(()=>readCommitted(id,st,false),/main changed/);
        assert.deepEqual(readCommitted(id,now,false),auth);
        await writeFile(join(vault,'claims','live-room-change.json'),JSON.stringify({hash:'a'.repeat(64)}),{mode:0o600});
        assert.equal(liveClaim(now,'a'.repeat(64)),true);assert.equal(liveClaim(now,'b'.repeat(64)),false);
        await import('node:fs/promises').then(x=>x.rename(join(vault,'claims'),join(vault,'old-claims')));
        await mkdir(join(vault,'claims'),{mode:0o700});
        assert.throws(()=>inspectRetained(place,root),/journal/);
       }finally{await rm(base,{recursive:true,force:true});}
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/faucet-bound.test.ts`
      Expected: FAIL — the new planned module is absent.

- [ ] **Step 3: Implement the scoped minimum**
      File `src/retained.ts` (complete contents):
      ```ts
      import {execFileSync} from 'node:child_process';
      import {closeSync,constants as fs,fstatSync,lstatSync,openSync,readFileSync,realpathSync} from 'node:fs';
      import {mkdir,open,rename} from 'node:fs/promises';
      import {join,resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      const root='<historical-private-path-redacted>';
      const vault='<historical-private-path-redacted>';
      export const fixedRoot={root,vault};
      const branch='refs/heads/main';
      const ids=['fund-publisher','fund-translator','seed-publisher','seed-translator','live-room-change'] as const;
      type Id=(typeof ids)[number];
      const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n);
      const checkHash=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
      const seconds=()=>Math.floor(Date.now()/1000);
      function uid(){
       const who=process.getuid?.();
       if(who===undefined)throw Error('Unix ownership is required');
       return who;
      }
      export function gitAt(repo:string,...argv:string[]){
       const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('GIT_')));
       return execFileSync('git',['-C',repo,...argv],{env,encoding:'utf8',maxBuffer:256_000,stdio:['ignore','pipe','ignore']});
      }
      function dir(path:string,ownerOnly:boolean){
       const st=lstatSync(path);
       if(!st.isDirectory()||st.isSymbolicLink()||st.uid!==uid()||
          (ownerOnly?(st.mode&0o077)!==0:(st.mode&0o022)!==0)||realpathSync(path)!==path)throw Error('Untrusted retained directory');
       return st.dev+':'+st.ino;
      }
      export function ownerFile(path:string){
       const fd=openSync(path,fs.O_RDONLY|fs.O_NOFOLLOW);
       try{
        const st=fstatSync(fd);
        if(!st.isFile()||st.nlink!==1||st.uid!==uid()||(st.mode&0o077)!==0)
         throw Error('Untrusted authority or claim file');
        return readFileSync(fd,'utf8');
       }finally{closeSync(fd);}
      }
      function shape(x:unknown){
       if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid protected state');
       return x as Record<string,unknown>;
      }
      function identity(place:{root:string;vault:string}){
       const p=place.root,v=place.vault;
       if(gitAt(p,'rev-parse','--show-toplevel').trim()!==p||gitAt(p,'rev-parse','--absolute-git-dir').trim()!==join(p,'.git')||
          gitAt(p,'symbolic-ref','--quiet','HEAD').trim()!==branch)throw Error('Not the retained primary main');
       return {root:p,vault:v,uid:uid(),rootNode:dir(p,false),gitNode:dir(join(p,'.git'),false),
        actorNode:dir(join(p,'.local'),true),vaultNode:dir(v,true),journalNode:dir(join(v,'claims'),true)};
      }
      export type Retained={root:string;vault:string;claims:string;head:string};
      const inspected=new WeakMap<Retained,{root:string;vault:string;scope:string}>();
      export function inspectRetained(place:{root:string;vault:string},scope:string):Retained{
       if(realpathSync(scope)!==place.root)throw Error('Not the retained protected checkout');
       const expected=identity(place),seal=shape(JSON.parse(ownerFile(join(place.vault,'enrollment.json'))));
       if(Object.keys(seal).length!==Object.keys(expected).length||Object.entries(expected).some(([k,v])=>seal[k]!==v))
        throw Error('Retained checkout, actor store or journal differs from enrollment');
       const head=gitAt(place.root,'rev-parse','--verify',branch).trim();
       if(!checkHash(head)||gitAt(place.root,'rev-parse','--verify','HEAD').trim()!==head)throw Error('Cannot establish retained main');
       const st=Object.freeze({root:place.root,vault:place.vault,claims:join(place.vault,'claims'),head});
       inspected.set(st,{root:place.root,vault:place.vault,scope});
       return st;
      }
      export const retained=()=>inspectRetained(fixedRoot,process.cwd());
      export function assertRetained(st:Retained){
       const source=inspected.get(st);
       if(!source)throw Error('Unverified authority reference');
       const now=inspectRetained(source,source.scope);
       if(now.head!==st.head||now.claims!==st.claims)throw Error('Retained main changed');
      }

      async function syncDir(path:string){
       const h=await open(path,fs.O_RDONLY|fs.O_DIRECTORY);
       try{await h.sync();}finally{await h.close();}
      }
      async function writeNew(path:string,value:object){
       const h=await open(path,fs.O_CREAT|fs.O_EXCL|fs.O_WRONLY|fs.O_NOFOLLOW,0o600);
       try{await h.writeFile(JSON.stringify(value)+'\n');await h.sync();}finally{await h.close();}
      }
      export function requirePermit(st:Retained,id:string,now=seconds()){
       assertRetained(st);
       const grant=shape(JSON.parse(ownerFile(join(st.vault,'permit.json'))));
       if(Object.keys(grant).length!==4||grant.id!==id||grant.head!==st.head||!integer(grant.from)||!integer(grant.until)||
          grant.from<=0||grant.until<=grant.from||grant.until-grant.from>180||!integer(now)||now<grant.from||now>=grant.until)
        throw Error('No fresh reviewed permit for current retained main and exact effect');
      }
      export async function claimRetained(id:Id,proof:object):Promise<void>{
       if(!ids.includes(id))throw Error('Unknown effect');
       const st=retained();requirePermit(st,id);
       await writeNew(join(st.claims,id+'.json'),proof);await syncDir(st.claims);
       const after=retained();requirePermit(after,id);
       if(after.head!==st.head||after.claims!==st.claims)throw Error('State changed while sealing claim');
      }
      export function liveClaim(st:Retained,expected:string):boolean{
       try{
        assertRetained(st);
        const x=shape(JSON.parse(ownerFile(join(st.claims,'live-room-change.json'))));
        return Object.keys(x).length===1&&x.hash===expected;
       }catch{return false;}
      }
      export async function enroll(place:{root:string;vault:string},scope:string){
       if(realpathSync(scope)!==place.root)throw Error('Not the retained primary checkout');
       await mkdir(place.vault,{mode:0o700});
       await syncDir(resolve(place.vault,'..'));
       await mkdir(join(place.vault,'claims'),{mode:0o700});
       const values=identity(place);
       await writeNew(join(place.vault,'enrollment.json'),values);await syncDir(place.vault);
      }
      async function activate(id:Id,approvedHead:string){
       const st=retained();
       if(!ids.includes(id)||!checkHash(approvedHead)||approvedHead!==st.head)throw Error('Expected reviewed current main');
       try{ lstatSync(join(st.claims,id+'.json'));throw Error('Already claimed'); }
       catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
       const from=seconds(),pending=join(st.vault,'permit.next');
       await writeNew(pending,{id,head:st.head,from,until:from+180});
       await rename(pending,join(st.vault,'permit.json'));await syncDir(st.vault);
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       const [mode,id,head,extra]=process.argv.slice(2);
       const p=mode==='enroll'&&id===undefined?enroll(fixedRoot,process.cwd()):
         mode==='activate'&&id&&head&&!extra?activate(id as Id,head):Promise.reject(Error('Unsupported authority command'));
       p.then(()=>console.log('Retained metadata saved; no effect sent')).catch(()=>{
        console.error('Protected authority held; do not recreate, copy or override');process.exitCode=1;
       });
      }
      ```

      File `src/effect-journal.ts` (complete contents):
      ```ts
      import {createHash} from 'node:crypto';
      import {join} from 'node:path';
      import {StrKey} from '@stellar/stellar-sdk';
      import type {Pins} from './types.ts';
      import {assertRetained,gitAt,ownerFile,retained,requirePermit} from './retained.ts';
      import type {Retained} from './retained.ts';
      export const horizon='https://horizon-testnet.stellar.org';
      export const ledgerPath='docs/gates/2026-12-21-gate-ledger.md';
      export const actorIds=['fund-publisher','fund-translator','seed-publisher','seed-translator','live-room-change'] as const;
      export type AttemptId=(typeof actorIds)[number];
      export const obj=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
      export const isHash=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
      export const boundNow=()=>Math.floor(Date.now()/1000);
      export async function fixedPins():Promise<Pins>{
       const st=retained(),x=obj(JSON.parse(ownerFile(join(st.root,'.local','pins.json'))));
       if(!x||typeof x.publisher!=='string'||typeof x.translator!=='string'||x.publisher===x.translator||
        !StrKey.isValidEd25519PublicKey(x.publisher)||!StrKey.isValidEd25519PublicKey(x.translator))throw Error('Invalid local pins');
       const enrolled=gitAt(st.root,'show','f630a4f4682c9579ae6665edf4c9511ac3f4d6ce:'+ledgerPath).split(/\r?\n/);
       if(!enrolled.includes('- Publisher: '+x.publisher)||!enrolled.includes('- Translator: '+x.translator))throw Error('Pins differ from audited local wallet enrollment');
       return {publisher:x.publisher,translator:x.translator};
      }
      export function readCommitted(id:AttemptId,st:Retained,active=true):unknown{
       assertRetained(st);
       if(!actorIds.includes(id))throw Error('Unknown attempt id');
       const run=(...a:string[])=>gitAt(st.root,...a);
       if(run('rev-parse','--verify','refs/heads/main').trim()!==st.head)throw Error('Retained main changed');
       if(active)requirePermit(st,id);
       const head=st.head;
       const path='docs/gates/testnet-attempts/'+id+'.json';
       const history=run('log','--format=%H',head,'--',path).trim().split(/\r?\n/);
       if(history.length!==1||!history[0])throw Error('Attempt descriptor cannot be replaced');
       const data=run('show',head+':'+path);
       const sha=createHash('sha256').update(data).digest('hex');
       const mark='AUTHORIZED TESTNET '+id+' '+sha;
       const lines=run('show',head+':'+ledgerPath).split(/\r?\n/);
       const initial=run('show',history[0]+':'+ledgerPath).split(/\r?\n/);
       if(!initial.includes(mark)||!lines.includes(mark)||(active&&lines.includes('HOLD TESTNET '+id)))
        throw Error('No committed live attempt authorization');
       return JSON.parse(data) as unknown;
      }
      export function committed(id:AttemptId,active=true):unknown{return readCommitted(id,retained(),active);}
      export type JSONRead={state:'present';data:Record<string,unknown>}|{state:'absent'|'unavailable'};
      export async function requestJSON(path:string,f:typeof fetch=fetch):Promise<JSONRead>{
       try{
        if(!path.startsWith('/')||path.startsWith('//'))throw Error('Wrong path');
        const r=await f(horizon+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});
        if(r.status===404){
         const x=obj(await r.json());
         return x?.status===404&&x.type==='https://stellar.org/horizon-errors/not_found'?{state:'absent'}:{state:'unavailable'};
        }
        if(r.status!==200)return {state:'unavailable'};
        const x=obj(await r.json());
        return x?{state:'present',data:x}:{state:'unavailable'};
       }catch{return {state:'unavailable'};}
      }
      export function durableShape(input:unknown,id:AttemptId,actor:string,duration:number){
       const x=obj(input);
       if(!x||x.id!==id||x.actor!==actor||x.network!=='stellar-testnet'||
          typeof x.from!=='number'||typeof x.until!=='number'||!Number.isSafeInteger(x.from)||!Number.isSafeInteger(x.until)||
          x.from<=0||x.until<=x.from||x.until-x.from>duration)throw Error('Attempt metadata rejected');
       return {x,from:x.from,until:x.until};
      }
      ```

      File `src/faucet.ts` (complete contents):
      ```ts
      import {resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      import type {Pins} from './types.ts';
      import {boundNow,committed,durableShape,fixedPins,isHash,obj,requestJSON} from './effect-journal.ts';
      import {claimRetained} from './retained.ts';
      type ID='fund-publisher'|'fund-translator';
      const FORIGIN='https://friendbot.stellar.org';
      const addr=(pins:Pins,id:ID)=>id==='fund-publisher'?pins.publisher:pins.translator;
      const funded=(d:Record<string,unknown>)=>Array.isArray(d.balances)&&d.balances.some(z=>{
       const b=obj(z);return b?.asset_type==='native'&&typeof b.balance==='string'&&/^\d+\.\d{7}$/.test(b.balance)&&Number(b.balance)>=3;
      });
      export function faucetSpec(pins:Pins,id:ID,input:unknown){
       const a=addr(pins,id),{x,from,until}=durableShape(input,id,a,600);
       if(x.provider!==FORIGIN||x.action!=='create-account-with-free-friendbot'||
          Object.keys(x).length!==7)throw Error('Faucet intent mismatch');
       return {id,actor:a,network:'stellar-testnet',provider:FORIGIN,action:'create-account-with-free-friendbot',from,until};
      }
      export async function inspectFaucet(pins:Pins,id:ID,f:typeof fetch=fetch){
       const actor=addr(pins,id),a=await requestJSON('/accounts/'+actor,f);
       if(a.state!=='present')return {state:a.state};
       if(a.data.account_id!==actor||!funded(a.data))return {state:'unavailable' as const};
       const ops=await requestJSON('/accounts/'+actor+'/operations?order=asc&limit=10',f);
       const records=ops.state==='present'?obj(ops.data._embedded)?.records:null;
       if(!Array.isArray(records))return {state:'unavailable' as const};
       const creates=records.map(obj).filter(x=>x?.type==='create_account'&&x.account===actor&&x.transaction_successful===true);
       const c=creates[0];
       if(creates.length!==1||!isHash(c?.transaction_hash)||typeof c?.created_at!=='string'||!Number.isFinite(Date.parse(c.created_at))||
          typeof c.starting_balance!=='string'||!/^\d+\.\d{7}$/.test(c.starting_balance))return {state:'unavailable' as const};
       return {state:'funded' as const,hash:c.transaction_hash,startingBalance:c.starting_balance,created:c.created_at};
      }
      export async function claimFaucet(pins:Pins,id:ID,input:unknown,lock:(id:ID,m:object)=>Promise<void>,f:typeof fetch=fetch,now=boundNow){
       const spec=faucetSpec(pins,id,input);
       const a=await inspectFaucet(pins,id,f);
       if(a.state==='funded')return a;
       if(a.state!=='absent'||now()<spec.from||now()>=spec.until)throw Error('Faucet precondition unverified');
       await lock(id,spec);
       if(now()>=spec.until)throw Error('Faucet window elapsed; hold, no repeat');
       let receipt:string|null=null;
       try{
        const r=await f(FORIGIN+'/?addr='+encodeURIComponent(spec.actor),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10_000)});
        const d=obj(await r.json());
        if(r.ok&&isHash(d?.hash)&&d?.successful!==false)receipt=d.hash;
       }catch{/* keep the claim locked even on timeout or malformed response */}
       const observed=await inspectFaucet(pins,id,f);
       if(receipt&&observed.state==='funded'&&observed.hash===receipt)return {...observed,receiptMatched:true};
       return {state:'held' as const,receipt,observed};
      }
      async function cli(){
       const [mode,idRaw,extra]=process.argv.slice(2);
       if(extra||!['prepare','claim','inspect','verify'].includes(mode??'')||!['fund-publisher','fund-translator'].includes(idRaw??''))
        throw Error('Unsupported faucet command');
       const id=idRaw as ID,p=await fixedPins();
       if(mode==='prepare'){
        const from=boundNow();
        console.log(JSON.stringify(faucetSpec(p,id,{id,actor:addr(p,id),network:'stellar-testnet',provider:FORIGIN,
         action:'create-account-with-free-friendbot',from,until:from+600})));
       }else if(mode==='claim'){
        console.log(JSON.stringify(await claimFaucet(p,id,committed(id),claimRetained)));
       }else{
        faucetSpec(p,id,committed(id,false));
        const s=await inspectFaucet(p,id);console.log(JSON.stringify(s));
        if(mode==='verify'&&s.state!=='funded')throw Error('Faucet reserve and create-account proof not established');
       }
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       cli().catch(()=>{console.error('Faucet gate held; reconcile read-only; do not repeat.');process.exitCode=1;});
      }
      ```

      File `src/setup.ts` (complete contents):
      ```ts
      import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
      import {resolve} from 'node:path';import {fileURLToPath} from 'node:url';
      import {Keypair,StrKey} from '@stellar/stellar-sdk';
      import {catalog,digest,editionKey,sourceKey} from './catalog.ts';
      import type {NoticeId} from './catalog.ts';
      import {readSnapshot} from './horizon.ts';import type {Pins} from './types.ts';
      const api='https://horizon-testnet.stellar.org';
      const ids=['room-change','garden-chat'] as const;
      const opt={redirect:'error',cache:'no-store'} as const;
      const modes=['wallets','verify-wallets','fund','verify-funds','seed','verify-seed','verify-live'] as const;
      type Mode=(typeof modes)[number];
      export function setupMode(v:string):Mode{if(!(modes as readonly string[]).includes(v))throw Error('Unsupported mode');return v as Mode;}
      async function pins():Promise<Pins>{
       const p=JSON.parse(await readFile('.local/pins.json','utf8')) as Pins;
       if(p.publisher===p.translator||![p.publisher,p.translator].every(x=>StrKey.isValidEd25519PublicKey(x)))throw Error('Invalid local Testnet actor config');
       return p;
      }
      function key(seed:string|undefined,pub:string):Keypair{
       if(!seed||!StrKey.isValidEd25519SecretSeed(seed))throw Error('Missing sealed Testnet actor');
       const k=Keypair.fromSecret(seed);
       if(k.publicKey()!==pub)throw Error('Wrong actor');
       return k;
      }
      function actorKeys(p:Pins){
       return {publisher:key(process.env.LL_PUBLISHER_SEED,p.publisher),translator:key(process.env.LL_TRANSLATOR_SEED,p.translator)};
      }
      const value=(n:NoticeId,role:'publisher'|'translator')=>role==='publisher'?digest(catalog[n].r1):Buffer.concat([digest(catalog[n].r1),digest(catalog[n].es)]);
      const name=(n:NoticeId,role:'publisher'|'translator')=>role==='publisher'?sourceKey(n):editionKey(n,'es','e1');
      async function exists(path:string){try{await stat(path);return true;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return false;throw e;}}
      async function account(addr:string){return fetch(api+'/accounts/'+addr,{...opt,signal:AbortSignal.timeout(6000)});}
      async function execute(m:Mode){
       if(m==='wallets'){
        if(await exists('.env')||await exists('.local/pins.json'))throw Error('Local actor files already exist');
        const publisher=Keypair.random(),translator=Keypair.random();await mkdir('.local',{recursive:true,mode:0o700});
        await writeFile('.env','LL_PUBLISHER_SEED='+publisher.secret()+'\nLL_TRANSLATOR_SEED='+translator.secret()+'\n',{flag:'wx',mode:0o600});
        await writeFile('.local/pins.json',JSON.stringify({publisher:publisher.publicKey(),translator:translator.publicKey()})+'\n',{flag:'wx',mode:0o600});
        return;
       }
       const p=await pins();
       if(m==='verify-wallets'){
        const mode=(await stat('.env')).mode;
        if((mode&0o077)!==0)throw Error('Loose secret file mode');
        actorKeys(p);return;
       }
       if(m==='fund'||m==='seed')throw Error('Use the committed one-shot concierge command instead');
       if(m==='verify-funds'){
        for(const a of [p.publisher,p.translator]){
         const ar=await account(a);
         if(ar.ok){const x=await ar.json();if(x.account_id!==a||!x.balances?.some((b:{asset_type:string;balance:string})=>b.asset_type==='native'&&Number(b.balance)>=3))throw Error('Faucet reserve not confirmed');continue;}
         throw Error('Actor funding unverified');
        }
        return;
       }
       if(m==='verify-seed'){
        const s=await readSnapshot(p);
        for(const role of ['publisher','translator'] as const)
         if(!ids.every(n=>(role==='publisher'?s.source:s.edition)[name(n,role)]===value(n,role).toString('base64')))throw Error('Initial target/control pair not verified');
        return;
       }
       throw Error('Use the canonical joined live proof command');
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       Promise.resolve().then(()=>execute(setupMode(process.argv[2]??''))).then(()=>console.log('PASS')).catch(()=>{console.error('FAIL: setup gate not satisfied; use the local gate evidence, never log keys');process.exitCode=1;});
      }
      ```

- [ ] **Step 4: Prove authoring offline before any protected work**
      Run: `npm run check && node --experimental-strip-types --test tests/faucet-bound.test.ts`
      Expected: Strict checking and offline unit tests exit 0; no actor calls, keys or real effects. For Task 15 launch the recorded compatible Chromium in this session first; never skip browser tests.

- [ ] **Step 5: Enroll the unchanged original retained checkout once, separately after review**
      Run: `node --experimental-strip-types src/retained.ts enroll`
      Expected: One local owner-only authority enrollment; no key or actor data read, and no effect. Stop on prior enrollment, clone, broken permissions or mismatch; never recreate or copy it.

- [ ] **Step 6: Prepare and record exact public fund-publisher consent before its effect**
      Run: `node --experimental-strip-types src/faucet.ts prepare fund-publisher > .local/fund-publisher.public.json`
      Expected: Public-only exact publisher account creation intent descriptor written to ignored workspace. No write to Testnet. Inspect it before the next command.

      After the exact public descriptor is reviewed in the protected seat and matches the consent, execute the following. Preexisting files, malformed or changed documents, wrong actor, expired window, unresolved outcome, unrelated staging or missing run authority stop here. The Git binder refuses rewritten descriptor history.
      Run: `id=fund-publisher; git diff --cached --quiet && test ! -e docs/gates/testnet-attempts/$id.json && mkdir -p docs/gates/testnet-attempts && cp .local/$id.public.json docs/gates/testnet-attempts/$id.json && sum=$(sha256sum docs/gates/testnet-attempts/$id.json) && printf 'AUTHORIZED TESTNET %s %s\n' "$id" "${sum%% *}" >> docs/gates/2026-12-21-gate-ledger.md && git -c core.fsync=all -c core.fsyncMethod=fsync add -- docs/gates/testnet-attempts/$id.json docs/gates/2026-12-21-gate-ledger.md && git diff --cached --check && test "$(git diff --cached --name-only | wc -l)" -eq 2 && git -c core.fsync=all -c core.fsyncMethod=fsync commit -m "docs: authorize Testnet attempt $id"`
      Expected: One separate local pre-effect commit, two files only; preserve consent commit and digest. No network effect.
      Record the independently reviewed exact 40-hex commit as a nonsecret process-local value APPROVED_EFFECT_HEAD; never populate it from an unreviewed current-HEAD lookup. After the review and before effect, activate the owner-only permit.
      Run: `test -n "$APPROVED_EFFECT_HEAD" && node --experimental-strip-types src/retained.ts activate fund-publisher "$APPROVED_EFFECT_HEAD"`
      Expected: Fresh permit for this one effect only, with current retained main exactly equal to the separately reviewed commit. No key input or effect. If the independently reviewed reference is absent, return for review before effect.

- [ ] **Step 7: Make one bounded Friendbot request only if the exact account is genuinely absent**
      Run: `node --experimental-strip-types src/faucet.ts claim fund-publisher`
      Expected: Existing proved reserve or at most one new free Testnet request to the exact actor. Timeout, 404 on readback, malformed successful response, or outage is held, never replayed.
      Run: `node --experimental-strip-types src/faucet.ts inspect fund-publisher`
      Expected: Read-only actor/account and matching create_account operation; on ambiguity record public details in ledger, do not retry claim. If first request is unresolved, hold before any next claim.

- [ ] **Step 8: Prepare and record exact public fund-translator consent before its effect**
      Run: `node --experimental-strip-types src/faucet.ts prepare fund-translator > .local/fund-translator.public.json`
      Expected: Public-only exact translator account creation intent descriptor written to ignored workspace. No write to Testnet. Inspect it before the next command.

      After the exact public descriptor is reviewed in the protected seat and matches the consent, execute the following. Preexisting files, malformed or changed documents, wrong actor, expired window, unresolved outcome, unrelated staging or missing run authority stop here. The Git binder refuses rewritten descriptor history.
      Run: `id=fund-translator; git diff --cached --quiet && test ! -e docs/gates/testnet-attempts/$id.json && mkdir -p docs/gates/testnet-attempts && cp .local/$id.public.json docs/gates/testnet-attempts/$id.json && sum=$(sha256sum docs/gates/testnet-attempts/$id.json) && printf 'AUTHORIZED TESTNET %s %s\n' "$id" "${sum%% *}" >> docs/gates/2026-12-21-gate-ledger.md && git -c core.fsync=all -c core.fsyncMethod=fsync add -- docs/gates/testnet-attempts/$id.json docs/gates/2026-12-21-gate-ledger.md && git diff --cached --check && test "$(git diff --cached --name-only | wc -l)" -eq 2 && git -c core.fsync=all -c core.fsyncMethod=fsync commit -m "docs: authorize Testnet attempt $id"`
      Expected: One separate local pre-effect commit, two files only; preserve consent commit and digest. No network effect.
      Record the independently reviewed exact 40-hex commit as a nonsecret process-local value APPROVED_EFFECT_HEAD; never populate it from an unreviewed current-HEAD lookup. After the review and before effect, activate the owner-only permit.
      Run: `test -n "$APPROVED_EFFECT_HEAD" && node --experimental-strip-types src/retained.ts activate fund-translator "$APPROVED_EFFECT_HEAD"`
      Expected: Fresh permit for this one effect only, with current retained main exactly equal to the separately reviewed commit. No key input or effect. If the independently reviewed reference is absent, return for review before effect.

- [ ] **Step 9: Make one bounded Friendbot request only if the exact account is genuinely absent**
      Run: `node --experimental-strip-types src/faucet.ts claim fund-translator`
      Expected: Existing proved reserve or at most one new free Testnet request to the exact actor. Timeout, 404 on readback, malformed successful response, or outage is held, never replayed.
      Run: `node --experimental-strip-types src/faucet.ts inspect fund-translator`
      Expected: Read-only actor/account and matching create_account operation; on ambiguity record public details in ledger, do not retry claim. If first request is unresolved, hold before any next claim.

- [ ] **Step 10: Run the independently read-only acceptance gate**
      Run: `npm run check && node --experimental-strip-types --test tests/faucet-bound.test.ts tests/setup-boundaries.test.ts && node --experimental-strip-types src/faucet.ts verify fund-publisher && node --experimental-strip-types src/faucet.ts verify fund-translator && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 11: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs exactly this read-only gate, reviews the staged patch and scopes the implementation/test files separately from prior gate-ledger approval commits. Never repeats an effect.
      Message: `feat: protect exact disposable Testnet faucet claims`

---

### Task 14: Initialize exact synthetic records with reviewed, finite one-shot attempts

**Files:**
- Create: `src/bound-testnet.ts`
- Test: `tests/bound-testnet.test.ts`

**Depends on:** Task 1, Task 2, Task 3, Task 10, Task 11, Task 12, Task 13
**Effort:** xhigh
**Model tier:** top
**Provides:** `binding(p: Pins, id: WriteId, input: unknown): Attempt`, `performBound(p: Pins, id: WriteId, secret: () => string | undefined, f?: typeof fetch): Promise<Result>`, `exactReceipt(a: Attempt, f?: typeof fetch): Promise<Result>`, `plannedAttempt(p: Pins, id: WriteId, sequence: string, from: number, until: number): Attempt`
**Requires:** `type Pins = { publisher: string; translator: string }`, `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`, `sourceKey(notice: string): string`, `editionKey(notice: string, locale: string, edition: string): string`, `digest(bytes: string): Buffer`, `base64(input: unknown, size: number): Buffer | null`, `const catalog: Record<NoticeId, Notice>`, `committed(id: AttemptId, active?: boolean): unknown`, `claimRetained(id: Id, proof: object): Promise<void>`, `fixedPins(): Promise<Pins>`, `requestJSON(path: string, f?: typeof fetch): Promise<JSONRead>`, `durableShape(input: unknown, id: AttemptId, actor: string, duration: number)`, `boundNow(): number`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`
- `sourceKey(notice: string): string`
- `editionKey(notice: string, locale: string, edition: string): string`
- `digest(bytes: string): Buffer`
- `base64(input: unknown, size: number): Buffer | null`
- `const catalog: Record<NoticeId, Notice>`
- `committed(id: AttemptId, active?: boolean): unknown`
- `claimRetained(id: Id, proof: object): Promise<void>`
- `fixedPins(): Promise<Pins>`
- `requestJSON(path: string, f?: typeof fetch): Promise<JSONRead>`
- `durableShape(input: unknown, id: AttemptId, actor: string, duration: number)`
- `boundNow(): number`

Roles are authorized separately. No key file during prepare/inspect. The immutable signed envelope is reconstructed from the metadata plus approved fixed synthetic catalog and pinned SDK only; the reviewed digest is the ordinary unsigned SDK transaction ID for Testnet. Sequence, fixed fee/operations/bytes, time bounds and publisher/translator identity are all bound by that ID. No live broadcast is authorized if clock, identity, journal, source state, exact hash or indexed status does not match. Time-bounds expire within ten minutes; expiry does not authorize another signature or send. A confirmation requires independently retrieved exact source, operation and bytes, then a coherent shared recent SNAP at or after both ledgers. Pub and translator writes get separate local approval commits; only a synchronized owner-only nonsecret claim can enter the send path.

Only the authorized concierge seat may run effects from the single retained canonical primary main and its owner-only authority/journal outside Git. Scope, canonical path, original owned directory identifiers (device/inode including actor store, Git and journal), and current retained main must all match the local nontransported enrollment. Public pins, an inherited Git commit or caller CWD alone never authorize any effect, including keyless Friendbot. Enroll the retained original directory only once after independent acceptance. For each effect, mint a 180-second owner-only exact-ID permit only from the fresh independently reviewed current main commit; any later commit or HOLD revokes activation, and expiry never authorizes a retry. A read-only lookup from the retained current repository does not require an active permit, but cannot replace an immutable descriptor.  Before writing any approval file, verify the project, locked consent class, two public pins from the previously accepted wallet gate, request necessity, and original local protected store. Do not create new actors. Before any effect the lead/auditor reviews the exact public descriptor and its intended authorization, commits it and the canonical ledger entry to local main, records the commit and digest, and presents the act privately to the hub. The descriptor is immutable once committed; do not replace it or edit an expired/failed attempt. No source/test gets included in the consent commit. After each action, separately record its sanitized outcome, confirmed public hash/ledger when available, or the exact uncertainty/proof gap, in the same gate ledger before the next effect; a HOLD disables sends but never prevents read-only reconciliation. No worker, .env, environment dump or reusable signed envelope goes in any packet. Git and the crash-safe local journal are mandatory, so lack of either parks the gate.

- [ ] **Step 1: Write the failing offline test**
      File `tests/bound-testnet.test.ts` (complete contents):
      ```ts
      import {test} from 'node:test';
      import assert from 'node:assert/strict';
      import {mkdtemp,rm} from 'node:fs/promises';
      import {tmpdir} from 'node:os';
      import {join} from 'node:path';
      import {StrKey} from '@stellar/stellar-sdk';
      import {applyBound,binding,exactReceipt,plannedAttempt} from '../src/bound-testnet.ts';
      import {digest,catalog,sourceKey} from '../src/catalog.ts';
      import {open} from 'node:fs/promises';
      const p={publisher:StrKey.encodeEd25519PublicKey(Buffer.alloc(32,3)),translator:StrKey.encodeEd25519PublicKey(Buffer.alloc(32,4))};
      const a=plannedAttempt(p,'live-room-change','5',10,100);
      test('expected ID binds source, bytes, sequence and finite time; first attempt only after durable lock',async()=>{
       assert.match(a.hash,/^[a-f0-9]{64}$/);
       assert.throws(()=>binding(p,a.id,{...a,sequence:'6'}));
       assert.throws(()=>binding(p,a.id,{...a,until:700}));
       assert.throws(()=>binding(p,'seed-translator',a));
       const dir=await mkdtemp(join(tmpdir(),'ll-test-attempt-'));
       let calls=0;
       const absent=async()=>({state:'absent' as const}),yes=async()=>true,
        lock=async(id:string,v:object)=>{const h=await open(join(dir,id+'.json'),'wx',0o600);try{await h.writeFile(JSON.stringify(v));await h.sync();}finally{await h.close();}};
       const send=async()=>{calls++;throw Error('lost response');};
       try{
        await assert.rejects(applyBound(p,a.id,a,async()=>({state:'unavailable'}),yes,lock,send,()=>25));
        await assert.rejects(applyBound(p,a.id,a,absent,async()=>false,lock,send,()=>25));
        await assert.rejects(applyBound(p,a.id,a,absent,yes,lock,send,()=>95));
        assert.equal(calls,0);
        await assert.rejects(applyBound(p,a.id,a,absent,yes,lock,send,()=>25),/lost response/);
        await assert.rejects(applyBound(p,a.id,a,absent,yes,lock,send,()=>25),{code:'EEXIST'});
        assert.equal(calls,1);
       }finally{await rm(dir,{recursive:true,force:true});}
      });
      test('only a matching indexed transaction and exact effective operation result confirm',async()=>{
       const tx={hash:a.hash,source_account:a.actor,source_account_sequence:'6',ledger:12,operation_count:1,successful:true};
       const op={transaction_hash:a.hash,source_account:a.actor,transaction_successful:true,type:'manage_data',
        name:sourceKey('room-change'),value:digest(catalog['room-change'].r2!).toString('base64')};
       const f=(o:object):typeof fetch=>async input=>String(input).includes('/operations?')
        ?Response.json({_embedded:{records:[o]}}):Response.json(tx);
       assert.deepEqual(await exactReceipt(a,f(op)),{state:'confirmed',ledger:12});
       assert.equal((await exactReceipt(a,f({...op,source_account:p.translator}))).state,'unavailable');
       assert.equal((await exactReceipt(a,f({...op,value:'AA=='}))).state,'unavailable');
       assert.equal((await exactReceipt(a,async()=>Response.json({status:404,type:'https://stellar.org/horizon-errors/not_found'},{status:404}))).state,'absent');
       assert.equal((await exactReceipt(a,async()=>Response.json({status:404},{status:404}))).state,'unavailable');
       assert.equal((await exactReceipt(a,async()=>Response.json({...tx,successful:false}))).state,'failed');
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/bound-testnet.test.ts`
      Expected: FAIL — the new planned module is absent.

- [ ] **Step 3: Implement the scoped minimum**
      File `src/bound-testnet.ts` (complete contents):
      ```ts
      import {resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      import {Account,BASE_FEE,Networks,Operation,TransactionBuilder} from '@stellar/stellar-sdk';
      import {base64,catalog,digest,editionKey,sourceKey} from './catalog.ts';
      import {readSnapshot} from './horizon.ts';
      import {verifiedSigner} from './testnet.ts';
      import type {Pins,Snapshot} from './types.ts';
      import {boundNow,committed,durableShape,fixedPins,horizon,isHash,obj,requestJSON} from './effect-journal.ts';
      import {claimRetained} from './retained.ts';
      export type WriteId='seed-publisher'|'seed-translator'|'live-room-change';
      const ids=['room-change','garden-chat'] as const;
      export type Attempt={id:WriteId;actor:string;network:'stellar-testnet';from:number;until:number;sequence:string;hash:string};
      const actor=(p:Pins,i:WriteId)=>i==='seed-translator'?p.translator:p.publisher;
      const seq=(v:unknown):v is string=>typeof v==='string'&&/^(?:0|[1-9][0-9]{0,18})$/.test(v)&&BigInt(v)<9223372036854775807n;
      function operations(i:WriteId){
       if(i==='live-room-change')return [[sourceKey('room-change'),digest(catalog['room-change'].r2!)] ] as const;
       return ids.map(n=>i==='seed-publisher'?[sourceKey(n),digest(catalog[n].r1)] as const:
        [editionKey(n,'es','e1'),Buffer.concat([digest(catalog[n].r1),digest(catalog[n].es)])] as const);
      }
      function unsigned(a:Omit<Attempt,'hash'>){
       const b=new TransactionBuilder(new Account(a.actor,a.sequence),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
        .setTimebounds(a.from,a.until);
       for(const [name,value] of operations(a.id))b.addOperation(Operation.manageData({name,value}));
       return b.build();
      }
      export function plannedAttempt(p:Pins,id:WriteId,sequence:string,from:number,until:number):Attempt{
       const a={id,actor:actor(p,id),network:'stellar-testnet' as const,sequence,from,until};
       durableShape(a,id,a.actor,600);
       if(!seq(sequence))throw Error('Bad sequence');
       const tx=unsigned(a);if(tx.signatures.length)throw Error('Expected unsigned envelope');
       return {...a,hash:Buffer.from(tx.hash()).toString('hex')};
      }
      export function binding(p:Pins,id:WriteId,input:unknown):Attempt{
       const {x,from,until}=durableShape(input,id,actor(p,id),600);
       if(Object.keys(x).length!==7||!isHash(x.hash)||!seq(x.sequence))throw Error('Attempt format invalid');
       const a=plannedAttempt(p,id,x.sequence,from,until);
       if(x.hash!==a.hash)throw Error('Hash does not bind the exact approved transaction');
       return a;
      }
      function matches(map:Record<string,string>,id:WriteId){
       return operations(id).every(([k,v])=>map[k]===v.toString('base64'));
      }
      function precondition(s:Snapshot,id:WriteId){
       if(id==='live-room-change')return matches(s.source,'seed-publisher')&&matches(s.edition,'seed-translator');
       if(id==='seed-publisher')return operations(id).every(([k])=>!Object.hasOwn(s.source,k))&&
        operations('seed-translator').every(([k])=>!Object.hasOwn(s.edition,k));
       return matches(s.source,'seed-publisher')&&operations(id).every(([k])=>!Object.hasOwn(s.edition,k));
      }
      export type Result={state:'confirmed';ledger:number}|{state:'absent'|'unavailable'|'failed'};
      export async function exactReceipt(a:Attempt,f:typeof fetch=fetch):Promise<Result>{
       const r=await requestJSON('/transactions/'+a.hash,f);
       if(r.state!=='present')return {state:r.state};
       const t=r.data,n=t.ledger;
       if(!Number.isSafeInteger(n)||typeof n!=='number'||n<1||t.hash!==a.hash||t.source_account!==a.actor||
          t.source_account_sequence!==(BigInt(a.sequence)+1n).toString())return {state:'unavailable'};
       if(t.successful===false)return {state:'failed'};
       const want=operations(a.id);
       if(t.successful!==true||t.operation_count!==want.length)return {state:'unavailable'};
       const q=await requestJSON('/transactions/'+a.hash+'/operations?order=asc&limit=3',f);
       const records=q.state==='present'?obj(q.data._embedded)?.records:null;
       if(!Array.isArray(records)||records.length!==want.length)return {state:'unavailable'};
       for(let i=0;i<want.length;i++){
        const o=obj(records[i]),[k,v]=want[i]!,bytes=base64(o?.value,v.length);
        if(!o||o.type!=='manage_data'||o.transaction_hash!==a.hash||o.source_account!==a.actor||o.transaction_successful!==true||
         o.name!==k||!bytes?.equals(v))return {state:'unavailable'};
       }
       return {state:'confirmed',ledger:n};
      }
      async function accountSequence(p:Pins,id:WriteId,f:typeof fetch){
       const pub=actor(p,id),r=await requestJSON('/accounts/'+pub,f);
       if(r.state!=='present'||r.data.account_id!==pub||!seq(r.data.sequence))throw Error('Expected funded actor unavailable');
       return r.data.sequence;
      }
      export async function applyBound(p:Pins,id:WriteId,input:unknown,confirm:(a:Attempt)=>Promise<Result>,
       check:(a:Attempt)=>Promise<boolean>,lock:(id:WriteId,v:object)=>Promise<void>,send:(a:Attempt)=>Promise<void>,now=boundNow){
       const a=binding(p,id,input),state=await confirm(a);
       if(state.state==='confirmed')return state;
       if(state.state!=='absent'||now()<a.from||now()>=a.until-15||!(await check(a)))throw Error('Attempt held before sign');
       await lock(id,{hash:a.hash});
       if(now()>=a.until-15)throw Error('Attempt window elapsed after claim; no repeat');
       await send(a);
       return confirm(a);
      }
      export async function performBound(p:Pins,id:WriteId,secret:()=>string|undefined,f:typeof fetch=fetch):Promise<Result>{
       const enrolled=await fixedPins();
       if(p.publisher!==enrolled.publisher||p.translator!==enrolled.translator)throw Error('Serving identities do not match audited enrollment');
       return applyBound(p,id,committed(id),a=>exactReceipt(a,f),async a=>{
        const s=await readSnapshot(p,f);
        return precondition(s,id)&&await accountSequence(p,id,f)===a.sequence;
       },claimRetained,async a=>{
        if(binding(p,id,committed(id)).hash!==a.hash)throw Error('Permit no longer authorizes this transaction');
        const tx=unsigned(a);
        if(tx.signatures.length!==0||Buffer.from(tx.hash()).toString('hex')!==a.hash)throw Error('Attempt changed before sign');
        tx.sign(verifiedSigner(secret(),a.actor));
        if(Array.from(tx.signatures).length!==1||Buffer.from(tx.hash()).toString('hex')!==a.hash)throw Error('Invalid one-shot envelope');
        try{
         await f(horizon+'/transactions',{method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12_000),
          body:new URLSearchParams({tx:tx.toEnvelope().toXDR('base64')})});
        }catch{/* Only read back the committed hash; never retry POST. */}
       });
      }
      async function cli(){
       const [mode,arg,extra]=process.argv.slice(2);
       if(extra||!['prepare','send','inspect','verify-exact','verify-initial'].includes(mode??'')||
          (mode!=='verify-initial'&&!['seed-publisher','seed-translator','live-room-change'].includes(arg??''))||
          (mode==='verify-initial'&&arg!==undefined))throw Error('Unsupported protected command');
       const p=await fixedPins(),id=arg as WriteId;
       if(mode==='prepare'){
        if(process.env.LL_PUBLISHER_SEED||process.env.LL_TRANSLATOR_SEED)throw Error('Prepare forbids key input');
        const s=await readSnapshot(p);
        if(!precondition(s,id))throw Error('Unexpected pre-write bytes');
        const sequence=await accountSequence(p,id,fetch),from=boundNow();
        console.log(JSON.stringify(plannedAttempt(p,id,sequence,from,from+600)));
       }else if(mode==='inspect'||mode==='verify-exact'){
        const a=binding(p,id,committed(id,false)),result=await exactReceipt(a);console.log(JSON.stringify({hash:a.hash,...result}));
        if(mode==='verify-exact'&&result.state!=='confirmed')throw Error('Exact receipt not proved');
       }else if(mode==='send'){
        if(id==='live-room-change')throw Error('Live send is the one protected browser click');
        if((id==='seed-publisher'&&process.env.LL_TRANSLATOR_SEED)||(id==='seed-translator'&&process.env.LL_PUBLISHER_SEED))
         throw Error('Only the exact seed role may enter the send process');
        const outcome=await performBound(p,id,()=>id==='seed-publisher'?process.env.LL_PUBLISHER_SEED:process.env.LL_TRANSLATOR_SEED);
        if(outcome.state!=='confirmed')throw Error('No exact receipt; reconcile read-only');
        console.log(JSON.stringify(outcome));
       }else{
        const a=binding(p,'seed-publisher',committed('seed-publisher',false)),b=binding(p,'seed-translator',committed('seed-translator',false));
        const x=await exactReceipt(a),y=await exactReceipt(b),s=await readSnapshot(p);
        if(x.state!=='confirmed'||y.state!=='confirmed'||s.ledger<Math.max(x.ledger,y.ledger)||
         !matches(s.source,'seed-publisher')||!matches(s.edition,'seed-translator')||s.expiresMs<=Date.now())throw Error('Initial paired proof unavailable');
        console.log(JSON.stringify({publisher:a.hash,publisherLedger:x.ledger,translator:b.hash,translatorLedger:y.ledger,commonLedger:s.ledger}));
       }
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       cli().catch(()=>{console.error('Testnet gate held; inspect only; do not repeat.');process.exitCode=1;});
      }
      ```

- [ ] **Step 4: Prove authoring offline before any protected work**
      Run: `npm run check && node --experimental-strip-types --test tests/bound-testnet.test.ts`
      Expected: Strict checking and offline unit tests exit 0; no actor calls, keys or real effects. For Task 15 launch the recorded compatible Chromium in this session first; never skip browser tests.

- [ ] **Step 5: Prepare and record exact public seed-publisher consent before its effect**
      Run: `node --experimental-strip-types src/bound-testnet.ts prepare seed-publisher > .local/seed-publisher.public.json`
      Expected: Public-only exact unsigned publisher attempt hash, actor, sequence and finite bounds descriptor written to ignored workspace. No write to Testnet. Inspect it before the next command.

      After the exact public descriptor is reviewed in the protected seat and matches the consent, execute the following. Preexisting files, malformed or changed documents, wrong actor, expired window, unresolved outcome, unrelated staging or missing run authority stop here. The Git binder refuses rewritten descriptor history.
      Run: `id=seed-publisher; git diff --cached --quiet && test ! -e docs/gates/testnet-attempts/$id.json && mkdir -p docs/gates/testnet-attempts && cp .local/$id.public.json docs/gates/testnet-attempts/$id.json && sum=$(sha256sum docs/gates/testnet-attempts/$id.json) && printf 'AUTHORIZED TESTNET %s %s\n' "$id" "${sum%% *}" >> docs/gates/2026-12-21-gate-ledger.md && git -c core.fsync=all -c core.fsyncMethod=fsync add -- docs/gates/testnet-attempts/$id.json docs/gates/2026-12-21-gate-ledger.md && git diff --cached --check && test "$(git diff --cached --name-only | wc -l)" -eq 2 && git -c core.fsync=all -c core.fsyncMethod=fsync commit -m "docs: authorize Testnet attempt $id"`
      Expected: One separate local pre-effect commit, two files only; preserve consent commit and digest. No network effect.
      Record the independently reviewed exact 40-hex commit as a nonsecret process-local value APPROVED_EFFECT_HEAD; never populate it from an unreviewed current-HEAD lookup. After the review and before effect, activate the owner-only permit.
      Run: `test -n "$APPROVED_EFFECT_HEAD" && node --experimental-strip-types src/retained.ts activate seed-publisher "$APPROVED_EFFECT_HEAD"`
      Expected: Fresh permit for this one effect only, with current retained main exactly equal to the separately reviewed commit. No key input or effect. If the independently reviewed reference is absent, return for review before effect.

- [ ] **Step 6: Send only the exact precommitted finite-lived seed-publisher envelope**
      Run: `node --env-file=.env -e 'const {spawn}=require("node:child_process");const id=process.argv[1];const {LL_PUBLISHER_SEED,LL_TRANSLATOR_SEED,...env}=process.env;const k=id==="seed-publisher"?"LL_PUBLISHER_SEED":"LL_TRANSLATOR_SEED";env[k]=id==="seed-publisher"?LL_PUBLISHER_SEED:LL_TRANSLATOR_SEED;const c=spawn(process.execPath,["--experimental-strip-types","src/bound-testnet.ts","send",id],{env,stdio:"inherit"});c.on("exit",x=>{process.exitCode=x??1});' seed-publisher`
      Expected: Exactly one compatible Testnet send after identical committed hash, current account sequence and baseline, a genuine indexed-absence classification, and fsynced effect claim. SDK signs the publisher actor only inside protected send; signed XDR exists solely in request memory.
      Run: `node --experimental-strip-types src/bound-testnet.ts inspect seed-publisher`
      Expected: Independent read-only exact hash and operations; continue only when confirmed. A matching failed ledger result, malformed success, unavailable index or genuine current absence stays held; never rerun send or replace its descriptor.

- [ ] **Step 7: Prepare and record exact public seed-translator consent before its effect**
      Run: `node --experimental-strip-types src/bound-testnet.ts prepare seed-translator > .local/seed-translator.public.json`
      Expected: Public-only exact unsigned translator attempt hash, actor, sequence and finite bounds descriptor written to ignored workspace. No write to Testnet. Inspect it before the next command.

      After the exact public descriptor is reviewed in the protected seat and matches the consent, execute the following. Preexisting files, malformed or changed documents, wrong actor, expired window, unresolved outcome, unrelated staging or missing run authority stop here. The Git binder refuses rewritten descriptor history.
      Run: `id=seed-translator; git diff --cached --quiet && test ! -e docs/gates/testnet-attempts/$id.json && mkdir -p docs/gates/testnet-attempts && cp .local/$id.public.json docs/gates/testnet-attempts/$id.json && sum=$(sha256sum docs/gates/testnet-attempts/$id.json) && printf 'AUTHORIZED TESTNET %s %s\n' "$id" "${sum%% *}" >> docs/gates/2026-12-21-gate-ledger.md && git -c core.fsync=all -c core.fsyncMethod=fsync add -- docs/gates/testnet-attempts/$id.json docs/gates/2026-12-21-gate-ledger.md && git diff --cached --check && test "$(git diff --cached --name-only | wc -l)" -eq 2 && git -c core.fsync=all -c core.fsyncMethod=fsync commit -m "docs: authorize Testnet attempt $id"`
      Expected: One separate local pre-effect commit, two files only; preserve consent commit and digest. No network effect.
      Record the independently reviewed exact 40-hex commit as a nonsecret process-local value APPROVED_EFFECT_HEAD; never populate it from an unreviewed current-HEAD lookup. After the review and before effect, activate the owner-only permit.
      Run: `test -n "$APPROVED_EFFECT_HEAD" && node --experimental-strip-types src/retained.ts activate seed-translator "$APPROVED_EFFECT_HEAD"`
      Expected: Fresh permit for this one effect only, with current retained main exactly equal to the separately reviewed commit. No key input or effect. If the independently reviewed reference is absent, return for review before effect.

- [ ] **Step 8: Send only the exact precommitted finite-lived seed-translator envelope**
      Run: `node --env-file=.env -e 'const {spawn}=require("node:child_process");const id=process.argv[1];const {LL_PUBLISHER_SEED,LL_TRANSLATOR_SEED,...env}=process.env;const k=id==="seed-publisher"?"LL_PUBLISHER_SEED":"LL_TRANSLATOR_SEED";env[k]=id==="seed-publisher"?LL_PUBLISHER_SEED:LL_TRANSLATOR_SEED;const c=spawn(process.execPath,["--experimental-strip-types","src/bound-testnet.ts","send",id],{env,stdio:"inherit"});c.on("exit",x=>{process.exitCode=x??1});' seed-translator`
      Expected: Exactly one compatible Testnet send after identical committed hash, current account sequence and baseline, a genuine indexed-absence classification, and fsynced effect claim. SDK signs the translator actor only inside protected send; signed XDR exists solely in request memory.
      Run: `node --experimental-strip-types src/bound-testnet.ts inspect seed-translator`
      Expected: Independent read-only exact hash and operations; continue only when confirmed. A matching failed ledger result, malformed success, unavailable index or genuine current absence stays held; never rerun send or replace its descriptor.

- [ ] **Step 9: Run the independently read-only acceptance gate**
      Run: `npm run check && node --experimental-strip-types --test tests/bound-testnet.test.ts && node --experimental-strip-types src/bound-testnet.ts verify-initial && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 10: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs exactly this read-only gate, reviews the staged patch and scopes the implementation/test files separately from prior gate-ledger approval commits. Never repeats an effect.
      Message: `feat: verify bound one-shot Testnet initialization`

---

### Task 15: Verify the one protected browser update and independent end-to-end control

**Files:**
- Create: `src/live-gate.ts`
- Create: `src/live-proof.ts`
- Modify: `src/main.ts`
- Modify: `src/testnet.ts`
- Modify: `src/app.ts`
- Modify: `public/view.mjs`
- Modify: `tests/offline-browser.test.mjs`
- Test: `tests/live-bound.test.ts`

**Depends on:** Task 1, Task 2, Task 3, Task 4, Task 6, Task 7, Task 8, Task 9, Task 10, Task 11, Task 12, Task 13, Task 14
**Effort:** xhigh
**Model tier:** top
**Requires:** `type Pins = { publisher: string; translator: string }`, `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`, `makeMain(args: string[], env: NodeJS.ProcessEnv): Promise<Server>`, `makeServer(options: Options): Server`, `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`, `confirmedPair(report: Report, expected: PairBytes, ledger: number, now: number): boolean`, `committed(id: AttemptId, active?: boolean): unknown`, `fixedPins(): Promise<Pins>`, `retained(): Retained`, `readCommitted(id: AttemptId, st: Retained, active?: boolean): unknown`, `liveClaim(st: Retained, expected: string): boolean`, `binding(p: Pins, id: WriteId, input: unknown): Attempt`, `performBound(p: Pins, id: WriteId, secret: () => string | undefined, f?: typeof fetch): Promise<Result>`, `exactReceipt(a: Attempt, f?: typeof fetch): Promise<Result>`, `plannedAttempt(p: Pins, id: WriteId, sequence: string, from: number, until: number): Attempt`

Upstream interfaces (literal):
- `type Pins = { publisher: string; translator: string }`
- `readSnapshot(pins: Pins, fetcher?: typeof fetch, now?: () => number): Promise<Snapshot>`
- `makeMain(args: string[], env: NodeJS.ProcessEnv): Promise<Server>`
- `makeServer(options: Options): Server`
- `toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report`
- `confirmedPair(report: Report, expected: PairBytes, ledger: number, now: number): boolean`
- `committed(id: AttemptId, active?: boolean): unknown`
- `fixedPins(): Promise<Pins>`
- `retained(): Retained`
- `readCommitted(id: AttemptId, st: Retained, active?: boolean): unknown`
- `liveClaim(st: Retained, expected: string): boolean`
- `binding(p: Pins, id: WriteId, input: unknown): Attempt`
- `performBound(p: Pins, id: WriteId, secret: () => string | undefined, f?: typeof fetch): Promise<Result>`
- `exactReceipt(a: Attempt, f?: typeof fetch): Promise<Result>`
- `plannedAttempt(p: Pins, id: WriteId, sequence: string, from: number, until: number): Attempt`

Preserve the approved UX: default read-only and fixture modes, same loopback browser confirmation and same one-point Publish interface (no write-capable cloud/public endpoint). The live hash and roles are authenticated operationally by reviewed immutable committed metadata with exact unsigned hashed operations, not by trusting the QR or local has-a-file UI. The unbound lensAdapter signing/send methods become fail-closed. The server binds historical/pending proof to the exact committed authorized ID and matching owner claim, and supplies that expected ID via the existing read-only mode route. The browser requires the exact same hash when rendering a receipt, including after tab expiry; the legacy operator receipt file and old unbound verify-live command are no longer accepted truth sources. The joined read-only verifier independently confirms exact ID, successful ledger and operations, then requires both the browser response and an independent coherent snapshot at the same fresh N with audited actors and exact pair bytes. It enforces N at or after T, monotonic age and matching loopback mode ID; a disagreement stays unverified. Only the existing protected same-Origin browser POST can invoke the bound publisher send; only the publisher variable is inherited. Exact observed Testnet confirmation is separate from the browser fixture and does not authenticate printed paper, translation meaning or room truth.

Only the authorized concierge seat may run effects from the single retained canonical primary main and its owner-only authority/journal outside Git. Scope, canonical path, original owned directory identifiers (device/inode including actor store, Git and journal), and current retained main must all match the local nontransported enrollment. Public pins, an inherited Git commit or caller CWD alone never authorize any effect, including keyless Friendbot. Enroll the retained original directory only once after independent acceptance. For each effect, mint a 180-second owner-only exact-ID permit only from the fresh independently reviewed current main commit; any later commit or HOLD revokes activation, and expiry never authorizes a retry. A read-only lookup from the retained current repository does not require an active permit, but cannot replace an immutable descriptor.  Before writing any approval file, verify the project, locked consent class, two public pins from the previously accepted wallet gate, request necessity, and original local protected store. Do not create new actors. Before any effect the lead/auditor reviews the exact public descriptor and its intended authorization, commits it and the canonical ledger entry to local main, records the commit and digest, and presents the act privately to the hub. The descriptor is immutable once committed; do not replace it or edit an expired/failed attempt. No source/test gets included in the consent commit. After each action, separately record its sanitized outcome, confirmed public hash/ledger when available, or the exact uncertainty/proof gap, in the same gate ledger before the next effect; a HOLD disables sends but never prevents read-only reconciliation. No worker, .env, environment dump or reusable signed envelope goes in any packet. Git and the crash-safe local journal are mandatory, so lack of either parks the gate.

- [ ] **Step 1: Write the failing offline test**
      File `tests/live-bound.test.ts` (complete contents):
      ```ts
      import {test} from 'node:test';
      import assert from 'node:assert/strict';
      import {StrKey} from '@stellar/stellar-sdk';
      import {makeMain} from '../src/main.ts';
      import {writerGuard} from '../src/live-gate.ts';
      import {plannedAttempt} from '../src/bound-testnet.ts';
      const p={publisher:StrKey.encodeEd25519PublicKey(Buffer.alloc(32,3)),translator:StrKey.encodeEd25519PublicKey(Buffer.alloc(32,4))};
      test('operator guard refuses missing/unbound authority and translator input, preserves localhost fixture path',async()=>{
       const bad=()=>{throw Error('Should not read pins');};
       assert.throws(()=>writerGuard({LL_TRANSLATOR_SEED:'test-only'},bad),/Translator/);
       assert.throws(()=>writerGuard({},bad),/publisher/);
       assert.throws(()=>writerGuard({LL_PUBLISHER_SEED:'unused-test-only'},()=>p,()=>null),/metadata/);
       const a=plannedAttempt(p,'live-room-change','1',10,100);
       assert.equal(typeof writerGuard({LL_PUBLISHER_SEED:'unused-test-only'},()=>p,()=>a),'function');
       await assert.rejects(makeMain(['--mainnet'],{}));
       const fixture=await makeMain(['--fixture'],{});
       assert.equal(fixture.listening,false);fixture.close();
      });
      import {joinedProof,renderBoundReceipt} from '../src/live-proof.ts';
      import {fixture} from '../src/fixture.ts';
      import {catalog,digest,sourceKey} from '../src/catalog.ts';
      import {toReport} from '../src/report.ts';
      test('rendering and joined verification require the exact approved receipt and same coherent bytes',async()=>{
       const a=plannedAttempt(p,'live-room-change','1',10,100), f=fixture();
       f.source[sourceKey('room-change')]=digest(catalog['room-change'].r2!).toString('base64');
       f.ledger=13;
       const report=toReport(f,p,'live',{notice:'room-change',locale:'es',edition:'e1'},Date.now());
       const result={state:'confirmed',ledger:12} as const, look=async()=>result, mode={mode:'live',approvedReceiptHash:a.hash};
       const render=await renderBoundReceipt(p,a,true,report,look);
       assert.equal(render.hash,a.hash);assert.equal(render.paired,true);
       assert.equal((await renderBoundReceipt(p,a,false,report,look)).hash,null);
       const receipt={...render};
       assert(joinedProof(p,a,result,mode,{report,receipt},report,8));
       assert(!joinedProof(p,a,result,mode,{report,receipt:{...receipt,hash:'b'.repeat(64)}},report,8));
       assert(!joinedProof(p,a,result,mode,{report,receipt:{...receipt,ledger:11}},report,8));
       assert(!joinedProof(p,a,result,{...mode,approvedReceiptHash:'b'.repeat(64)},{report,receipt},report,8));
       assert(!joinedProof(p,a,{state:'unavailable'},mode,{report,receipt},report,8));
       assert(!joinedProof(p,a,result,mode,{report,receipt},{...report,ledger:14},8));
       assert(!joinedProof(p,a,result,mode,{report:{...report,accounts:[p.translator,p.publisher]},receipt},report,8));
       assert(!joinedProof(p,a,result,mode,{report:{...report,cards:report.cards.map(c=>({...c,sourceRecord:'wrong'}))},receipt},report,8));
       assert(!joinedProof(p,a,result,mode,{report,receipt},report,report.ttlMs));
      });
      ```

- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/live-bound.test.ts`
      Expected: FAIL — the new planned module is absent.

- [ ] **Step 3: Implement the scoped minimum**
      File `src/live-gate.ts` (complete contents):
      ```ts
      import type {Pins} from './types.ts';
      import {binding,performBound} from './bound-testnet.ts';
      import {committed} from './effect-journal.ts';
      export function writerGuard(env:NodeJS.ProcessEnv,p:()=>Pins,readAuthorization:()=>unknown=()=>committed('live-room-change')){
       if(env.LL_TRANSLATOR_SEED)throw Error('Translator secret cannot enter the serving process');
       if(!env.LL_PUBLISHER_SEED)throw Error('No permitted publisher key binding');
       const checked=binding(p(),'live-room-change',readAuthorization());
       return async()=>{
        if(binding(p(),'live-room-change',committed('live-room-change')).hash!==checked.hash)
         throw Error('The approved browser attempt changed; reload only after review');
        await performBound(p(),'live-room-change',()=>env.LL_PUBLISHER_SEED);
       };
      }
      ```

      File `src/live-proof.ts` (complete contents):
      ```ts
      import {resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      import {catalog,digest} from './catalog.ts';
      import {confirmedPair} from './proof.ts';
      import {emptyReport,toReport} from './report.ts';
      import type {Report} from './report.ts';
      import type {Pins} from './types.ts';
      import type {Receipt} from './app.ts';
      import {binding,exactReceipt} from './bound-testnet.ts';
      import type {Attempt,Result} from './bound-testnet.ts';
      import {fixedPins,obj,readCommitted} from './effect-journal.ts';
      import {liveClaim,retained} from './retained.ts';
      import {readSnapshot} from './horizon.ts';
      const sel={notice:'room-change',locale:'es',edition:'e1'} as const;
      const target=catalog[sel.notice],control=catalog['garden-chat'];
      const pair={targetSource:digest(target.r2!).toString('base64'),targetEdition:Buffer.concat([digest(target.r1),digest(target.es)]).toString('base64'),
       controlSource:digest(control.r1).toString('base64'),controlEdition:Buffer.concat([digest(control.r1),digest(control.es)]).toString('base64')};
      const empty={hash:null,ledger:null,paired:false,status:'No authorized publication receipt'} satisfies Receipt;
      const samePins=(a:Pins,b:Pins)=>a.publisher===b.publisher&&a.translator===b.translator;
      function exactPair(p:Pins,report:unknown,ledger:number,spent:number):boolean{
       const r=obj(report);
       if(!r||r.mode!=='live'||typeof r.ledger!=='number'||!Number.isSafeInteger(r.ledger)||r.ledger<ledger||
          typeof r.ttlMs!=='number'||!Number.isFinite(r.ttlMs)||r.ttlMs<=spent||!Array.isArray(r.accounts)||r.accounts.length!==2||
          r.accounts[0]!==p.publisher||r.accounts[1]!==p.translator||!Array.isArray(r.cards)||!r.cards.every(obj))return false;
       return confirmedPair(r as unknown as Report,pair,ledger,spent);
      }
      export async function renderBoundReceipt(p:Pins,a:Attempt|undefined,hasClaim:boolean,report:Report,
       lookup:(a:Attempt)=>Promise<Result>,now=()=>performance.now()):Promise<Receipt>{
       if(!a||!hasClaim)return empty;
       const start=now(),r=await lookup(a);
       if(r.state!=='confirmed')return {hash:a.hash,ledger:null,paired:false,status:'Pending or unverified Testnet transaction'};
       return {hash:a.hash,ledger:r.ledger,paired:exactPair(p,report,r.ledger,now()-start),status:'Historical confirmed Testnet transaction'};
      }
      export function joinedProof(p:Pins,a:Attempt,r:Result,mode:unknown,body:unknown,independent:Report,spent:number):boolean{
       const m=obj(mode),b=obj(body),receipt=obj(b?.receipt),report=obj(b?.report);
       if(r.state!=='confirmed'||!Number.isSafeInteger(r.ledger)||r.ledger<1||!Number.isFinite(spent)||spent<0||
          m?.mode!=='live'||m.approvedReceiptHash!==a.hash||!receipt||receipt.hash!==a.hash||
          receipt.ledger!==r.ledger||receipt.paired!==true||!report||report.ledger!==independent.ledger)return false;
       return exactPair(p,report,r.ledger,spent)&&exactPair(p,independent,r.ledger,spent);
      }
      async function lookupLocal(p:Pins){
       const st=retained(),enrolled=await fixedPins();
       if(!samePins(p,enrolled))throw Error('Observed pins differ from audited enrollment');
       const a=binding(p,'live-room-change',readCommitted('live-room-change',st,false));
       return {a,claimed:liveClaim(st,a.hash)};
      }
      export function liveReaderProof(p:Pins){
       return {
        expected:async()=>{try{return (await lookupLocal(p)).a.hash;}catch{return null;}},
        receipt:async(report:Report)=>{
         try{
          const {a,claimed}=await lookupLocal(p);
          const result=await renderBoundReceipt(p,a,claimed,report,exactReceipt);
          const after=await lookupLocal(p);
          return after.a.hash===a.hash&&after.claimed?result:empty;
         }catch{return empty;}
        }
       };
      }
      async function readLocal(path:'/mode'|'/check?notice=room-change&locale=es&edition=e1'){
       const r=await fetch('http://127.0.0.1:8787'+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10_000)});
       if(r.status!==200)throw Error('No exact local proof');
       return r.json() as Promise<unknown>;
      }
      async function verifyJoined(){
       if(process.env.LL_PUBLISHER_SEED||process.env.LL_TRANSLATOR_SEED)throw Error('Verifier does not receive key variables');
       const p=await fixedPins(),{a,claimed}=await lookupLocal(p);if(!claimed)throw Error('No matching retained claim');
       for(let attempt=0;attempt<3;attempt++){
        const start=performance.now();
        const [mode,body,tx,s]=await Promise.all([readLocal('/mode'),readLocal('/check?notice=room-change&locale=es&edition=e1'),
         exactReceipt(a),readSnapshot(p)]);
        const after=await lookupLocal(p);
        const independent=s.expiresMs>Date.now()?toReport(s,p,'live',sel,Date.now()):emptyReport('live','unavailable');
        if(after.claimed&&after.a.hash===a.hash&&joinedProof(p,a,tx,mode,body,independent,performance.now()-start)&&tx.state==='confirmed'){
         console.log(JSON.stringify({hash:a.hash,confirmedLedger:tx.ledger,commonLedger:independent.ledger}));return;
        }
       }
       throw Error('No exact, current, joined proof; inspect only, do not repeat the action');
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       const p=process.argv[2]==='verify-joined'&&process.argv[3]===undefined?verifyJoined():Promise.reject(Error('Unsupported proof command'));
       p.catch(()=>{console.error('Canonical joined proof unverified');process.exitCode=1;});
      }
      ```

      File `src/main.ts` (complete contents):
      ```ts
      import {readFile} from 'node:fs/promises';
      import {resolve} from 'node:path';
      import {fileURLToPath} from 'node:url';
      import {StrKey} from '@stellar/stellar-sdk';
      import {makeServer} from './app.ts';
      import type {Server} from 'node:http';
      import {fixtureReader} from './fixture.ts';
      import {readSnapshot} from './horizon.ts';
      import {emptyReport,toReport} from './report.ts';
      import {writerGuard} from './live-gate.ts';
      import {fixedPins} from './effect-journal.ts';
      import {liveReaderProof} from './live-proof.ts';
      import type {Pins} from './types.ts';
      export async function makeMain(args:string[],env:NodeJS.ProcessEnv):Promise<Server>{
       if(args.length>1||args.some(x=>!['--fixture','--operator'].includes(x)))throw Error('Select read-only, fixture, or gated operator');
       if(args[0]==='--fixture')return makeServer({mode:'fixture',read:s=>fixtureReader(s,true)});
       const pins=JSON.parse(await readFile('.local/pins.json','utf8')) as Pins;
       if(![pins.publisher,pins.translator].every(k=>typeof k==='string'&&StrKey.isValidEd25519PublicKey(k))||pins.publisher===pins.translator)
        throw Error('Configure the two separate project Testnet actors');
       const writer=args[0]==='--operator';
       if(writer&&env.LL_TRANSLATOR_SEED)throw Error('Translator secret cannot enter the serving process');
       const enrolled=writer?await fixedPins():pins;
       if(pins.publisher!==enrolled.publisher||pins.translator!==enrolled.translator)throw Error('Serving identities differ from audited enrollment');
       const publish=writer?writerGuard(env,()=>enrolled):undefined;
       const proof=liveReaderProof(pins);
       return makeServer({mode:'live',
        read:async s=>{try{return toReport(await readSnapshot(pins),pins,'live',s,Date.now());}catch{return emptyReport('live','unavailable');}},
        publish,receipt:proof.receipt,approvedReceiptHash:proof.expected});
      }
      if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
       makeMain(process.argv.slice(2),process.env).then(app=>app.listen(8787,'127.0.0.1',()=>console.log('Locale Latch local server is listening on port 8787')))
       .catch(()=>{console.error('Local setup or mode is unavailable; no secrets printed.');process.exitCode=1;});
      }
      ```

      File `src/testnet.ts` (complete contents):
      ```ts
      import { Keypair,StrKey } from '@stellar/stellar-sdk';
      import { readSnapshot } from './horizon.ts';
      import type { Pins } from './types.ts';
      import type { Adapter } from './operator.ts';
      export const testnet='https://horizon-testnet.stellar.org';
      export function verifiedSigner(input:string|undefined,pub:string):Keypair{
       if(!input||!StrKey.isValidEd25519SecretSeed(input)||!StrKey.isValidEd25519PublicKey(pub))throw Error('Testnet signer unavailable');
       const signer=Keypair.fromSecret(input);
       if(signer.publicKey()!==pub)throw Error('Testnet signer mismatch');
       return signer;
      }
      export function lensAdapter(pins:Pins):Adapter{
       return {
        observe:()=>readSnapshot(pins),
        async prepare(){throw Error('Use an audited one-shot Testnet attempt');},
        async send(){throw Error('Read-only lens adapter');},
        async lookup(hash){
         if(!/^[a-f0-9]{64}$/.test(hash))return null;
         const opts={cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)} as const;
         const r=await fetch(testnet+'/transactions/'+hash,opts);if(!r.ok)return null;
         const o=await fetch(testnet+'/transactions/'+hash+'/operations?limit=2',opts);if(!o.ok)return null;
         const records=(await o.json())?._embedded?.records;
         return {tx:await r.json(),operations:Array.isArray(records)?records:null};
        }
       };
      }
      ```

      File `src/app.ts` (complete contents):
      ```ts
      import { createServer } from 'node:http';
      import type { Server,ServerResponse } from 'node:http';
      import { readFile } from 'node:fs/promises';
      import QRCode from 'qrcode';
      import { parseSelection } from './catalog.ts';
      import type { Selection } from './catalog.ts';
      import { emptyReport } from './report.ts';
      import type { Mode,Report } from './report.ts';
      export type Receipt={hash:string|null;ledger:number|null;paired:boolean;status:string};
      export type Options={mode:Mode;read:(selection:Selection)=>Promise<Report>;publish?:()=>Promise<void>;receipt?:(report:Report)=>Promise<Receipt>;approvedReceiptHash?:()=>Promise<string|null>};
      const assets={'/':['../public/index.html','text/html; charset=utf-8'],'/status.mjs':['../public/status.mjs','text/javascript; charset=utf-8'],'/view.mjs':['../public/view.mjs','text/javascript; charset=utf-8']} as const;
      function answer(r:ServerResponse,status:number,content:unknown){
       r.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});r.end(JSON.stringify(content));
      }
      export function makeServer(options:Options):Server{
       const srv=createServer(async(req,res)=>{
        try{
         const a=srv.address();
         if(!a||typeof a==='string'||a.address!=='127.0.0.1'){answer(res,403,{error:'Loopback required'});return;}
         const host='127.0.0.1:'+a.port,origin='http://'+host;
         if(req.headers.host!==host){answer(res,403,{error:'Host rejected'});return;}
         const u=new URL(req.url??'/',origin);
         if(u.origin!==origin){answer(res,403,{error:'URL rejected'});return;}
         if(u.pathname==='/operator/publish'&&options.publish&&options.mode==='live'){
          if(req.method!=='POST'||req.headers.origin!==origin||u.search||req.headers['transfer-encoding']||(req.headers['content-length']??'0')!=='0'){
           answer(res,403,{error:'Operator request rejected'});return;
          }
          await options.publish();answer(res,202,{status:'Check Testnet evidence'});return;
         }
         if(req.method!=='GET'){answer(res,404,{error:'Not found'});return;}
         if(Object.hasOwn(assets,u.pathname)){
          const [file,ct]=assets[u.pathname as keyof typeof assets];
          const data=await readFile(new URL(file,import.meta.url));
          res.writeHead(200,{'Content-Type':ct,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(data);return;
         }
         if(u.pathname==='/mode'){
          const approvedReceiptHash=options.mode==='live'?await options.approvedReceiptHash?.()??null:null;
          answer(res,200,{mode:options.mode,operator:!!options.publish&&options.mode==='live',approvedReceiptHash});return;
         }
         if(u.pathname==='/qr'||u.pathname==='/check'){
          const selection=parseSelection(u.searchParams);
          if(!selection){answer(res,400,{report:emptyReport(options.mode,'mismatched'),receipt:null});return;}
          if(u.pathname==='/qr'){
           const exact=origin+'/?notice='+selection.notice+'&locale=es&edition=e1';
           res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});res.end(await QRCode.toBuffer(exact,{errorCorrectionLevel:'M',width:320}));return;
          }
          let report=await options.read(selection);
          const since=performance.now();
          let receipt=options.receipt&&options.mode==='live'?await options.receipt(report):null;
          report={...report,ttlMs:Math.max(0,report.ttlMs-(performance.now()-since))};
          if(report.ttlMs<=0&&report.ledger!==null){report=emptyReport(options.mode,'unavailable');if(receipt)receipt={...receipt,paired:false};}
          answer(res,200,{report,receipt});return;
         }
         answer(res,404,{error:'Not found'});
        }catch{if(!res.headersSent)answer(res,503,{report:emptyReport(options.mode,'unavailable'),receipt:null});else res.end();}
       });
       return srv;
      }
      ```

      File `public/view.mjs` (complete contents):
      ```javascript
      import {createGuard} from '/status.mjs';
      const guard=createGuard(()=>performance.now());
      const known=['room-change','garden-chat'];
      const statuses={current:'Current edition','source-changed':'Source changed',mismatched:'Edition mismatch',unavailable:'Unable to verify'};
      const get=id=>document.getElementById(id);
      const query=(n)=>'notice='+n+'&locale=es&edition=e1';
      const selection=location.search.slice(1)||query(known[0]);
      for(const n of known){
       const a=document.createElement('a');a.href='/?'+query(n);a.textContent=n;get('links').append(a,' ');
       const img=document.createElement('img');img.src='/qr?'+query(n);img.alt='QR linking to '+n+' Spanish edition e1';img.width=96;img.height=96;get('links').append(img,' ');
      }
      function text(tag,parent,value){const d=document.createElement(tag);d.textContent=value;parent.append(d);return d;}
      function link(parent,url,label){const a=text('a',parent,label);a.href=url;parent.append(' ');}
      let outcome='Checking',historic=null,previous=[];
      function render(){
       const active=guard.current(); const report=active?.report;
       const next=[active,historic,outcome];if(next.every((item,i)=>previous[i]===item))return;previous=next;
       get('cards').replaceChildren();get('status').textContent=report?(report.mode==='fixture'?'Fixture comparison':'Verified observation available'):outcome;
       if(!report&&outcome==='Verified observation available')get('status').textContent='Observation expired — check again';
       if(report){
        const live=report.mode==='live'&&report.ledger!==null;
        for(const c of report.cards){
         const card=text('article',get('cards'),'');text('h2',card,c.title+(c.selected?' (selected flyer)':''));
         const label=(statuses[c.state]??statuses.unavailable);
         text('p',card,live?label+' as of Testnet ledger '+report.ledger:'Offline example: '+label);
         if(c.translation)text('p',card,'Printed-language edition text: '+c.translation);
         if(c.editionSource)text('p',card,'Edition source: '+c.editionSource);
         if(c.currentSource)text('p',card,'Observed publisher source: '+c.currentSource);
         if(live){
          link(card,'https://horizon-testnet.stellar.org/ledgers/'+report.ledger,'Observed ledger');
          report.accounts.forEach((id,i)=>{if(/^G[A-Z2-7]{55}$/.test(id))link(card,'https://horizon-testnet.stellar.org/accounts/'+id,i?'Approved translator':'Publisher');});
         }
        }
       }
       const receipt=get('receipt');receipt.replaceChildren();
       if(historic?.hash&&/^[a-f0-9]{64}$/.test(historic.hash)&&historic.ledger!==null){
        link(receipt,'https://horizon-testnet.stellar.org/transactions/'+historic.hash,'Historical Testnet transaction');
        receipt.append(' Confirmed ledger '+historic.ledger+'. ');
       }
       if(active?.receipt?.paired&&report?.mode==='live')receipt.append('Update and unchanged control observed together at ledger '+report.ledger+'.');
       else if(historic)receipt.append(historic.ledger===null?historic.status:'No current verified update/control pair.');
      }
      async function refresh(){
       const t=guard.begin();const currentTicket=t;
       refresh.ticket=t;refresh.pending=true;
       outcome='Checking';render();
       try{
        const [response,modeResponse]=await Promise.all([fetch('/check?'+selection,{cache:'no-store'}),fetch('/mode',{cache:'no-store'})]);
        const [d,m]=await Promise.all([response.json(),modeResponse.json()]);if(refresh.ticket!==currentTicket)return;
        if(!response.ok){historic=null;throw Error('Report unavailable');}
        const hash=modeResponse.ok&&m?.mode==='live'?m.approvedReceiptHash:null;
        const supplied=d?.receipt;
        const same=typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&supplied?.hash===hash;
        const bound=same&&d?.report?.mode==='live'&&
         (supplied.ledger===null||(Number.isSafeInteger(supplied.ledger)&&supplied.ledger>0))
         ?{...supplied,paired:supplied.paired===true&&supplied.ledger!==null&&Number.isSafeInteger(d.report.ledger)&&d.report.ledger>=supplied.ledger}
         :null;
        historic=bound;
        if(d.report.ttlMs>0&&guard.accept(t,{report:d.report,receipt:bound,ttlMs:d.report.ttlMs})){
         outcome='Verified observation available';render();return;
        }
        outcome=d.report.cards.every(c=>c.state==='mismatched')?'Edition mismatch':'Unable to verify';
       }catch{if(refresh.ticket!==currentTicket)return;outcome='Unable to verify';}
       finally{if(refresh.ticket===currentTicket)refresh.pending=false;}
       render();
      }
      fetch('/mode').then(r=>r.json()).then(m=>{
       get('mode').textContent=m.mode==='fixture'?'OFFLINE FIXTURE — no testnet proof':'Stellar Testnet';
       get('publish').hidden=!m.operator;
      }).catch(()=>{get('mode').textContent='Mode unavailable';});
      get('refresh').addEventListener('click',refresh);
      get('publish').addEventListener('click',async()=>{
       if(!confirm('Publish the one fictional room change on Stellar Testnet?'))return;
       guard.invalidate();refresh.ticket=null;refresh.pending=false;historic=null;outcome='Checking Testnet publication';render();
       try{await fetch('/operator/publish',{method:'POST'});}catch{/* reconcile by recorded hash, never automatically repeat */}
       await refresh();
      });
      addEventListener('focus',render);document.addEventListener('visibilitychange',render);
      setInterval(render,250);setInterval(()=>{if(!document.hidden&&!refresh.pending)refresh();},8000);refresh();
      ```

      File `tests/offline-browser.test.mjs` (complete contents):
      ```javascript
      import { test } from 'node:test';
      import assert from 'node:assert/strict';
      import { once } from 'node:events';
      import { chromium } from 'playwright';
      import jsQR from 'jsqr';
      import { PNG } from 'pngjs';
      import { makeServer } from '../src/app.ts';
      import { fixtureReader } from '../src/fixture.ts';
      test('offline visitor sees both editions and correctly decodable QR, never live evidence',async()=>{
       const q='notice=room-change&locale=es&edition=e1';
       let delayed=false, testAge=false;
       const s=makeServer({mode:'fixture',read:async(sel)=>{
        if(delayed)await new Promise(r=>setTimeout(r,100));
        const m=await fixtureReader(sel,true);
        return testAge?{...m,ttlMs:800}:m;
       }});
       s.listen(0,'127.0.0.1');await once(s,'listening');
       const origin='http://127.0.0.1:'+s.address().port;
       const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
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
       s.listen(0,'127.0.0.1');await once(s,'listening');
       const origin='http://127.0.0.1:'+s.address().port;
       const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{});
       try{
        const page=await browser.newPage();
        const fixture=await fixtureReader({notice:'room-change',locale:'es',edition:'e1'},true);
        let supplied='b'.repeat(64);
        await page.route('**/mode',r=>r.fulfill({json:{mode:'live',operator:false,approvedReceiptHash:'a'.repeat(64)}}));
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
      ```

- [ ] **Step 4: Prove authoring offline before any protected work**
      Run: `npm run check && node --experimental-strip-types --test tests/live-bound.test.ts tests/offline-browser.test.mjs`
      Expected: Strict checking and offline unit tests exit 0; no actor calls, keys or real effects. For Task 15 launch the recorded compatible Chromium in this session first; never skip browser tests.

- [ ] **Step 5: Prepare and record exact public live-room-change consent before its effect**
      Run: `node --experimental-strip-types src/bound-testnet.ts prepare live-room-change > .local/live-room-change.public.json`
      Expected: Public-only exact one immutable unsigned publisher room-change hash, identity, sequence and finite bounds descriptor written to ignored workspace. No write to Testnet. Inspect it before the next command.

      After the exact public descriptor is reviewed in the protected seat and matches the consent, execute the following. Preexisting files, malformed or changed documents, wrong actor, expired window, unresolved outcome, unrelated staging or missing run authority stop here. The Git binder refuses rewritten descriptor history.
      Run: `id=live-room-change; git diff --cached --quiet && test ! -e docs/gates/testnet-attempts/$id.json && mkdir -p docs/gates/testnet-attempts && cp .local/$id.public.json docs/gates/testnet-attempts/$id.json && sum=$(sha256sum docs/gates/testnet-attempts/$id.json) && printf 'AUTHORIZED TESTNET %s %s\n' "$id" "${sum%% *}" >> docs/gates/2026-12-21-gate-ledger.md && git -c core.fsync=all -c core.fsyncMethod=fsync add -- docs/gates/testnet-attempts/$id.json docs/gates/2026-12-21-gate-ledger.md && git diff --cached --check && test "$(git diff --cached --name-only | wc -l)" -eq 2 && git -c core.fsync=all -c core.fsyncMethod=fsync commit -m "docs: authorize Testnet attempt $id"`
      Expected: One separate local pre-effect commit, two files only; preserve consent commit and digest. No network effect.
      Record the independently reviewed exact 40-hex commit as a nonsecret process-local value APPROVED_EFFECT_HEAD; never populate it from an unreviewed current-HEAD lookup. After the review and before effect, activate the owner-only permit.
      Run: `test -n "$APPROVED_EFFECT_HEAD" && node --experimental-strip-types src/retained.ts activate live-room-change "$APPROVED_EFFECT_HEAD"`
      Expected: Fresh permit for this one effect only, with current retained main exactly equal to the separately reviewed commit. No key input or effect. If the independently reviewed reference is absent, return for review before effect.

- [ ] **Step 6: Start the protected localhost writer only after exact reviewed authorization**
      Run: `node --env-file=.env -e 'const {spawn}=require("node:child_process");const {LL_TRANSLATOR_SEED,...env}=process.env;const c=spawn(process.execPath,["--experimental-strip-types","src/main.ts","--operator"],{env,stdio:"inherit"});c.on("exit",x=>{process.exitCode=x??1})'`
      Expected: Application loopback binding only. Refuse missing authorization, translator binding or differing supported SDK transaction ID.

- [ ] **Step 7: Confirm once in the official local visitor/operator surface**
      Open http://127.0.0.1:8787 only in the isolated verified project browser. Confirm initialization; in the first default view both editions share a recent known Testnet observation. Check the precommitted expected ID and activation decision, then click Publish room change and confirm its browser dialog once. Never use a CLI to send the live update. Use the already verified project-compatible E8 Chromium through explicit CHROMIUM_EXECUTABLE with the pinned Playwright package; reprobe actual browser in this session before the offline and joined gates. On transport ambiguity, pending UI or startup failure, keep the claimed hash; inspect only, never click again.

- [ ] **Step 8: Reconcile by exact hash after the one click**
      Run: `node --experimental-strip-types src/bound-testnet.ts inspect live-room-change`
      Expected: Read classification from committed ID, without activating a key. Confirm once the exact successful effective operation and then changed target/unchanged control together. Genuine 404, malformed successful response, unavailable index or failed matching receipt remains no proof.

- [ ] **Step 9: Run the independently read-only acceptance gate**
      Run: `npm run check && node --experimental-strip-types --test tests/live-bound.test.ts tests/runtime-boundaries.test.ts tests/operator.test.ts tests/offline-browser.test.mjs && node --experimental-strip-types src/bound-testnet.ts verify-exact live-room-change && node --experimental-strip-types src/live-proof.ts verify-joined && printf 'PASS\n'`
      Expected: PASS

- [ ] **Step 10: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs exactly this read-only gate, reviews the staged patch and scopes the implementation/test files separately from prior gate-ledger approval commits. Never repeats an effect.
      Message: `feat: prove one precommitted Testnet room-change update`

---

### Task 16: Write the judge-facing web-app README and required run overlay

**Files:**
- Create: `README.md`

**Depends on:** Task 6, Task 7, Task 10, Task 11
**Effort:** medium
**Model tier:** standard

R1-web-app v1, with exact event overlay heading “How to run” in event.md submission requirement 3. Optional Contract addresses omitted because this uses classic operations; optional Roadmap included. No invented demo URL or confirmed transaction.

- [ ] **Step 1: Check the missing README against the literal schema**
      Run: `test ! -f README.md`
      Expected: README absent prior to its documentation task.

- [ ] **Step 2: Write the complete schema-conforming README**
      File `README.md` (complete contents):
      ```markdown
      <!-- readme-schema: R1-web-app v1 + event-overlay -->
      # Locale Latch
      Check whether a translated workshop flyer still matches the library's observed source notice.

      ## Demo
      TBD-post-build:demo-video-URL
      TBD-post-build:confirmed-testnet-transaction-hash

      ## What it does
      A fictional library publishes two workshop notices and a separate translator publishes Spanish editions. Locale Latch checks a visitor's QR against the exact translation edition and a recent shared Stellar Testnet observation. Change one source notice and its edition shows Source changed while the unaffected notice remains current. This does not verify printed paper, translation semantics or where a workshop really happens.

      ## Quickstart
      Run `npm ci` then `npm start -- --fixture` and open http://127.0.0.1:8787. The labeled offline fixture demonstrates the two statuses. It never shows a live receipt.

      ## Built at Stellar Hacks: Full Orbit
      One open pool, public-good operational tooling. Solo builder with AI assistance. This project uses only two synthetic notices and standard Stellar Testnet account data. The offline demonstration and genuinely verified Testnet proof are separate.

      ## How it works
      The QR identifies a known edition and cannot select an issuer, network or content origin. The local reader checks configured library and translator accounts at matching Horizon response ledgers and expires old results. The optional, explicitly gated loopback operator may perform one fixed test-only source update.

      ## Tech stack
      TypeScript 5.9.3, Node ≥22.12, Stellar JS SDK 17.4.0, qrcode 1.5.4, Stellar Testnet Horizon. No bespoke contract.

      ## Run locally
      Run `npm start -- --fixture` for offline mode or `npm start` for a provisioned read-only Testnet project. Start read-only with the two project-only public IDs configured by gated setup. Never use owner secrets, real funds or mainnet. `LL_PUBLISHER_SEED` is for the consented local writer; `LL_TRANSLATOR_SEED` is for setup only and must not enter the serving process. No values belong in README. `CHROMIUM_EXECUTABLE` optionally names a local Chromium for browser tests. Use `npm run test:offline` with a verified compatible Chromium.

      ## How to run
      Use the quickstart for a deterministic offline read. For signed Testnet proof follow the separately gated actor, faucet, seed and publication actions; verify the actual transaction hash and both recent responses at or after the transaction ledger. A missing gate stays unverified. No production hosting.

      ## Roadmap
      Field demand, actual public-library use and supported production trust configuration are untested. This is a fictional Testnet prototype.

      ## License
      Confirm owner-approved project licensing and redistribution rights for attached material before any publication. No redistribution authorization or public license for third-party research is implied.
      ```
      The heading order is ["# Locale Latch", "## Demo", "## What it does", "## Quickstart", "## Built at Stellar Hacks: Full Orbit", "## How it works", "## Tech stack", "## Run locally", "## How to run", "## Roadmap", "## License"]; demo screenshot and hosted links are omitted because none are required for this local release. Keep only the named build-output lines until closing gate.

- [ ] **Step 3: Run the acceptance gate**
      Run: `node -e 'const f=require("node:fs").readFileSync("README.md","utf8").split(/\r?\n/);const want=["# Locale Latch","## Demo","## What it does","## Quickstart","## Built at Stellar Hacks: Full Orbit","## How it works","## Tech stack","## Run locally","## How to run","## Roadmap","## License"];let fence=false;const got=[];for(const l of f){if(l.startsWith(String.fromCharCode(96).repeat(3)))fence=!fence;else if(!fence&&/^#{1,2} /.test(l))got.push(l)};if(fence||f[0]!=="<!-- readme-schema: R1-web-app v1 + event-overlay -->"||JSON.stringify(got)!==JSON.stringify(want)){console.error("FAIL");process.exitCode=1}else console.log("PASS")'`
      Expected: PASS

- [ ] **Step 4: Commit (kernel-performed — no agent runs this)**
      Kernel re-runs the gate, scopes changed paths to the Files list and commits the result.
      Message: `docs: explain Locale Latch local run and evidence`
