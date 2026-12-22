import { Keypair } from '@stellar/stellar-sdk';
import * as freighter from '@stellar/freighter-api';
import QRCode from 'qrcode';
import sample from '../sample.json';
import { freighterSigner, type FreighterApi } from '../src/freighter.ts';
import { createGuard } from '../src/guard.ts';
import { lastChange, readAccount, readSnapshot } from '../src/horizon.ts';
import { fundWithFriendbot, keySigner, publishNotice, publishTranslation, sourceOf, type Signer } from '../src/ledger.ts';
import { parseHash, toHash, type Route } from '../src/links.ts';
import { compare, textBytes, MAX_BYTES, type Comparison, type State } from '../src/records.ts';
import { STORY, runStory } from '../src/story.ts';

type Role = 'publisher' | 'translator';
const explorer = 'https://stellar.expert/explorer/testnet';
const view = document.getElementById('view')!;
const signers: Partial<Record<Role, Signer>> = {};
/** Bumped on every navigation, so late responses from an earlier page are dropped. */
let generation = 0;
let timers: ReturnType<typeof setInterval>[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, parent: Element, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}
function link(parent: Element, href: string, text: string, className = '') {
  const anchor = el('a', parent, text, className);
  anchor.href = href;
  if (href.startsWith('http')) anchor.rel = 'noreferrer';
  parent.append(' ');
  return anchor;
}
function status(parent: Element) {
  const line = el('p', parent);
  line.setAttribute('role', 'status');
  return line;
}
/** A button that reports progress and failure, and cannot be pressed twice. */
function action(parent: Element, label: string, line: HTMLElement, run: () => Promise<void>, className = '') {
  const button = el('button', parent, label, className);
  button.type = 'button';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await run();
    } catch (error) {
      line.textContent = (error as Error).message;
    } finally {
      button.disabled = false;
    }
  });
  return button;
}
function field(parent: Element, label: string, value: string, multiline = false) {
  const wrapper = el('label', parent, label);
  const input = el(multiline ? 'textarea' : 'input', wrapper);
  input.value = value;
  return input;
}
const short = (key: string) => key.slice(0, 6) + '…' + key.slice(-6);
const absolute = (route: Route) => location.href.split('#')[0] + toHash(route);

// --- practice keys -----------------------------------------------------------
const storageKey = (role: Role) => 'locale-latch:testnet-practice:' + role;
function storedKey(role: Role): Keypair | null {
  try {
    const secret = localStorage.getItem(storageKey(role));
    return secret ? Keypair.fromSecret(secret) : null;
  } catch {
    return null;
  }
}
/** A throwaway Testnet account kept in this browser only. */
async function practiceSigner(role: Role, fresh = false): Promise<Signer> {
  let keypair = fresh ? null : storedKey(role);
  if (keypair) {
    try {
      await readAccount(keypair.publicKey());
    } catch (error) {
      // Testnet was reset since this key was made.
      if ((error as Error).message !== 'Not found on Testnet') throw error;
      keypair = null;
    }
  }
  if (!keypair) {
    keypair = Keypair.random();
    await fundWithFriendbot(keypair.publicKey());
    try {
      localStorage.setItem(storageKey(role), keypair.secret());
    } catch {
      // Private browsing: the key lasts until the tab closes.
    }
  }
  return (signers[role] = keySigner(keypair));
}

/** "Who signs?" box. */
function identity(parent: Element, role: Role, onChange: () => void) {
  const box = el('div', parent, '', 'box');
  el('h2', box, 'Sign as the ' + role);
  const who = el('p', box, '', 'muted');
  const line = status(box);
  const show = () => {
    who.textContent = signers[role]
      ? 'Using account ' + signers[role]!.publicKey
      : 'Choose a wallet. A practice key is a free throwaway Testnet account kept in this browser.';
  };
  action(box, 'Use a practice key', line, async () => {
    line.textContent = 'Preparing a Testnet account (about 10 seconds)…';
    await practiceSigner(role);
    line.textContent = 'Practice key ready.';
    show();
    onChange();
  });
  action(box, 'Use Freighter wallet', line, async () => {
    line.textContent = 'Waiting for Freighter…';
    signers[role] = await freighterSigner(freighter as unknown as FreighterApi);
    line.textContent = 'Freighter connected.';
    show();
    onChange();
  });
  show();
}
function need(role: Role): Signer {
  const signer = signers[role];
  if (!signer) throw new Error('First choose how to sign as the ' + role + ', above.');
  return signer;
}

// --- pages -------------------------------------------------------------------
function home() {
  el('h1', view, 'Is this translated flyer still made from the current notice?');
  el('p', view, 'A workshop moves to another room. The English notice is updated, the Spanish flyer on the wall is not, and nothing about it looks wrong. A publisher and a translator each sign their own words on Stellar Testnet; anyone who scans the flyer sees whether they still belong together.');

  const tryBox = el('div', view, '', 'box');
  el('h2', tryBox, 'Try it: the whole story in one click');
  el('p', tryBox, 'Makes two new Testnet accounts, publishes a notice and its Spanish translation, and opens the flyer. You then move the workshop and watch the flyer go out of date. No wallet, about 30 seconds.', 'muted');
  const line = status(tryBox);
  action(tryBox, 'Run the sample story', line, async () => {
    line.textContent = 'Creating the publisher account…';
    const publisher = await practiceSigner('publisher', true);
    line.textContent = 'Creating the translator account…';
    const translator = await practiceSigner('translator', true);
    const route = await runStory(publisher, translator, (text) => (line.textContent = text));
    location.hash = toHash(route);
  }, 'primary');

  const look = el('div', view, '', 'box');
  el('h2', look, 'Or look at flyers published earlier');
  el('p', look, 'Read live from Testnet. The room moved after the Making Workshop flyer was translated; the Garden Chat flyer is still good.', 'muted');
  for (const flyer of sample.flyers) {
    link(look, toHash({ page: 'check', publisher: sample.publisher, translator: sample.translator, notice: flyer.notice, language: flyer.language, flyer: flyer.flyer }), 'Scan the ' + flyer.label + ' flyer', 'button');
  }

  const own = el('div', view, '', 'box');
  el('h2', own, 'Use your own words');
  el('p', own, 'Publish a notice, send the link to your translator, print the flyer they produce.', 'muted');
  link(own, '#/publish', 'Publish a notice', 'button');
}

function publisherPage(route: Route) {
  el('h1', view, 'Publish or update a notice');
  const form = el('div', view, '', 'box');
  const notice = field(form, 'Short name (lowercase, no spaces)', route.notice ?? 'room-change');
  const text = field(form, 'Notice text', '', true);
  const count = el('p', form, '', 'muted');
  const recount = () => (count.textContent = new TextEncoder().encode(text.value.trim()).length + ' of ' + MAX_BYTES + ' bytes. It will be public and readable on Testnet: no personal data.');
  text.addEventListener('input', recount);
  recount();
  const language = field(form, 'Language you want it translated into (code)', 'es');
  const line = status(form);
  const after = el('div', view, '', 'box');
  after.hidden = true;

  const invite = () => {
    const to: Route = { page: 'translate', publisher: need('publisher').publicKey, notice: notice.value.trim(), language: language.value.trim() };
    if (!parseHash(toHash(to))) throw new Error('Check the short name and the language code.');
    after.replaceChildren();
    after.hidden = false;
    el('h2', after, 'Send this link to your translator');
    link(after, toHash(to), absolute(to));
  };
  identity(view, 'publisher', () => {});
  view.append(form, after);

  action(form, 'Load what is published now', line, async () => {
    const current = await sourceOf(need('publisher').publicKey, notice.value.trim());
    if (current === null) {
      line.textContent = 'Nothing is published under that name yet.';
      return;
    }
    text.value = current;
    recount();
    invite();
    line.textContent = 'Loaded the published wording.';
  });
  action(form, 'Sign and publish', line, async () => {
    const signer = need('publisher');
    textBytes(text.value);
    line.textContent = 'Publishing to Testnet…';
    const hash = await publishNotice(signer, notice.value.trim(), text.value);
    line.textContent = 'Published. ';
    link(line, explorer + '/tx/' + hash, 'See the transaction');
    invite();
  }, 'primary');
}

async function translatePage(route: Route, at: number) {
  el('h1', view, 'Translate a notice into “' + route.language + '”');
  const original = el('div', view, '', 'box');
  el('h2', original, 'The publisher’s notice now');
  el('p', original, 'Publisher account ' + short(route.publisher!), 'muted');
  const shown = el('p', original, 'Reading Testnet…', 'text');
  identity(view, 'translator', () => {});
  const form = el('div', view, '', 'box');
  const translation = field(form, 'Your translation', '', true);
  const line = status(form);
  const source = await sourceOf(route.publisher!, route.notice!);
  if (at !== generation) return;
  shown.textContent = source ?? 'The publisher has not published a notice under this name.';
  if (source === null) return;
  action(form, 'Sign and publish translation', line, async () => {
    const signer = need('translator');
    textBytes(translation.value);
    line.textContent = 'Publishing to Testnet…';
    // `source` is what was on screen: if it changed meanwhile, readers will be told.
    await publishTranslation(signer, { publisher: route.publisher!, notice: route.notice!, language: route.language!, source }, translation.value);
    const snapshot = await readSnapshot(route.publisher!, signer.publicKey);
    const result = await compare({ publisher: route.publisher!, notice: route.notice!, language: route.language! }, snapshot.publisher, snapshot.translator);
    if (!result.fingerprint) throw new Error('Published, but it could not be read back. Try again.');
    location.hash = toHash({ ...route, page: 'flyer', translator: signer.publicKey, flyer: result.fingerprint });
  }, 'primary');
}

async function flyerPage(route: Route, at: number) {
  const target: Route = { ...route, page: 'check' };
  const bar = el('div', view, '', 'noprint');
  el('h1', bar, 'Flyer ready to print');
  const line = status(bar);
  const paper = el('article', view, '', 'flyer');
  const words = el('p', paper, 'Reading Testnet…', 'text');
  words.lang = route.language!;
  const image = el('img', paper);
  image.alt = 'QR code that checks whether this flyer is current';
  image.src = await QRCode.toDataURL(absolute(target), { errorCorrectionLevel: 'M', width: 440, margin: 2 });
  el('p', paper, 'Scan to check this flyer is still current · Escanee para comprobar que sigue vigente');
  el('p', paper, route.notice + ' · ' + route.language + ' · edition ' + route.flyer, 'muted');
  const snapshot = await readSnapshot(route.publisher!, route.translator!);
  const result = await compare({ publisher: route.publisher!, notice: route.notice!, language: route.language!, flyer: route.flyer }, snapshot.publisher, snapshot.translator);
  if (at !== generation) return;
  // Never print words that are not the ones this QR code stands for.
  if (result.state !== 'current' && result.state !== 'source-changed') {
    words.textContent = 'This edition has been replaced or cannot be read.';
    image.remove();
    return;
  }
  words.textContent = result.translation;
  if (result.state === 'source-changed') line.textContent = 'Warning: the notice has already changed since this translation.';
  el('button', bar, 'Print', 'primary').addEventListener('click', () => print());
  link(bar, toHash(target), 'Open what a scan shows', 'button');
  if (/^(localhost|127\.|\[::1\])/.test(location.host)) {
    el('p', bar, 'This page is running on your own computer, so a phone cannot open the QR code. Use the hosted page to print real flyers.', 'muted');
  }
}

const headlines: Record<State, [string, string]> = {
  current: ['Current', 'The notice has not changed since this translation was made.'],
  'source-changed': ['Out of date', 'The publisher changed the notice after this translation was made.'],
  superseded: ['Old flyer', 'The translator has published a newer edition than the one on this paper.'],
  missing: ['Not found', 'One of the two accounts has no record for this flyer.'],
  mismatched: ['Cannot confirm', 'The records do not fit together. Do not rely on this flyer.'],
};

async function checkPage(route: Route, at: number) {
  const guard = createGuard(() => performance.now());
  const query = { publisher: route.publisher!, notice: route.notice!, language: route.language!, flyer: route.flyer };
  const result = el('div', view, '');
  result.setAttribute('aria-live', 'polite');
  const line = status(view);
  let rendered: unknown = false;

  function render() {
    const seen = guard.current() as { ttlMs: number; ledger: number; comparison: Comparison } | null;
    if (seen === rendered) return;
    rendered = seen;
    result.replaceChildren();
    if (!seen) {
      const box = el('div', result, '', 'box state');
      el('h1', box, 'Checking…');
      el('p', box, 'No fresh answer from Testnet yet. Do not treat the flyer as current until there is one.');
      return;
    }
    const { state, source, translation } = seen.comparison;
    const box = el('div', result, '', 'box state ' + state);
    el('h1', box, headlines[state][0]);
    el('p', box, headlines[state][1]);
    if (source && state !== 'current') {
      el('h2', box, 'The notice says now');
      el('p', box, source, 'text');
    }
    if (translation) {
      el('h2', box, state === 'superseded' ? 'Newest translation' : 'Translation (' + route.language + ')');
      el('p', box, translation, 'text').lang = route.language!;
    }
    if (source && state === 'current') {
      el('h2', box, 'Translated from');
      el('p', box, source, 'text');
    }
    el('p', box, 'Read at Testnet ledger ' + seen.ledger + '.', 'muted');
  }

  async function refresh() {
    const ticket = guard.begin();
    try {
      const snapshot = await readSnapshot(route.publisher!, route.translator!);
      const comparison = await compare(query, snapshot.publisher, snapshot.translator);
      if (at !== generation) return;
      const ttlMs = snapshot.expiresMs - Date.now();
      const observation = { ttlMs, ledger: snapshot.ledger, comparison };
      guard.accept(ticket, observation);
      line.textContent = '';
    } catch (error) {
      if (at !== generation) return;
      line.textContent = 'Unable to verify: ' + (error as Error).message;
    }
    render();
  }
  render();
  timers = [setInterval(render, 500), setInterval(() => !document.hidden && refresh(), 6000)];
  await refresh();
  if (at !== generation) return;

  const proof = document.createElement('div');
  proof.className = 'box';
  el('h2', proof, 'Check it yourself');
  link(proof, explorer + '/account/' + route.publisher, 'Publisher account ' + short(route.publisher!));
  link(proof, explorer + '/account/' + route.translator, 'Translator account ' + short(route.translator!));
  el('p', proof, 'Trust the answer only if these are the accounts you expect for this publisher and translator.', 'muted');
  link(proof, toHash({ ...route, page: 'translate', translator: undefined, flyer: undefined }), 'Translate the current wording');
  const writes = el('div', proof);
  function showWrites() {
    writes.replaceChildren();
    for (const [who, account, prefix] of [
      ['Notice', route.publisher!, 'll2:s:' + route.notice + ':'],
      ['Translation', route.translator!, 'll2:t:' + route.notice + ':' + route.language + ':'],
    ]) {
      const written = el('p', writes);
      lastChange(account!, prefix!)
        .then((change) => {
          if (!change) return;
          written.textContent = who + ' last written ' + new Date(change.at).toUTCString() + ': ';
          link(written, explorer + '/tx/' + change.hash, 'transaction ' + change.hash.slice(0, 8));
        })
        .catch(() => {});
    }
  }
  showWrites();

  // The practice publisher who made this flyer can change the notice right here.
  const own = storedKey('publisher');
  if (own?.publicKey() === route.publisher) {
    const box = el('div', view, '', 'box');
    el('h2', box, 'You are the publisher of this flyer');
    const update = status(box);
    const story = route.notice === STORY.notice;
    const text = field(box, 'New wording', story ? STORY.revised : '', true);
    action(box, 'Change the notice on Testnet', update, async () => {
      textBytes(text.value);
      update.textContent = 'Publishing…';
      const hash = await publishNotice(keySigner(own!), route.notice!, text.value);
      update.textContent = 'Published. The flyer above updates by itself. ';
      link(update, explorer + '/tx/' + hash, 'See the transaction');
      showWrites();
      await refresh();
    }, 'primary');
  }
  view.append(proof);
}

async function show() {
  const at = ++generation;
  timers.forEach(clearInterval);
  timers = [];
  view.replaceChildren();
  scrollTo(0, 0);
  const route = parseHash(location.hash);
  if (!route) {
    el('h1', view, 'This link is incomplete');
    el('p', view, 'Scan the flyer again, or go to the start page.');
    return;
  }
  try {
    if (route.page === 'home') home();
    else if (route.page === 'publish') publisherPage(route);
    else if (route.page === 'translate') await translatePage(route, at);
    else if (route.page === 'flyer') await flyerPage(route, at);
    else await checkPage(route, at);
  } catch (error) {
    if (at === generation) status(view).textContent = 'Unable to verify: ' + (error as Error).message;
  }
}
addEventListener('hashchange', show);
show();
