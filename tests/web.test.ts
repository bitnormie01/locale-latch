import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import { freighterSigner, type FreighterApi } from '../src/freighter.ts';
import { createGuard } from '../src/guard.ts';
import { parseHash, toHash } from '../src/links.ts';

test('links round trip and reject missing or malformed values', () => {
  const route = { page: 'check' as const, publisher: Keypair.random().publicKey(), translator: Keypair.random().publicKey(), notice: 'room', language: 'es', flyer: '0123456789abcdef' };
  assert.deepEqual(parseHash(toHash(route)), route);
  assert.equal(parseHash(toHash({ ...route, flyer: undefined })), null);
  assert.equal(parseHash(toHash({ ...route, publisher: 'GABC' })), null);
  assert.equal(parseHash('#/nope'), null);
  assert.equal(parseHash('')?.page, 'home');
});

test('an observation disappears when stale and a superseded reply is ignored', () => {
  let now = 0;
  const guard = createGuard(() => now);
  const old = guard.begin();
  const fresh = guard.begin();
  assert.equal(guard.accept(old, { ttlMs: 1000 }), false);
  now = 100;
  assert.equal(guard.accept(fresh, { ttlMs: 1000 }), true);
  now = 999;
  assert.ok(guard.current());
  now = 1000;
  assert.equal(guard.current(), null);
});

// A test double: the real extension has not been exercised.
const wallet = (over: Partial<FreighterApi> = {}): FreighterApi => ({
  isConnected: async () => ({ isConnected: true }),
  requestAccess: async () => ({ address: 'GADDRESS' }),
  getNetworkDetails: async () => ({ networkPassphrase: Networks.TESTNET }),
  signTransaction: async () => ({ signedTxXdr: 'signed' }),
  ...over,
});

test('Freighter is used on Testnet only, and its refusals surface', async () => {
  assert.equal(await (await freighterSigner(wallet())).sign('x'), 'signed');
  await assert.rejects(freighterSigner(wallet({ isConnected: async () => ({ isConnected: false }) })), /not installed/);
  await assert.rejects(freighterSigner(wallet({ getNetworkDetails: async () => ({ networkPassphrase: Networks.PUBLIC }) })), /Test Net/);
  const refused = await freighterSigner(wallet({ signTransaction: async () => ({ signedTxXdr: '', error: { message: 'User declined' } }) }));
  await assert.rejects(refused.sign('x'), /User declined/);
});
