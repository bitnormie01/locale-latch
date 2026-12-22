/** An in-memory stand-in for Horizon and Friendbot. It applies really signed transactions. */
import { Keypair, TransactionBuilder, Networks } from '@stellar/stellar-sdk';

export function fakeLedger() {
  const accounts = new Map<string, { sequence: bigint; data: Record<string, string> }>();
  const operations: any[] = [];
  let ledger = 100;

  function handle(url: string, body?: string): { status: number; json: any } {
    const { pathname, searchParams, host } = new URL(url);
    if (host === 'friendbot.stellar.org') {
      accounts.set(searchParams.get('addr')!, { sequence: 1n, data: {} });
      return { status: 200, json: {} };
    }
    const [, kind, id, sub] = pathname.split('/');
    if (kind === 'ledgers') return { status: 200, json: { sequence: Number(id), closed_at: new Date().toISOString() } };
    if (kind === 'transactions' && body !== undefined) {
      const tx = TransactionBuilder.fromXDR(new URLSearchParams(body).get('tx')!, Networks.TESTNET) as any;
      const account = accounts.get(tx.source)!;
      const signature = tx.signatures[0].signature;
      const signed = Keypair.fromPublicKey(tx.source).verify(tx.hash(), typeof signature === 'function' ? tx.signatures[0].signature() : signature);
      if (!signed) return { status: 400, json: {} };
      const hash = Buffer.from(tx.hash()).toString('hex');
      account.sequence++;
      ledger++;
      for (const op of tx.operations) {
        if (op.value === undefined || op.value === null) delete account.data[op.name];
        else account.data[op.name] = Buffer.from(op.value).toString('base64');
        operations.unshift({ type: 'manage_data', name: op.name, source_account: tx.source, transaction_hash: hash, created_at: new Date().toISOString() });
      }
      return { status: 200, json: { successful: true, hash } };
    }
    const account = accounts.get(id!);
    if (kind !== 'accounts' || !account) return { status: 404, json: {} };
    if (sub === 'operations') {
      return { status: 200, json: { _embedded: { records: operations.filter((op) => op.source_account === id) } } };
    }
    return { status: 200, json: { account_id: id, sequence: String(account.sequence), data: { ...account.data } } };
  }

  const fetcher = (async (input: string, init?: RequestInit) => {
    const { status, json } = handle(String(input), init?.body as string | undefined);
    return new Response(JSON.stringify(json), { status, headers: { 'Latest-Ledger': String(ledger) } });
  }) as typeof fetch;

  return { fetcher, handle, accounts, latest: () => ledger };
}
