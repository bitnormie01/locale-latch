import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { compare, MAX_BYTES, readSource, sourceEntries, textBytes, toBase64, translationEntries, fingerprint, sha256, type Data, type Entry } from '../src/records.ts';

const publisher = Keypair.random().publicKey();
const query = { publisher, notice: 'room', language: 'es' };
const apply = (entries: Entry[], data: Data = {}) => {
  for (const [name, value] of entries) {
    if (value === null) delete data[name];
    else data[name] = toBase64(value);
  }
  return data;
};
const source = 'Meet in Room 2.';
const make = async (text = source, translation = 'Sala 2.') => ({
  p: apply(sourceEntries('room', text, {})),
  t: apply(await translationEntries('room', 'es', source, translation, publisher, {})),
});

test('long non-ASCII text survives chunking, and a shorter rewrite removes old chunks', () => {
  const long = 'Réunion à côté — 会议室。'.repeat(8);
  const data = apply(sourceEntries('room', long, {}));
  assert.ok(Object.keys(data).length > 3);
  assert.equal(readSource('room', data), long);
  apply(sourceEntries('room', 'short', data), data);
  assert.deepEqual(Object.keys(data), ['ll2:s:room:00']);
});

test('empty, oversized and badly named input is refused', () => {
  assert.throws(() => textBytes('   '));
  assert.throws(() => textBytes('x'.repeat(MAX_BYTES + 1)));
  assert.throws(() => sourceEntries('Room 2', 'x', {}));
});

test('current until the publisher changes the words', async () => {
  const { p, t } = await make();
  assert.equal((await compare(query, p, t)).state, 'current');
  apply(sourceEntries('room', 'Meet in Room 4.', p), p);
  const after = await compare(query, p, t);
  assert.equal(after.state, 'source-changed');
  assert.equal(after.source, 'Meet in Room 4.');
});

test('a flyer printed from a replaced translation is superseded, never current', async () => {
  const printed = await fingerprint(await sha256(textBytes(source)), textBytes('Sala 2.'));
  const same = await make();
  assert.equal((await compare({ ...query, flyer: printed }, same.p, same.t)).state, 'current');
  const revised = await make(source, 'En la sala 2.');
  assert.equal((await compare({ ...query, flyer: printed }, revised.p, revised.t)).state, 'superseded');
});

test('missing, foreign or damaged records are never current', async () => {
  const { p, t } = await make();
  assert.equal((await compare(query, {}, t)).state, 'missing');
  assert.equal((await compare(query, p, {})).state, 'missing');
  // A translation recorded for some other publisher does not count for this one.
  assert.equal((await compare({ ...query, publisher: Keypair.random().publicKey() }, p, t)).state, 'mismatched');
  assert.equal((await compare(query, p, { ...t, 'll2:t:room:es:h': 'AAAA' })).state, 'mismatched');
  assert.equal((await compare(query, { ...p, 'll2:s:room:02': p['ll2:s:room:00']! }, t)).state, 'mismatched');
  assert.equal((await compare(query, { 'll2:s:room:00': toBase64(new Uint8Array([0xff])) }, t)).state, 'mismatched');
});
