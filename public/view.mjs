import { createGuard } from '/status.mjs';

const guard = createGuard(() => performance.now());
const notices = { 'room-change': 'Making Workshop flyer', 'garden-chat': 'Garden Chat flyer' };
const stateLabels = {
  current: 'Current edition',
  'source-changed': 'Source changed',
  mismatched: 'Edition mismatch',
  unavailable: 'Unable to verify',
};
const explorer = 'https://stellar.expert/explorer/testnet';
const isHash = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

const get = (id) => document.getElementById(id);
const query = (notice) => 'notice=' + notice + '&locale=es&edition=e1';
const selection = location.search.slice(1) || query('room-change');

function add(tag, parent, content = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  parent.append(element);
  return element;
}
function link(parent, url, label) {
  add('a', parent, label).href = url;
  parent.append(' ');
}

for (const [notice, label] of Object.entries(notices)) {
  const anchor = add('a', get('links'), '', 'flyer');
  anchor.href = '/?' + query(notice);
  if (selection === query(notice)) anchor.classList.add('selected');
  const image = add('img', anchor);
  image.src = '/qr?' + query(notice);
  image.alt = 'QR code for the ' + label + ', Spanish edition 1';
  image.width = 80;
  image.height = 80;
  add('span', anchor, label);
}

let outcome = 'Checking';
let receiptSeen = null;
let rendered = [];
let latestTicket = null;
let inFlight = false;

function renderCard(report, card) {
  const live = report.mode === 'live' && report.ledger !== null;
  const article = add('article', get('cards'), '', card.state);
  add('h2', article, card.title + (card.selected ? ' (selected flyer)' : ''));
  const label = stateLabels[card.state] ?? stateLabels.unavailable;
  add('p', article, live ? label + ' as of Testnet ledger ' + report.ledger : 'Offline example: ' + label, 'state');

  const details = add('dl', article);
  const row = (term, value) => {
    if (!value) return;
    add('dt', details, term);
    add('dd', details, value);
  };
  row('Spanish flyer text', card.translation);
  row('Translated from', card.editionSource);
  row('Publisher says now', card.currentSource);

  if (!live) return;
  const links = add('p', article, '', 'links');
  link(links, 'https://horizon-testnet.stellar.org/ledgers/' + report.ledger, 'Observed ledger');
  report.accounts.forEach((id, index) => {
    if (/^G[A-Z2-7]{55}$/.test(id)) link(links, explorer + '/account/' + id, index ? 'Translator account' : 'Publisher account');
  });
}

function render() {
  const active = guard.current();
  const report = active?.report;
  const next = [active, receiptSeen, outcome];
  if (next.every((item, i) => rendered[i] === item)) return;
  rendered = next;

  get('cards').replaceChildren();
  if (report) {
    get('status').textContent = report.mode === 'fixture' ? 'Fixture comparison' : 'Verified observation available';
    for (const card of report.cards) renderCard(report, card);
  } else {
    get('status').textContent = outcome === 'Verified observation available' ? 'Observation expired — check again' : outcome;
  }

  const receipt = get('receipt');
  receipt.replaceChildren();
  if (receiptSeen && isHash(receiptSeen.hash) && receiptSeen.ledger !== null) {
    link(receipt, explorer + '/tx/' + receiptSeen.hash, 'Historical Testnet transaction');
    receipt.append(' Room change confirmed in ledger ' + receiptSeen.ledger + '. ');
  }
  if (active?.receipt?.paired && report?.mode === 'live') {
    receipt.append('Update and unchanged control observed together at ledger ' + report.ledger + '.');
  } else if (receiptSeen) {
    receipt.append(receiptSeen.ledger === null ? receiptSeen.status : 'No current verified update/control pair.');
  }
}

/** Keep only a receipt for the hash this server says it recorded. */
function boundReceipt(body, mode) {
  const supplied = body?.receipt;
  const hash = mode?.mode === 'live' ? mode.receiptHash : null;
  if (!isHash(hash) || supplied?.hash !== hash || body?.report?.mode !== 'live') return null;
  const ledgerOk = supplied.ledger === null || (Number.isSafeInteger(supplied.ledger) && supplied.ledger > 0);
  if (!ledgerOk) return null;
  const paired =
    supplied.paired === true &&
    supplied.ledger !== null &&
    Number.isSafeInteger(body.report.ledger) &&
    body.report.ledger >= supplied.ledger;
  return { ...supplied, paired };
}

async function refresh() {
  const ticket = guard.begin();
  latestTicket = ticket;
  inFlight = true;
  if (!guard.current()) outcome = 'Checking';
  render();
  try {
    const [response, modeResponse] = await Promise.all([
      fetch('/check?' + selection, { cache: 'no-store' }),
      fetch('/mode', { cache: 'no-store' }),
    ]);
    const [body, mode] = await Promise.all([response.json(), modeResponse.json()]);
    if (latestTicket !== ticket) return;
    if (!response.ok) throw new Error('Report unavailable');
    const receipt = boundReceipt(body, mode);
    receiptSeen = receipt;
    const { report } = body;
    if (report.ttlMs > 0 && guard.accept(ticket, { report, receipt, ttlMs: report.ttlMs })) {
      outcome = 'Verified observation available';
    } else {
      guard.invalidate();
      outcome = report.cards.every((card) => card.state === 'mismatched') ? 'Edition mismatch' : 'Unable to verify';
    }
  } catch {
    if (latestTicket !== ticket) return;
    guard.invalidate();
    receiptSeen = null;
    outcome = 'Unable to verify';
  } finally {
    if (latestTicket === ticket) inFlight = false;
  }
  render();
}

fetch('/mode')
  .then((response) => response.json())
  .then((mode) => {
    get('mode').textContent =
      mode.mode === 'fixture'
        ? 'OFFLINE FIXTURE — no testnet proof'
        : mode.sample
          ? 'Live Stellar Testnet — published sample accounts'
          : 'Live Stellar Testnet — your accounts';
    get('publish').hidden = !mode.operator;
  })
  .catch(() => {
    get('mode').textContent = 'Mode unavailable';
  });

get('refresh').addEventListener('click', refresh);
get('publish').addEventListener('click', async () => {
  if (!confirm('Publish the fictional room change (Room 2 → Room 4) on Stellar Testnet?')) return;
  guard.invalidate();
  latestTicket = null;
  inFlight = true;
  receiptSeen = null;
  outcome = 'Publishing to Stellar Testnet…';
  render();
  try {
    await fetch('/operator/publish', { method: 'POST' });
  } catch {
    // Never resend automatically; the recorded hash is checked on the next read.
  }
  await refresh();
});
addEventListener('focus', render);
document.addEventListener('visibilitychange', render);
setInterval(render, 250);
setInterval(() => {
  if (!document.hidden && !inFlight) refresh();
}, 8000);
refresh();
