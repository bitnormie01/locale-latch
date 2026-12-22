import { createHash } from 'node:crypto';

export const noticeIds = ['room-change', 'garden-chat'] as const;
export type NoticeId = (typeof noticeIds)[number];

/** r1 is the original wording, r2 a later revision. es is the Spanish edition made from r1. */
export type Notice = { title: string; r1: string; r2: string | null; es: string };
export type Selection = { notice: NoticeId; locale: 'es'; edition: 'e1' };

/** Two fictional library notices. The text lives here; only SHA-256 digests go on Stellar. */
export const catalog: Record<NoticeId, Notice> = {
  'room-change': {
    title: 'Making Workshop',
    r1: 'Making workshop is in Room 2.',
    r2: 'Making workshop is in Room 4.',
    es: 'El taller de creación es en la sala 2.',
  },
  'garden-chat': {
    title: 'Garden Chat',
    r1: 'Garden chat meets in the courtyard.',
    r2: null,
    es: 'La charla de jardinería es en el patio.',
  },
};

export function digest(text: string): Buffer {
  return createHash('sha256').update(Buffer.from(text, 'utf8')).digest();
}

/** Account data entry names (Stellar allows up to 64 bytes). */
export function sourceKey(notice: NoticeId): string {
  return 'll:v1:source:' + notice;
}
export function editionKey(notice: NoticeId, locale: string, edition: string): string {
  return 'll:v1:edition:' + notice + ':' + locale + ':' + edition;
}

/** Translator entry: digest of the source it was made from, then digest of the translation. */
export function editionValue(notice: NoticeId): Buffer {
  return Buffer.concat([digest(catalog[notice].r1), digest(catalog[notice].es)]);
}

/** Strict base64 decode: exact byte length and canonical encoding, else null. */
export function base64(input: unknown, size: number): Buffer | null {
  if (typeof input !== 'string') return null;
  const bytes = Buffer.from(input, 'base64');
  return bytes.length === size && bytes.toString('base64') === input ? bytes : null;
}

/** Accept only the exact query a sample QR code carries. */
export function parseSelection(params: URLSearchParams): Selection | null {
  const keys = [...params.keys()];
  if (keys.length !== 3 || new Set(keys).size !== 3) return null;
  if (params.get('locale') !== 'es' || params.get('edition') !== 'e1') return null;
  const notice = noticeIds.find((id) => id === params.get('notice'));
  return notice ? { notice, locale: 'es', edition: 'e1' } : null;
}
