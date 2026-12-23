<!-- readme-schema: R1-web-app v1 + event-overlay -->
# Locale Latch

Is this translated flyer still made from the current notice?

## Demo

**Is this translated flyer still made from the current notice?**

**Live page (Testnet):** https://bitnormie01.github.io/locale-latch/

[![Watch the 2-minute demo](docs/demo/thumbnail.png)](docs/demo/locale-latch-demo.mp4)

A library prints a workshop flyer in Spanish. Later the workshop moves, the English notice is
updated, and the Spanish flyer on the wall still says the old room. Nothing about it looks wrong.

With Locale Latch the flyer carries a QR code. A publisher signs the notice and a separate
translator signs the translation, each with their own Stellar Testnet account. Whoever scans the
flyer sees **Current**, **Out of date** (with the new wording), or **Old flyer** (the translator has
issued a newer edition). There is no server and no database: the whole site is static files.

Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail).

## What it does

Publisher and translator use separate Stellar Testnet accounts to publish notices and translations, and a QR reader checks whether a distributed flyer still matches the latest edition and source.

### Who it is for, and why

Libraries, community centres, clinics and councils that publish in one language and rely on someone
else, often a volunteer, to translate.

What we found about the need:

- The California courts' [guidance on maintaining translations](https://languageaccess.courts.ca.gov/zh-hant/node/39)
  asks courts to "adopt a process to ensure that the translation is updated in a timely manner when
  there is a revision".
- A vendor's [article on New Jersey's language access law](https://www.weglot.com/blog/new-jerseys-language-access-law)
  says "Outdated translations can create more problems than no translation at all."
- The Debian project has long [tracked which translated pages lag behind the English](https://www.debian.org/devel/website/uptodate.en.html),
  for web pages whose translations live in one repository.

That shows staleness is a recognised problem. **We know of nobody who has asked for this tool**, and
it has not been tried with a real library. What differs from Debian's check: it works for printed
paper, the two parties share no repository or server, and the reader does the check.

## Quickstart

```sh
npm ci
npm start
```

Open http://127.0.0.1:8787. See How to run for the full instructions.

## Built at Stellar Hacks: Full Orbit

Stellar Hacks: Full Orbit; single open pool. Public release contains this project’s current implementation; earlier archive evidence is distinct. AI assistance used.

## How it works

### How it works

No smart contract. Each party writes
[account data entries](https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations#manage-data)
that only its own key can change.

| Account | Entry name | Value |
| --- | --- | --- |
| Publisher | `ll2:s:<notice>:<nn>` | the notice text, in 64-byte chunks |
| Translator | `ll2:t:<notice>:<lang>:h` | SHA-256 of the text translated from, then the publisher's public key |
| Translator | `ll2:t:<notice>:<lang>:<nn>` | the translation, in 64-byte chunks |

The QR code holds the two public keys, the notice name, the language and a fingerprint of the
printed edition, after the `#` so the web host never receives them. The reader:

1. reads both accounts from Horizon and requires both answers at the **same, recent ledger**;
2. says **Old flyer** if the translator's latest edition is not the one printed;
3. otherwise hashes the publisher's current text and compares it with what was translated;
4. refuses to say **Current** for missing, damaged or foreign records, and removes any answer older
   than 30 seconds from the screen.

If the notice changes while a translator is typing, the record names the text they actually saw, so
readers are told it is out of date.

**Signing:** the [Freighter](https://www.freighter.app/) wallet on Test Net, or a practice key that
the page generates, funds with Friendbot and keeps in the browser's local storage.

**Cost:** each entry raises the account's minimum balance by 0.5 XLM. A 200-byte notice is four
entries (2 XLM, returned when removed); publishing is one ordinary transaction.

### Layout

```
src/       record format and comparison, Horizon reads, signing, links
web/       the page
scripts/   build, serve, sample, verify
tests/     unit tests and browser tests
```

TypeScript with `@stellar/stellar-sdk` 17.4.0, `@stellar/freighter-api` and `qrcode`, bundled by
esbuild. Built solo with AI assistance.

### Commands

| Command | What it does |
| --- | --- |
| `npm start` | Build and serve on 127.0.0.1:8787 (`PORT` to change) |
| `npm run build` | Static site into `dist/` |
| `npm run verify` | Check the Testnet references |
| `npm run sample` | Publish a new sample and rewrite `sample.json` |
| `npm run check` | Type check |
| `npm test` | Unit tests, no network |
| `npm run test:browser` | Whole flow in a real browser against an in-memory ledger; first `npx playwright install chromium` |

`CHROMIUM_EXECUTABLE` points the browser tests at a local Chromium. There are no secrets to
configure; `npm run sample` writes its Testnet keys to the git-ignored `.local/`.

### Verify it on Testnet

`npm run verify` reads Horizon and checks that the two sample flyers give the stated answers and
that each transaction below succeeded and was signed by the right account.

| What | Reference |
| --- | --- |
| Publisher account | [`GA3X5IFO…DTUP`](https://stellar.expert/explorer/testnet/account/GA3X5IFOYRCVSOJCAXF3PZVMYA73Z6VRXIUMPVAVLKISSW2QREUWDTUP) |
| Translator account | [`GASKCN6B…QPAS`](https://stellar.expert/explorer/testnet/account/GASKCN6B5PBVWRNV2X5PJ7ZFJBISLMEDCSSDSISLKFDEDYN2PNEYQPAS) |
| Publisher signs the Garden Chat notice | [`28db2e1d…cd81`](https://stellar.expert/explorer/testnet/tx/28db2e1da4deec8217979f9a8bca545c16f467693d82b16ac5b5d1c624f9cd81) |
| Translator signs its Spanish edition | [`f4632439…eff1`](https://stellar.expert/explorer/testnet/tx/f46324391ccf98987fae859f5fd03e7faf7fc0dd81f93ceb8c5bd2d30435eff1) |
| Translator signs the workshop edition | [`bb2c4e03…67bb`](https://stellar.expert/explorer/testnet/tx/bb2c4e0396d49950f885d0d90d0a703b440de5b08550242ef8c7caf2fd6c67bb) |
| Publisher moves the workshop to Room 4 | [`cb3dd1ad…d5d6`](https://stellar.expert/explorer/testnet/tx/cb3dd1ad4811d6030edf9503c1ac10c469ee577684b08e14f7d4b4bdb114d5d6) |

Full keys and hashes are in [`sample.json`](sample.json). Testnet is reset from time to time; if the
sample disappears, the one-click story still works, and `npm run sample` publishes a new one.

## Tech stack

Node.js ≥22.12; npm; TypeScript 5.9.3; Stellar SDK 17.4.0; Freighter API 6.0.2 (deprecated npm warning); qrcode 1.5.4; esbuild 0.28.2; Playwright 1.60.0.

## Run locally

See [How to run](#how-to-run).

## How to run

### How to run

You need Node.js 22.12 or newer and an internet connection. No keys or funds.

```sh
git clone https://github.com/bitnormie01/locale-latch.git
cd locale-latch
npm ci
npm start
```

Open http://127.0.0.1:8787, then either:

1. **Run the sample story.** One click makes two Friendbot-funded accounts, publishes a notice and
   its translation and opens the flyer. Press **Change the notice on Testnet** and it turns
   **Out of date**. This works even after a Testnet reset.
2. **Scan an earlier flyer.** The Making Workshop flyer is out of date; Garden Chat is current.
3. **Do it by hand.** Publisher page, then the translator link, then print the flyer.

To use a phone, host the built folder: `npm run build` writes a static site to `dist/` that any
static host can serve (it uses relative paths). QR codes point at wherever the page is served from.

## Roadmap

### Limits

- **Testnet only**, not audited. Practice keys sit unencrypted in local storage and are throwaway.
- **Freighter is untested with the real extension**; only its adapter is tested, with a test double.
- **The accounts are the trust.** A forged flyer can carry a forger's own two accounts and read
  "Current". There is no directory of who an account belongs to; the reader shows both so they can
  be compared with ones published elsewhere.
- **Trusts one Horizon server** (`horizon-testnet.stellar.org`) without verifying ledger proofs.
- Text is public, at most 1024 bytes, plain text only. Do not put personal data in a notice.
- It does not judge translation quality or where an event really takes place.
- The demo video was recorded from the page running locally; its narration is a synthetic voice.

## License

[MIT](LICENSE)
