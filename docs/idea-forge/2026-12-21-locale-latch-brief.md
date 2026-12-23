# Locale Latch: Check whether a translated flyer is still current
## Problem
A library visitor follows a Spanish workshop flyer to a room the library changed yesterday. The QR still opens a familiar page; it does not tell her whether this particular translation followed the change.
## Solution
A library visitor scans a flyer to see whether its translation still matches the library’s current workshop notice.
## Must-have demo features
- Check an encoded notice ID and edition against a independently configured library account and its approved translator for this notice and language; distinguish current, superseded, mismatched and unavailable without calling any of them “translation verified.”
- Compare the affected and unaffected notices side by side; open the source, translation edition and testnet references used for each verdict.
- Publish one synthetic room change using the project’s library test account, then obtain and display the confirmed testnet transaction and recomputed statuses.
## Target sponsor track(s)
Single Stellar Full Orbit open pool; public-good operational tooling through Stellar account-data attestations, not a named sponsor bounty.
## Judging criteria (published)
Working product 30; Innovation 25; Market fit 25; Code quality 20 (event.md, official Rules §5).
## Why it wins
[Weblate flags translations that need editing after a source change](https://docs.weblate.org/en/weblate-2026.12/workflows.html). Our proposed innovation is that a visitor can check the edition on a distributed flyer against a publisher and a translator using public testnet records, without an editor account; the demo must prove a change affects only its own notice.
## Demo money shot
0–3 s: two translated workshop flyers show Current and their source editions. 3–7 s: click Publish room change for one notice. By ~15 s, if the ledger has confirmed, one reads Source changed and the other remains Current; open the confirmed ledger reference. If confirmation is slower, keep Pending visible; don't pretend that a timer, cached response or fixture confirmed a transaction.
## Out of scope (explicit)
No machine translation, endorsement of accuracy, proof of somebody’s identity, or proof that unscanned ink matches a QR. This is a fictional library and two sample notices; no partnership, field adoption, emergency information, automatic redirect, production deployment, consumer wallet, money or personal data. Do not declare a flyer current without a successful fresh read. Ledger records establish publication of a referenced revision, not that the real room has changed.
## Feasibility notes for the architect (primitives, not design)
Pack, sponsors/stellar-sdf-core.md: “Test SDF Network ; September 2015”; “testnet Horizon https://horizon-testnet.stellar.org”; “JavaScript SDK 17.4.0 (Node 22.12 or later).” The last version string is the event capture: verify SDK and network protocol independently before pinning. No contract address is required by this classic-operation concept. [Stellar Manage Data](https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/operations/object/manage-data) sets, modifies or deletes an account’s named entry; both name and value have 64-byte limits. The SDK operation is Operation.manageData({name,value}); ordinary supported SDK transaction builders only. Real project-controlled testnet issuer and translator accounts, not Weblate or a real library, are necessary; request free testnet funding and Horizon access on day one. No sponsor API key; no real funds. Use only synthetic content. For a scanned edition to mean something, its exact content/version must be bound, not merely the current web URL.
## Assumptions
- assumed: target tracks = open Stellar pool; public-good tooling.
- assumed: build capacity = autonomous pipeline plus builder, INLINE locally this episode.
- assumed: builder skills = TypeScript and event-primary Stellar JS SDK.
- assumed: risk appetite = novel-wow, bounded by the real-demo and $0 requirements.
