/**
 * Check every Testnet reference of a deployment against Horizon: the accounts
 * exist and hold the expected entries, and each transaction did what it claims.
 * `npm run verify` checks the published sample; `npm run verify -- --local` yours.
 */
import { catalog, digest, editionKey, editionValue, noticeIds, sourceKey } from '../src/catalog.ts';
import { loadDeployment } from '../src/deployment.ts';
import { HORIZON, readTransaction } from '../src/horizon.ts';

type Expected = { name: string; value: string };
type Operation = { type?: string; name?: string; value?: string; source_account?: string };

let failures = 0;
function check(ok: boolean, label: string): void {
  console.log((ok ? 'PASS  ' : 'FAIL  ') + label);
  if (!ok) failures++;
}

async function accountData(key: string): Promise<Record<string, string>> {
  const response = await fetch(HORIZON + '/accounts/' + key, { signal: AbortSignal.timeout(10_000) });
  return response.ok ? (((await response.json()) as { data?: Record<string, string> }).data ?? {}) : {};
}

async function checkTransaction(label: string, hash: string, source: string, expected: Expected[]): Promise<void> {
  const found = await readTransaction(hash);
  const tx = found?.tx as { successful?: boolean; source_account?: string; ledger?: number } | undefined;
  const operations = (found?.operations ?? []) as Operation[];
  const matches =
    tx?.successful === true &&
    tx.source_account === source &&
    operations.length === expected.length &&
    expected.every(({ name, value }, i) => {
      const op = operations[i]!;
      return op.type === 'manage_data' && op.name === name && op.value === value && op.source_account === source;
    });
  check(matches, label + ' transaction ' + hash + (tx?.ledger ? ' (ledger ' + tx.ledger + ')' : ''));
}

async function verify(args: string[]): Promise<void> {
  const local = args.includes('--local');
  const { deployment, sample } = await loadDeployment({ sample: !local });
  if (local && sample) throw new Error('No local deployment. Run `npm run setup` first.');
  console.log('Checking ' + (sample ? 'the published sample' : 'your deployment') + ' on ' + HORIZON + '\n');

  const b64 = (bytes: Buffer) => bytes.toString('base64');
  const original = noticeIds.map((id) => ({ name: sourceKey(id), value: b64(digest(catalog[id].r1)) }));
  const editions = noticeIds.map((id) => ({ name: editionKey(id, 'es', 'e1'), value: b64(editionValue(id)) }));
  const revised = { name: sourceKey('room-change'), value: b64(digest(catalog['room-change'].r2!)) };
  const { publisher, translator, transactions } = deployment;

  const source = await accountData(publisher);
  const edition = await accountData(translator);
  const room = source[revised.name];
  check(
    room === revised.value || room === original[0]!.value,
    'publisher ' + publisher + ' holds a known room notice (' + (room === revised.value ? 'Room 4' : 'Room 2') + ')',
  );
  check(source[original[1]!.name] === original[1]!.value, 'publisher holds the garden chat notice');
  check(
    editions.every(({ name, value }) => edition[name] === value),
    'translator ' + translator + ' holds both Spanish editions',
  );

  await checkTransaction('publisher', transactions.publisher, publisher, original);
  await checkTransaction('translator', transactions.translator, translator, editions);
  if (transactions.roomChange) await checkTransaction('room change', transactions.roomChange, publisher, [revised]);

  console.log(failures ? '\n' + failures + ' check(s) failed' : '\nAll checks passed');
  if (failures) process.exitCode = 1;
}

verify(process.argv.slice(2)).catch((error: Error) => {
  console.error('Verification could not run: ' + error.message);
  process.exitCode = 1;
});
