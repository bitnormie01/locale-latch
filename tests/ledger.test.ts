import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { fundWithFriendbot, keySigner, publishNotice, publishTranslation, sourceOf } from '../src/ledger.ts';
import { lastChange, readSnapshot } from '../src/horizon.ts';
import { compare } from '../src/records.ts';
import { runStory, STORY } from '../src/story.ts';
import { fakeLedger } from './fake-ledger.ts';

async function setup() {
  const ledger = fakeLedger();
  const keys = [Keypair.random(), Keypair.random()];
  for (const key of keys) await fundWithFriendbot(key.publicKey(), ledger.fetcher);
  return { ledger, publisher: keySigner(keys[0]!), translator: keySigner(keys[1]!) };
}

test('publish, translate and change, through signed transactions', async () => {
  const { ledger, publisher, translator } = await setup();
  const route = await runStory(publisher, translator, () => {}, ledger.fetcher);
  const read = async () => {
    const snapshot = await readSnapshot(publisher.publicKey, translator.publicKey, ledger.fetcher);
    return compare({ publisher: publisher.publicKey, notice: route.notice!, language: 'es', flyer: route.flyer }, snapshot.publisher, snapshot.translator);
  };
  assert.equal((await read()).state, 'current');
  const hash = await publishNotice(publisher, STORY.notice, STORY.revised, ledger.fetcher);
  assert.equal((await read()).state, 'source-changed');
  assert.equal(await sourceOf(publisher.publicKey, STORY.notice, ledger.fetcher), STORY.revised);
  assert.equal((await lastChange(publisher.publicKey, 'll2:s:', ledger.fetcher))?.hash, hash);
});

test('one account cannot be both publisher and translator', async () => {
  const { ledger, publisher } = await setup();
  const from = { publisher: publisher.publicKey, notice: 'room', language: 'es', source: 'x' };
  await assert.rejects(publishTranslation(publisher, from, 'y', ledger.fetcher), /different account/);
  await assert.rejects(readSnapshot(publisher.publicKey, publisher.publicKey, ledger.fetcher), /different/);
});

test('a read fails closed on an old ledger or unreachable server', async () => {
  const { ledger, publisher, translator } = await setup();
  const later = () => Date.now() + 10 * 60_000;
  await assert.rejects(readSnapshot(publisher.publicKey, translator.publicKey, ledger.fetcher, later), /ledger close/);
  const down = (async () => new Response('{}', { status: 503 })) as typeof fetch;
  await assert.rejects(readSnapshot(publisher.publicKey, translator.publicKey, down), /unavailable/);
});

test('Friendbot failure is reported', async () => {
  const down = (async () => new Response('', { status: 500 })) as typeof fetch;
  await assert.rejects(fundWithFriendbot(Keypair.random().publicKey(), down), /HTTP 500/);
});
