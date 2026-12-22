/** Page addresses. They carry public keys and names only, after the # so no web server sees them. */
import { StrKey } from '@stellar/stellar-sdk';
import { FINGERPRINT, LANGUAGE, NOTICE_ID } from './records.ts';

export type Page = 'home' | 'publish' | 'translate' | 'flyer' | 'check';
export type Route = {
  page: Page;
  publisher?: string;
  translator?: string;
  notice?: string;
  language?: string;
  flyer?: string;
};

const fields = {
  publisher: ['p', (v: string) => StrKey.isValidEd25519PublicKey(v)],
  translator: ['t', (v: string) => StrKey.isValidEd25519PublicKey(v)],
  notice: ['n', (v: string) => NOTICE_ID.test(v)],
  language: ['l', (v: string) => LANGUAGE.test(v)],
  flyer: ['f', (v: string) => FINGERPRINT.test(v)],
} as const;

const required: Record<Page, (keyof typeof fields)[]> = {
  home: [],
  publish: [],
  translate: ['publisher', 'notice', 'language'],
  flyer: ['publisher', 'translator', 'notice', 'language', 'flyer'],
  check: ['publisher', 'translator', 'notice', 'language', 'flyer'],
};

export function toHash(route: Route): string {
  const params = new URLSearchParams();
  for (const [field, [short]] of Object.entries(fields)) {
    const value = route[field as keyof typeof fields];
    if (value !== undefined) params.set(short, value);
  }
  const query = params.toString();
  return '#/' + (route.page === 'home' ? '' : route.page) + (query ? '?' + query : '');
}

/** null for an unknown page or a missing or malformed value. */
export function parseHash(hash: string): Route | null {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const page = (path || 'home') as Page;
  if (!Object.hasOwn(required, page)) return null;
  const params = new URLSearchParams(query);
  const route: Route = { page };
  for (const [field, [short, valid]] of Object.entries(fields)) {
    const value = params.get(short);
    if (value === null) continue;
    if (!valid(value)) return null;
    route[field as keyof typeof fields] = value;
  }
  return required[page].every((field) => route[field] !== undefined) ? route : null;
}
