/**
 * How a notice and its translation are laid out in Stellar account data, and
 * how a reader compares them. Each account can only write its own entries.
 *
 *   publisher   ll2:s:<notice>:<nn>          the notice text, in 64 byte chunks
 *   translator  ll2:t:<notice>:<lang>:h      SHA-256 of the text translated from,
 *                                            then the publisher's public key (64 bytes)
 *   translator  ll2:t:<notice>:<lang>:<nn>   the translation, in 64 byte chunks
 */
import { StrKey } from '@stellar/stellar-sdk';

export const CHUNK = 64;
export const MAX_BYTES = 16 * CHUNK;
export const NOTICE_ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
export const LANGUAGE = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;
export const FINGERPRINT = /^[a-f0-9]{16}$/;

/** Account data as Horizon returns it: entry name to base64 value. */
export type Data = Record<string, string>;
/** Manage Data writes; a null value removes the entry. */
export type Entry = readonly [name: string, value: Uint8Array | null];

export function checkNames(notice: string, language?: string): void {
  if (!NOTICE_ID.test(notice)) throw new Error('A notice name is 1 to 24 lowercase letters, digits or dashes');
  if (language !== undefined && !LANGUAGE.test(language)) throw new Error('Use a language code such as es, fr or pt-BR');
}

const sourcePrefix = (notice: string) => 'll2:s:' + notice + ':';
const translationPrefix = (notice: string, language: string) => 'll2:t:' + notice + ':' + language + ':';
const chunkName = (index: number) => String(index).padStart(2, '0');

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
}

export const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
export const fromBase64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i]);

/** Trim and normalise, so the same words typed twice give the same bytes. */
export function textBytes(text: string): Uint8Array {
  const bytes = new TextEncoder().encode(text.replace(/\r\n?/g, '\n').normalize('NFC').trim());
  if (bytes.length === 0) throw new Error('The text is empty');
  if (bytes.length > MAX_BYTES) throw new Error('The text is over ' + MAX_BYTES + ' bytes');
  return bytes;
}

/** Writes that replace whatever `current` holds under `prefix` with `bytes`. */
function chunked(prefix: string, bytes: Uint8Array, current: Data): Entry[] {
  const entries: Entry[] = [];
  for (let i = 0; i * CHUNK < bytes.length; i++) {
    entries.push([prefix + chunkName(i), bytes.slice(i * CHUNK, (i + 1) * CHUNK)]);
  }
  for (let i = entries.length; i < MAX_BYTES / CHUNK; i++) {
    if (current[prefix + chunkName(i)] !== undefined) entries.push([prefix + chunkName(i), null]);
  }
  return entries;
}

export function sourceEntries(notice: string, text: string, current: Data): Entry[] {
  checkNames(notice);
  return chunked(sourcePrefix(notice), textBytes(text), current);
}

/** `source` must be the exact text the translator read, not whatever is there when they sign. */
export async function translationEntries(
  notice: string,
  language: string,
  source: string,
  translation: string,
  publisher: string,
  current: Data,
): Promise<Entry[]> {
  checkNames(notice, language);
  const header = new Uint8Array(64);
  header.set(await sha256(textBytes(source)));
  header.set(StrKey.decodeEd25519PublicKey(publisher), 32);
  const prefix = translationPrefix(notice, language);
  return [[prefix + 'h', header], ...chunked(prefix, textBytes(translation), current)];
}

/** Reassemble chunks. null if there is nothing; throws on gaps, odd sizes or bad UTF-8. */
function joined(prefix: string, data: Data): { text: string; bytes: Uint8Array } | null {
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < MAX_BYTES / CHUNK; i++) {
    const value = data[prefix + chunkName(i)];
    if (value === undefined) break;
    const chunk = fromBase64(value);
    const last = chunks.at(-1);
    if (chunk.length === 0 || chunk.length > CHUNK || (last && last.length !== CHUNK)) throw new Error('Bad chunk');
    chunks.push(chunk);
  }
  const present = Object.keys(data).filter((name) => name.startsWith(prefix) && /^\d\d$/.test(name.slice(prefix.length)));
  if (present.length !== chunks.length) throw new Error('Gap in chunks');
  if (!chunks.length) return null;
  const bytes = Uint8Array.from(chunks.flatMap((chunk) => [...chunk]));
  return { bytes, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
}

export function readSource(notice: string, data: Data): string | null {
  return joined(sourcePrefix(notice), data)?.text ?? null;
}

/** Identifies one printed edition: what was translated from, and into what words. */
export async function fingerprint(sourceDigest: Uint8Array, translation: Uint8Array): Promise<string> {
  const both = new Uint8Array(64);
  both.set(sourceDigest);
  both.set(await sha256(translation), 32);
  return hex(await sha256(both)).slice(0, 16);
}

export type State = 'current' | 'source-changed' | 'superseded' | 'missing' | 'mismatched';
export type Comparison = {
  state: State;
  /** The publisher's wording now. */
  source: string | null;
  /** The translator's latest translation. */
  translation: string | null;
  fingerprint: string | null;
};

/**
 * Compare a flyer (identified by the fingerprint in its QR code) with what both
 * accounts hold now. Anything unexpected is never reported as current.
 */
export async function compare(
  query: { publisher: string; notice: string; language: string; flyer?: string },
  publisherData: Data,
  translatorData: Data,
): Promise<Comparison> {
  const none: Comparison = { state: 'mismatched', source: null, translation: null, fingerprint: null };
  try {
    checkNames(query.notice, query.language);
    const source = readSource(query.notice, publisherData);
    const prefix = translationPrefix(query.notice, query.language);
    const header = translatorData[prefix + 'h'];
    const translation = joined(prefix, translatorData);
    if (source === null || header === undefined || !translation) return { ...none, state: 'missing', source };
    const bytes = fromBase64(header);
    if (bytes.length !== 64 || !same(bytes.slice(32), StrKey.decodeEd25519PublicKey(query.publisher))) return none;
    const from = bytes.slice(0, 32);
    const latest = await fingerprint(from, translation.bytes);
    const state: State =
      query.flyer !== undefined && query.flyer !== latest
        ? 'superseded'
        : same(from, await sha256(new TextEncoder().encode(source)))
          ? 'current'
          : 'source-changed';
    return { state, source, translation: translation.text, fingerprint: latest };
  } catch {
    return none;
  }
}
