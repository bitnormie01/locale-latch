import { StrKey } from '@stellar/stellar-sdk';
import type { Pins, Snapshot } from './types.ts';

export const HORIZON = 'https://horizon-testnet.stellar.org';

/** An observation is trusted for this long after its ledger closed. */
export const FRESH_MS = 30_000;

function ledgerNumber(header: string | null): number {
  if (!header || !/^[1-9][0-9]*$/.test(header)) throw new Error('Malformed Latest-Ledger');
  const value = Number(header);
  if (!Number.isSafeInteger(value)) throw new Error('Unsafe ledger number');
  return value;
}

function dataEntries(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid account data');
  }
  if (Object.values(value).some((entry) => typeof entry !== 'string')) {
    throw new Error('Invalid account data value');
  }
  return value as Record<string, string>;
}

/**
 * Read both pinned accounts and require Horizon to have answered both at the
 * same ledger, so a publisher value and a translator value are never compared
 * across two different points in time. Fails closed on anything unexpected.
 */
export async function readSnapshot(
  pins: Pins,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<Snapshot> {
  const valid = [pins.publisher, pins.translator].every((key) => StrKey.isValidEd25519PublicKey(key));
  if (!valid || pins.publisher === pins.translator) throw new Error('Invalid pinned accounts');

  const deadline = now() + 10_000;
  async function get(path: string) {
    const remaining = deadline - now();
    if (remaining <= 0) throw new Error('Read deadline passed');
    const response = await fetcher(HORIZON + path, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(remaining),
    });
    if (!response.ok) throw new Error('Testnet read unavailable');
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Malformed response');
    return { response, body: body as Record<string, unknown> };
  }
  async function account(key: string) {
    const { response, body } = await get('/accounts/' + key);
    if (body.account_id !== key) throw new Error('Unexpected account');
    return { ledger: ledgerNumber(response.headers.get('Latest-Ledger')), data: dataEntries(body.data) };
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const [publisher, translator] = await Promise.all([account(pins.publisher), account(pins.translator)]);
    if (publisher.ledger !== translator.ledger) continue;
    const { body } = await get('/ledgers/' + publisher.ledger);
    const closeMs = typeof body.closed_at === 'string' ? Date.parse(body.closed_at) : NaN;
    const observed = now();
    const recent = closeMs <= observed + 5000 && closeMs + FRESH_MS > observed;
    if (body.sequence !== publisher.ledger || !recent || observed > deadline) {
      throw new Error('Unacceptable ledger close');
    }
    return {
      ledger: publisher.ledger,
      closeMs,
      expiresMs: closeMs + FRESH_MS,
      source: publisher.data,
      edition: translator.data,
    };
  }
  throw new Error('Accounts not observed in a shared ledger');
}

/** Fetch a transaction and its operations, or null if Horizon cannot show it. */
export async function readTransaction(
  hash: string,
  fetcher: typeof fetch = fetch,
): Promise<{ tx: unknown; operations: unknown } | null> {
  if (!/^[a-f0-9]{64}$/.test(hash)) return null;
  const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000) } as const;
  const tx = await fetcher(HORIZON + '/transactions/' + hash, options);
  if (!tx.ok) return null;
  const operations = await fetcher(HORIZON + '/transactions/' + hash + '/operations?limit=3', options);
  if (!operations.ok) return null;
  const records = (await operations.json())?._embedded?.records;
  return { tx: await tx.json(), operations: Array.isArray(records) ? records : null };
}
