import { base64, catalog, digest, editionKey, noticeIds, sourceKey } from './catalog.ts';
import type { NoticeId, Selection } from './catalog.ts';
import type { Pins, Snapshot } from './types.ts';

export type Mode = 'live' | 'fixture';
export type State = 'current' | 'source-changed' | 'mismatched' | 'unavailable';
export type Card = {
  notice: NoticeId;
  title: string;
  state: State;
  translation: string | null;
  currentSource: string | null;
  editionSource: string | null;
  sourceRecord: string | null;
  editionRecord: string | null;
  selected: boolean;
};
export type Report = { mode: Mode; ledger: number | null; ttlMs: number; accounts: string[]; cards: Card[] };

function blank(notice: NoticeId, state: State, selected = false): Card {
  return {
    notice,
    title: catalog[notice].title,
    state,
    translation: null,
    currentSource: null,
    editionSource: null,
    sourceRecord: null,
    editionRecord: null,
    selected,
  };
}

export function emptyReport(mode: Mode, state: 'unavailable' | 'mismatched'): Report {
  return { mode, ledger: null, ttlMs: 0, accounts: [], cards: noticeIds.map((id) => blank(id, state)) };
}

/**
 * Compare the publisher's current source digest with the source digest the
 * translator recorded for the edition. Unknown or malformed bytes never
 * produce a "current" result.
 */
export function toReport(snapshot: Snapshot, pins: Pins, mode: Mode, selection: Selection, now: number): Report {
  if (!Number.isFinite(now) || snapshot.expiresMs <= now || snapshot.closeMs > now + 5000) {
    return emptyReport(mode, 'unavailable');
  }
  const cards = noticeIds.map((id): Card => {
    const selected = selection.notice === id;
    const notice = catalog[id];
    const sourceRecord = snapshot.source[sourceKey(id)];
    const editionRecord = snapshot.edition[editionKey(id, 'es', 'e1')];
    if (sourceRecord === undefined || editionRecord === undefined) return blank(id, 'unavailable', selected);

    const source = base64(sourceRecord, 32);
    const edition = base64(editionRecord, 64);
    if (!source || !edition || !edition.subarray(32).equals(digest(notice.es))) {
      return blank(id, 'mismatched', selected);
    }
    const versions = notice.r2 ? [notice.r1, notice.r2] : [notice.r1];
    const currentSource = versions.find((text) => digest(text).equals(source));
    const editionSource = versions.find((text) => digest(text).equals(edition.subarray(0, 32)));
    if (currentSource === undefined || editionSource === undefined) return blank(id, 'mismatched', selected);

    return {
      ...blank(id, source.equals(edition.subarray(0, 32)) ? 'current' : 'source-changed', selected),
      translation: notice.es,
      currentSource,
      editionSource,
      sourceRecord,
      editionRecord,
    };
  });
  return {
    mode,
    ledger: mode === 'live' ? snapshot.ledger : null,
    ttlMs: snapshot.expiresMs - now,
    accounts: mode === 'live' ? [pins.publisher, pins.translator] : [],
    cards,
  };
}
