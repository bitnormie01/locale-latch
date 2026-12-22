/** Sign with the Freighter browser wallet, on Testnet only. */
import { PASSPHRASE, type Signer } from './ledger.ts';

type Failure = { error?: { message?: string } | string };
export type FreighterApi = {
  isConnected(): Promise<{ isConnected: boolean } & Failure>;
  requestAccess(): Promise<{ address: string } & Failure>;
  getNetworkDetails(): Promise<{ networkPassphrase: string } & Failure>;
  signTransaction(xdr: string, options: { networkPassphrase: string; address: string }): Promise<{ signedTxXdr: string } & Failure>;
};

function ok<T extends Failure>(result: T): T {
  const error = result.error;
  if (error) throw new Error('Freighter: ' + (typeof error === 'string' ? error : (error.message ?? 'request failed')));
  return result;
}

export async function freighterSigner(api: FreighterApi): Promise<Signer> {
  if (!ok(await api.isConnected()).isConnected) {
    throw new Error('Freighter is not installed in this browser. Use a practice key instead.');
  }
  const { address } = ok(await api.requestAccess());
  if (!address) throw new Error('Freighter did not share an account');
  if (ok(await api.getNetworkDetails()).networkPassphrase !== PASSPHRASE) {
    throw new Error('Switch Freighter to Test Net, then try again');
  }
  return {
    publicKey: address,
    async sign(xdr) {
      const result = ok(await api.signTransaction(xdr, { networkPassphrase: PASSPHRASE, address }));
      return result.signedTxXdr;
    },
  };
}
