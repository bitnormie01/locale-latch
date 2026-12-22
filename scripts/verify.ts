/** Check sample.json against Testnet: current records give the stated answers and the transactions succeeded. */
import { readFile } from 'node:fs/promises';
import { getJson, readSnapshot } from '../src/horizon.ts';
import { compare } from '../src/records.ts';

const sample = JSON.parse(await readFile(new URL('../sample.json', import.meta.url), 'utf8'));
let failed = 0;
const report = (ok: boolean, text: string) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const snapshot = await readSnapshot(sample.publisher, sample.translator);
for (const flyer of sample.flyers) {
  const query = { publisher: sample.publisher, notice: flyer.notice, language: flyer.language, flyer: flyer.flyer };
  const { state } = await compare(query, snapshot.publisher, snapshot.translator);
  report(state === flyer.expected, `${flyer.label} flyer reads "${state}" at ledger ${snapshot.ledger}`);
}
for (const [name, hash] of Object.entries(sample.transactions)) {
  const { body } = await getJson('/transactions/' + hash);
  const signer = name.endsWith('Translation') ? sample.translator : sample.publisher;
  report(body.successful === true && body.source_account === signer, `${name} ${hash} in ledger ${body.ledger}`);
}
process.exitCode = failed ? 1 : 0;
