import { Keypair } from '@stellar/stellar-sdk';
import { catalog, digest, editionKey, editionValue, noticeIds, sourceKey } from './catalog.ts';
import { saveDeployment } from './deployment.ts';
import type { LedgerWriter, Submitted } from './testnet.ts';
import type { Deployment } from './types.ts';

/** Publisher and translator each write their own entries, with their own key. */
export async function publishNotices(writer: LedgerWriter, publisher: Keypair, translator: Keypair): Promise<Deployment> {
  const source = await writer.submit(
    publisher,
    noticeIds.map((id) => [sourceKey(id), digest(catalog[id].r1)] as const),
  );
  const edition = await writer.submit(
    translator,
    noticeIds.map((id) => [editionKey(id, 'es', 'e1'), editionValue(id)] as const),
  );
  return {
    publisher: publisher.publicKey(),
    translator: translator.publicKey(),
    transactions: { publisher: source.hash, translator: edition.hash, roomChange: null },
  };
}

/**
 * Publish the revised (r2) or original (r1) room notice. Returns null, sending
 * nothing, when the account already holds that wording. An r2 hash is saved
 * before sending so the reader can verify it even if the response is lost.
 */
export async function setRoomNotice(
  writer: LedgerWriter,
  deployment: Deployment,
  publisher: Keypair,
  version: 'r1' | 'r2',
  root?: string,
): Promise<Submitted | null> {
  if (publisher.publicKey() !== deployment.publisher) throw new Error('Not the publisher of this deployment');
  const notice = catalog['room-change'];
  const value = digest(version === 'r2' ? notice.r2! : notice.r1);
  const current = await writer.data(deployment.publisher);
  if (current[sourceKey('room-change')] === value.toString('base64')) return null;
  return writer.submit(publisher, [[sourceKey('room-change'), value]], async (hash) => {
    if (version === 'r2') {
      deployment.transactions.roomChange = hash;
      await saveDeployment(deployment, root);
    }
  });
}
