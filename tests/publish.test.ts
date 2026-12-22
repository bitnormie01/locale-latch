import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair } from '@stellar/stellar-sdk';
import { loadDeployment, loadSigner, saveDeployment, saveSecret } from '../src/deployment.ts';
import { publishNotices, setRoomNotice } from '../src/publish.ts';
import type { LedgerWriter } from '../src/testnet.ts';

/** In-memory accounts that record every submission. */
function fakeLedger() {
  const accounts = new Map<string, Record<string, string>>();
  const sent: { signer: string; names: string[] }[] = [];
  const writer: LedgerWriter = {
    async data(key) {
      return accounts.get(key) ?? {};
    },
    async submit(signer, entries, beforeSend) {
      const hash = String(sent.length + 1).repeat(64);
      await beforeSend?.(hash);
      const data = accounts.get(signer.publicKey()) ?? {};
      for (const [name, value] of entries) data[name] = value.toString('base64');
      accounts.set(signer.publicKey(), data);
      sent.push({ signer: signer.publicKey(), names: entries.map(([name]) => name) });
      return { hash, ledger: sent.length };
    },
  };
  return { writer, sent };
}

test('publisher and translator sign only their own entries', async () => {
  const { writer, sent } = fakeLedger();
  const publisher = Keypair.random();
  const translator = Keypair.random();
  await publishNotices(writer, publisher, translator);
  assert.deepEqual(sent, [
    { signer: publisher.publicKey(), names: ['ll:v1:source:room-change', 'll:v1:source:garden-chat'] },
    { signer: translator.publicKey(), names: ['ll:v1:edition:room-change:es:e1', 'll:v1:edition:garden-chat:es:e1'] },
  ]);
});

test('a room change is sent once, records its hash first, and can be restored', async () => {
  const root = await mkdtemp(join(tmpdir(), 'locale-latch-'));
  try {
    const { writer, sent } = fakeLedger();
    const publisher = Keypair.random();
    const translator = Keypair.random();
    const deployment = await publishNotices(writer, publisher, translator);
    await saveDeployment(deployment, root);

    const lost: LedgerWriter = {
      data: writer.data,
      submit: async (signer, entries, beforeSend) => {
        await writer.submit(signer, entries, beforeSend);
        throw new Error('lost response');
      },
    };
    await assert.rejects(setRoomNotice(lost, deployment, publisher, 'r2', root), /lost response/);
    const saved = await loadDeployment({ root });
    assert.equal(saved.sample, false);
    assert.equal(saved.deployment.transactions.roomChange, '3'.repeat(64));

    assert.equal(await setRoomNotice(writer, saved.deployment, publisher, 'r2', root), null);
    assert.equal(sent.length, 3);
    assert.equal((await setRoomNotice(writer, saved.deployment, publisher, 'r1', root))?.ledger, 4);
    await assert.rejects(setRoomNotice(writer, saved.deployment, translator, 'r2', root), /Not the publisher/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a stored key must match the pinned account', async () => {
  const root = await mkdtemp(join(tmpdir(), 'locale-latch-'));
  try {
    const publisher = Keypair.random();
    await assert.rejects(loadSigner('publisher', publisher.publicKey(), root), /npm run setup/);
    await saveSecret('publisher', publisher, root);
    assert.equal((await loadSigner('publisher', publisher.publicKey(), root)).publicKey(), publisher.publicKey());
    await assert.rejects(loadSigner('publisher', Keypair.random().publicKey(), root), /does not match/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
