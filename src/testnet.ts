import { BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { HORIZON } from './horizon.ts';

export const FRIENDBOT = 'https://friendbot.stellar.org';

export type Entry = readonly [name: string, value: Buffer];
export type Submitted = { hash: string; ledger: number };

/** The only ledger access the writers need; tests substitute a double. */
export type LedgerWriter = {
  data(publicKey: string): Promise<Record<string, string>>;
  submit(signer: Keypair, entries: Entry[], beforeSend?: (hash: string) => Promise<void>): Promise<Submitted>;
};

/** Writes are Testnet only: the Horizon URL and network passphrase are fixed here. */
export function testnetWriter(): LedgerWriter {
  const server = new Horizon.Server(HORIZON);
  return {
    async data(publicKey) {
      return (await server.loadAccount(publicKey)).data_attr as Record<string, string>;
    },
    async submit(signer, entries, beforeSend) {
      const account = await server.loadAccount(signer.publicKey());
      const builder = new TransactionBuilder(account, {
        fee: String(Number(BASE_FEE) * 10),
        networkPassphrase: Networks.TESTNET,
      }).setTimeout(60);
      for (const [name, value] of entries) builder.addOperation(Operation.manageData({ name, value }));
      const transaction = builder.build();
      transaction.sign(signer);
      const hash = Buffer.from(transaction.hash()).toString('hex');
      // The hash is known before sending, so a lost response can still be looked up.
      await beforeSend?.(hash);
      const result = await server.submitTransaction(transaction);
      return { hash, ledger: result.ledger };
    },
  };
}

/** Create and fund a throwaway account with free Testnet XLM. */
export async function fundWithFriendbot(publicKey: string, fetcher: typeof fetch = fetch): Promise<void> {
  let failure = 'no response';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetcher(FRIENDBOT + '/?addr=' + encodeURIComponent(publicKey), {
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return;
      failure = 'HTTP ' + response.status;
    } catch (error) {
      failure = (error as Error).message;
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
  throw new Error('Friendbot did not fund the account (' + failure + '). Try again in a minute.');
}
