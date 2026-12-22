/** Writes. Testnet only: the Horizon URL and network passphrase are fixed. */
import { Account, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { Buffer } from 'buffer';
import { HORIZON, readAccount, type Fetcher } from './horizon.ts';
import { readSource, sourceEntries, translationEntries, type Data, type Entry } from './records.ts';

export const FRIENDBOT = 'https://friendbot.stellar.org';
export const PASSPHRASE = Networks.TESTNET;

/** A wallet, or a key held locally. It only ever sees a transaction to sign. */
export type Signer = { publicKey: string; sign(xdr: string): Promise<string> };

export function keySigner(keypair: Keypair): Signer {
  return {
    publicKey: keypair.publicKey(),
    async sign(xdr) {
      const transaction = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
      transaction.sign(keypair);
      return transaction.toXDR();
    },
  };
}

/** Send one transaction of Manage Data operations and return its hash. */
export async function writeEntries(signer: Signer, entries: Entry[], fetcher: Fetcher = fetch): Promise<string> {
  const account = await readAccount(signer.publicKey, fetcher);
  const builder = new TransactionBuilder(new Account(signer.publicKey, account.sequence), {
    fee: String(Number(BASE_FEE) * 10),
    networkPassphrase: PASSPHRASE,
  }).setTimeout(180);
  for (const [name, value] of entries) {
    builder.addOperation(Operation.manageData({ name, value: value === null ? null : Buffer.from(value) }));
  }
  const signed = await signer.sign(builder.build().toXDR());
  const response = await fetcher(HORIZON + '/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ tx: signed }).toString(),
    signal: AbortSignal.timeout(60_000),
  });
  const body: any = await response.json().catch(() => null);
  if (!response.ok || body?.successful !== true) {
    const codes = body?.extras?.result_codes;
    throw new Error('Testnet rejected the transaction' + (codes ? ': ' + JSON.stringify(codes) : ''));
  }
  return body.hash;
}

export async function publishNotice(signer: Signer, notice: string, text: string, fetcher: Fetcher = fetch) {
  const { data } = await readAccount(signer.publicKey, fetcher);
  return writeEntries(signer, sourceEntries(notice, text, data), fetcher);
}

export async function publishTranslation(
  signer: Signer,
  from: { publisher: string; notice: string; language: string; source: string },
  translation: string,
  fetcher: Fetcher = fetch,
) {
  if (signer.publicKey === from.publisher) throw new Error('The translator must be a different account from the publisher');
  const { data } = await readAccount(signer.publicKey, fetcher);
  const entries = await translationEntries(from.notice, from.language, from.source, translation, from.publisher, data);
  return writeEntries(signer, entries, fetcher);
}

export async function sourceOf(publisher: string, notice: string, fetcher: Fetcher = fetch): Promise<string | null> {
  const data: Data = (await readAccount(publisher, fetcher)).data;
  return readSource(notice, data);
}

/** Create and fund a throwaway account with free Testnet XLM. */
export async function fundWithFriendbot(publicKey: string, fetcher: Fetcher = fetch): Promise<void> {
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
