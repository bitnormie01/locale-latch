# Locale Latch

**Is this translated flyer still made from the current notice?**

[![Watch the 96-second demo](docs/demo/thumbnail.png)](docs/demo/locale-latch-demo.mp4)

A library prints a workshop flyer in Spanish. Later the workshop moves to another room, and the
English notice is updated. The Spanish flyer on the wall still says the old room, and nothing about
it looks wrong. Locale Latch lets a visitor check: the publisher and the translator each record
digests of their own text on Stellar Testnet, and a reader compares the two.

Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail).

## Who it is for

Libraries, community centres, clinics and local councils that publish notices in one language and
rely on someone else, often a volunteer, to translate them. The publisher and the translator are
separate parties: neither has to run a server for the other, and neither can write the other's
record. This is a prototype with two fictional notices; it has not been tried with a real library.

## How to run

You need Node.js 22.12 or newer and an internet connection. No wallet, keys or funds.

```sh
git clone https://github.com/bitnormie01/locale-latch.git
cd locale-latch
npm ci
npm start
```

Open http://127.0.0.1:8787. This is a **live Testnet read** of the published sample accounts: the
Making Workshop edition shows **Source changed** (the notice moved to Room 4 after it was
translated) and Garden Chat shows **Current edition**.

### Publish your own notices and change one

```sh
npm run setup
npm start -- --operator
```

`npm run setup` creates two throwaway accounts, funds them with Friendbot and publishes both
notices and both Spanish editions (about 30 seconds). Both cards now show **Current edition**.
Press **Publish room change on Stellar Testnet**: within a few seconds Making Workshop flips to
**Source changed**, with a link to your transaction, while Garden Chat stays current.

To do the same from a second terminal use `npm run change`, and `npm run restore` to move the
workshop back. Run `npm run setup` again at any time for fresh accounts.

### No network

```sh
npm start -- --fixture
```

Shows the two states from built-in data, clearly labelled as an offline fixture.

## Verify it on Testnet

`npm run verify` checks every reference below against Horizon: that each account holds the expected
bytes and each transaction wrote them. `npm run verify -- --local` does the same for your own.

| What | Reference |
| --- | --- |
| Publisher account | [`GCY65IE7…4YCP7`](https://stellar.expert/explorer/testnet/account/GCY65IE7TFDUYTHMBNP4SEUTRZMFRXLAHTIZXK3U74KF5T7QQAN4YCP7) |
| Translator account | [`GBF5EOJX…ED5G`](https://stellar.expert/explorer/testnet/account/GBF5EOJXDOCKNJXQOZJN7KLAISJ2HM52Z7ZGFHNOVKSGUHZKIA7PED5G) |
| Publisher writes both source notices | [`2f953e20…5bcd`](https://stellar.expert/explorer/testnet/tx/2f953e2039b1d2f428ce3396ad1ce288a5f63a0af8c304df499d15c1afac5bcd) |
| Translator writes both Spanish editions | [`45fcad7e…93fd`](https://stellar.expert/explorer/testnet/tx/45fcad7ef21d49c3709bfb9701b73535879520df2b4928c5a8def737b8b493fd) |
| Publisher moves the workshop to Room 4 | [`93919afb…b79f`](https://stellar.expert/explorer/testnet/tx/93919afbee0e9bfefa0ecd871bce0e19e182578107e27d4e91999efda939b79f) |

The full keys and hashes are in [`testnet.json`](testnet.json). Testnet is reset from time to time;
if the sample disappears, `npm run setup` still works.

## How it works

No smart contract: each party writes
[account data entries](https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations#manage-data)
that only its own key can change.

| Account | Entry name | Value |
| --- | --- | --- |
| Publisher | `ll:v1:source:<notice>` | SHA-256 of the current notice (32 bytes) |
| Translator | `ll:v1:edition:<notice>:es:e1` | SHA-256 of the notice translated from, then SHA-256 of the translation (64 bytes) |

A flyer's QR code names a notice, language and edition, and nothing else. The reader then:

1. reads both pinned accounts from Horizon and requires both responses at the **same ledger**;
2. rejects the observation unless that ledger closed within the last 30 seconds;
3. checks the translation digest against the text it is about to show;
4. reports **Current edition** if the two source digests match, **Source changed** if the
   publisher has moved on, and **Edition mismatch** or **Unable to verify** for anything else.

A result disappears from the page when its ledger goes stale, even in a background tab. A QR code
cannot choose the accounts, the network or the server, and the server listens on loopback only.

For a room change, the transaction hash is computed and saved *before* sending, so a lost response
is resolved by looking the hash up instead of sending twice.

**Cost:** each data entry raises an account's minimum balance by 0.5 XLM, and a change is one
ordinary transaction.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Live read of your accounts, or of the published sample before setup |
| `npm start -- --sample` | Live read of the published sample |
| `npm start -- --operator` | Your accounts, with the publish button |
| `npm start -- --fixture` | Offline demonstration |
| `npm run setup` | New Friendbot-funded accounts and notices |
| `npm run change` / `npm run restore` | Move the workshop to Room 4 / back to Room 2 |
| `npm run verify` | Check the Testnet references |
| `npm run check` | Type check |
| `npm test` | Unit and server tests, no network |
| `npm run test:browser` | Browser tests; first `npx playwright install chromium` |

Optional environment variables: `PORT` (default 8787) and `CHROMIUM_EXECUTABLE` (a local Chromium
for the browser tests). There are no secrets to configure.

`npm run setup` writes Testnet keys to `.local/`, which is git-ignored. The server only ever loads
the publisher key, and only with `--operator`. The write code is fixed to Testnet.

## What is mocked, and what is unfinished

- **Fictional content.** Two notices, one language, one edition. The wording lives in
  [`src/catalog.ts`](src/catalog.ts); only digests are on Stellar.
- **Only catalogued wording is recognised.** A publisher value the reader has no text for shows
  **Edition mismatch**, not **Source changed**. A real system needs a place to fetch notice text
  and check it against the digest.
- **Trust is configured, not discovered.** The reader pins two account IDs. There is no directory
  of who a publisher or translator really is.
- **Local only.** The QR codes point at `127.0.0.1`, so a phone cannot use them. There is no hosted
  deployment.
- **Trusts one Horizon server** (`horizon-testnet.stellar.org`) without verifying ledger proofs.
- **Not checked:** translation quality, the printed paper, or where a workshop actually happens.
- **Testnet only.** Nothing here is audited or intended for mainnet.

## Layout

```
src/       catalog, Horizon reader, comparison, receipt check, loopback server
scripts/   setup, change/restore, verify
public/    the web page
tests/     unit, server and browser tests
docs/demo/ narrated demo video
```

TypeScript run directly by Node, with `@stellar/stellar-sdk` 17.4.0 and `qrcode`. Built solo with
AI assistance.

## License

[MIT](LICENSE)
