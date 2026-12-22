import { base64, catalog, digest, editionValue, sourceKey } from './catalog.ts';
import { readTransaction } from './horizon.ts';
import type { Report } from './report.ts';
import type { Deployment } from './types.ts';

export type Receipt = { hash: string | null; ledger: number | null; paired: boolean; status: string };
export type PairBytes = { targetSource: string; targetEdition: string; controlSource: string; controlEdition: string };

/** What the two cards must show once the room-change publication has landed. */
export const changedPair: PairBytes = {
  targetSource: digest(catalog['room-change'].r2!).toString('base64'),
  targetEdition: editionValue('room-change').toString('base64'),
  controlSource: digest(catalog['garden-chat'].r1).toString('base64'),
  controlEdition: editionValue('garden-chat').toString('base64'),
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * Return the ledger of `hash` only if it is a successful, single Manage Data
 * operation by `publisher` that set exactly `key` to `value`.
 */
export function confirmedLedger(
  hash: string,
  publisher: string,
  key: string,
  value: string,
  tx: unknown,
  operations: unknown,
): number | null {
  const t = record(tx);
  if (!t || !/^[a-f0-9]{64}$/.test(hash) || t.hash !== hash) return null;
  if (t.source_account !== publisher || t.successful !== true || t.operation_count !== 1) return null;
  if (typeof t.ledger !== 'number' || !Number.isSafeInteger(t.ledger) || t.ledger < 1) return null;
  if (!Array.isArray(operations) || operations.length !== 1) return null;

  const op = record(operations[0]);
  const expected = base64(value, 32);
  const actual = base64(op?.value, 32);
  if (!op || op.type !== 'manage_data' || op.name !== key) return null;
  if (op.transaction_hash !== hash || op.transaction_successful !== true || op.source_account !== publisher) return null;
  if (!expected || !actual || !expected.equals(actual)) return null;
  return t.ledger;
}

/**
 * True when a still-fresh report, observed at or after `ledger`, shows the
 * changed notice as stale and the untouched control notice as current.
 */
export function confirmedPair(report: Report, expected: PairBytes, ledger: number, elapsedMs: number): boolean {
  if (report.mode !== 'live' || report.ledger === null || report.ledger < ledger) return false;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || report.ttlMs <= elapsedMs || report.cards.length !== 2) {
    return false;
  }
  const target = report.cards.find((card) => card.notice === 'room-change');
  const control = report.cards.find((card) => card.notice === 'garden-chat');
  return (
    target?.state === 'source-changed' &&
    target.sourceRecord === expected.targetSource &&
    target.editionRecord === expected.targetEdition &&
    control?.state === 'current' &&
    control.sourceRecord === expected.controlSource &&
    control.editionRecord === expected.controlEdition
  );
}

/** Check the recorded room-change transaction against Horizon and the current observation. */
export async function readReceipt(
  deployment: Deployment,
  report: Report,
  fetcher: typeof fetch = fetch,
): Promise<Receipt> {
  const hash = deployment.transactions.roomChange;
  if (!hash) return { hash: null, ledger: null, paired: false, status: 'No room change published yet' };
  const started = performance.now();
  let found = null;
  try {
    found = await readTransaction(hash, fetcher);
  } catch {
    // Horizon unreachable: report the hash as unverified rather than failing the whole check.
  }
  const ledger = found
    ? confirmedLedger(hash, deployment.publisher, sourceKey('room-change'), changedPair.targetSource, found.tx, found.operations)
    : null;
  return {
    hash,
    ledger,
    paired: ledger !== null && confirmedPair(report, changedPair, ledger, performance.now() - started),
    status: ledger === null ? 'Pending or unverified Testnet transaction' : 'Historical confirmed Testnet transaction',
  };
}
