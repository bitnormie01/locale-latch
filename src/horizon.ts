/** Reads from the public Testnet Horizon server. Works in browsers and in Node. */
import { StrKey } from '@stellar/stellar-sdk';
import type { Data } from './records.ts';

export const HORIZON = 'https://horizon-testnet.stellar.org';

/** An observation is trusted for this long after its ledger closed. */
export const FRESH_MS = 30_000;

export type Fetcher = typeof fetch;

export async function getJson(path: string, fetcher: Fetcher = fetch, timeout = 10_000) {
  const response = await fetcher(HORIZON + path, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(response.status === 404 ? 'Not found on Testnet' : 'Testnet read unavailable');
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Malformed response');
  return { response, body: body as Record<string, any> };
}

export async function readAccount(key: string, fetcher: Fetcher = fetch) {
  if (!StrKey.isValidEd25519PublicKey(key)) throw new Error('Invalid account');
  const { response, body } = await getJson('/accounts/' + key, fetcher);
  const data: unknown = body.data;
  if (body.account_id !== key) throw new Error('Unexpected account');
  if (!data || typeof data !== 'object' || Object.values(data).some((value) => typeof value !== 'string')) {
    throw new Error('Invalid account data');
  }
  return {
    ledger: Number(response.headers.get('Latest-Ledger')),
    sequence: String(body.sequence),
    data: data as Data,
  };
}

export type Snapshot = { ledger: number; expiresMs: number; publisher: Data; translator: Data };

/**
 * Read both accounts and require Horizon to have answered both at the same,
 * recently closed ledger, so two values are never compared across two points in
 * time. Fails closed on anything unexpected.
 */
export async function readSnapshot(
  publisher: string,
  translator: string,
  fetcher: Fetcher = fetch,
  now: () => number = Date.now,
): Promise<Snapshot> {
  if (publisher === translator) throw new Error('Publisher and translator must be different accounts');
  for (let attempt = 0; attempt < 4; attempt++) {
    const [first, second] = await Promise.all([readAccount(publisher, fetcher), readAccount(translator, fetcher)]);
    if (first.ledger !== second.ledger || !Number.isSafeInteger(first.ledger) || first.ledger < 1) continue;
    const { body } = await getJson('/ledgers/' + first.ledger, fetcher);
    const closeMs = typeof body.closed_at === 'string' ? Date.parse(body.closed_at) : NaN;
    // A minute of clock difference is allowed: visitors' phones are not exact.
    const age = now() - closeMs;
    if (body.sequence !== first.ledger || !(age > -60_000 && age < FRESH_MS + 30_000)) {
      throw new Error('Unacceptable ledger close');
    }
    return { ledger: first.ledger, expiresMs: now() + FRESH_MS, publisher: first.data, translator: second.data };
  }
  throw new Error('Accounts not observed in a shared ledger');
}

export type Change = { hash: string; at: string };

/** The latest transaction that wrote an entry under `prefix`, or null if Horizon no longer lists one. */
export async function lastChange(account: string, prefix: string, fetcher: Fetcher = fetch): Promise<Change | null> {
  const { body } = await getJson('/accounts/' + account + '/operations?order=desc&limit=200', fetcher);
  const records: any[] = body._embedded?.records ?? [];
  const found = records.find(
    (op) => op.type === 'manage_data' && op.source_account === account && String(op.name).startsWith(prefix),
  );
  return found && /^[a-f0-9]{64}$/.test(found.transaction_hash)
    ? { hash: found.transaction_hash, at: String(found.created_at) }
    : null;
}
