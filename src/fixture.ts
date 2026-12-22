import { catalog, digest, editionKey, editionValue, noticeIds, sourceKey } from './catalog.ts';
import type { Selection } from './catalog.ts';
import { toReport } from './report.ts';
import type { Report } from './report.ts';
import type { Snapshot } from './types.ts';

/** Offline stand-in for Testnet account data. Never presented as live evidence. */
export function fixture(): Snapshot {
  const now = Date.now();
  return {
    ledger: 1,
    closeMs: now,
    expiresMs: now + 30_000,
    source: Object.fromEntries(noticeIds.map((id) => [sourceKey(id), digest(catalog[id].r1).toString('base64')])),
    edition: Object.fromEntries(
      noticeIds.map((id) => [editionKey(id, 'es', 'e1'), editionValue(id).toString('base64')]),
    ),
  };
}

export async function fixtureReader(selection: Selection, roomChanged = false): Promise<Report> {
  const snapshot = fixture();
  if (roomChanged) snapshot.source[sourceKey('room-change')] = digest(catalog['room-change'].r2!).toString('base64');
  return toReport(snapshot, { publisher: '', translator: '' }, 'fixture', selection, Date.now());
}
