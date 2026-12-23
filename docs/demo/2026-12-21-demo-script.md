<!-- demo-script-schema: v2 -->
# Locale Latch — demo script

## 0 — Production card

| field | value |
|---|---|
| Project | Locale Latch |
| Event | Stellar Hacks: Full Orbit — single open pool; no separate bounty |
| Target length | 3:00 |
| Resolution / fps | 1920×1080 @ 30 |
| Voice | Kokoro ONNX · af_heart, English, speed 1.0 |
| Music | off |
| Wallet on camera | N/A — read-only visitor browser and labeled prior evidence; no wallet scene |
| Upload target | GitHub Release via hub only; verified account pending; no upload approval inferred |
| Layout | framed · 1360×765 |
| Assembly | compose |
| Schema | v2 |

## 1 — Story & time budget

Prove: One actual, historical Stellar Testnet update changed the referenced Making Workshop source while Garden Chat stayed current in the same observation, and a visitor can see a genuine current comparison without a wallet, separately from the exact earlier receipt.
Money shot: scene S3.

| criterion | weight | seconds |
|---|---|---|
| Working product | 30% | 54 |
| Innovation | 25% | 45 |
| Market fit | 25% | 45 |
| Code quality | 20% | 36 |

Budget crosswalk: Working product S2 30 + S3 24; Innovation S3 16 + S4 29; Market fit S0 8 + S1 34 + S9 3; Code quality S5 26 (fixed actors, effective publisher, recent paired observation and separate history) + S9 10 (scannable exact receipt and verification). Total 180 seconds. Criteria and points are from the supplied event.md. The optional video is enabled by the locked campaign. Fictional library, no affiliation or partner.

## 2 — Pre-flight — set up before recording

| # | item | how to verify | ✓ |
|---|---|---|---|
| 1 | App running — keyless, default read-only | After fresh script approval and capture-preflight release, start only in an isolated unprivileged clone with public pins sourced from E22; never inherit original authority, private files or actors. Run env -u LL_PUBLISHER_SEED -u LL_TRANSLATOR_SEED node --experimental-strip-types src/main.ts. http://127.0.0.1:8787 serves both exact Spanish routes /?notice=room-change&locale=es&edition=e1 and /?notice=garden-chat&locale=es&edition=e1. /mode must report live, operator:false, approvedReceiptHash:null; /check shows real paired statuses but no authorized publication receipt. No visible Publish control; GET only; stop owned reader after use. | ✓ |
| 2 | Demo data — exact fixed Testnet notices and terminal receipt | Later separately approved keyless GET-only preflight: verify the exact confirmed ID at T=6373466, only one successful Manage Data operation whose effective source is the originally approved configured Publisher, and the exact new Making Workshop source bytes. Match both fixed actors to the approved Publisher and independently configured Approved translator; verify both original edition bytes and unchanged Garden Chat source against E22. Check the historical receipt in a separate official GET, never from or drawn into the unprivileged app. For the actual current comparison at N≥T require equal account-response watermarks, a recent close and a still-current pair at each claim, not the historical receipt or root watermark. Inspect actual QR/plain link. If absent stop; no fixture substitution, re-seed, re-fund, permit, signing or replay. | ✓ |
| 3 | Wallet state — N/A | No wallet, extension, operator mode, signer or reset. All five original effects stay terminal HOLD. | ✓ |
| 4 | Browser hygiene — fresh headless recorder | One isolated context with the production viewport, no storage-state file, browser account, extension or cookies. Only allow loopback read routes and exact approved public receipt/ledger references; no browser writes. | ✓ |
| 5 | Desktop hygiene — no native/foreground | No device takeover or foreground capture; no terminal, credential store, private files, notification, account addresses or session details visible. Transaction reference is public; retain only safe receipt/operation fields in any excerpt. | ✓ |
| 6 | Capture toolchain — later recorder gate | See docs/tollgate/2026-12-21-tollgate.md E23. Node, Python, disk and ffmpeg codec/filter probes observed. Recorder row 20 deferred until script approval/scaffold; require its actual browser launch and encoder. Verify pinned isolated Kokoro model/toolchain before a take. No audio or recording yet. | ✓ |
| 7 | Assets — exact originals plus historical receipt QR | Verify E22 originals by SHA and UTC; use safe captions and no logo or music. S9 card: LOCAL prototype; Scan: historical Stellar Testnet receipt (not a repo or app); Stellar Hacks: Full Orbit — one open pool, no separate bounty. Exact QR payload https://horizon-testnet.stellar.org/transactions/f3e8bcb916c72bc96efabee8149cea26729f56c90cdcf5687966d205f20eb84d; the actual receipt URL occupies the recorder outro URL field, not a repo URL. Visibly show full exact hash, provide a four-module quiet zone, and require exact decode from the eventual scaled 1080p final frame; no raw receipt body filmed. | ✓ |

## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---|---|---|---|---|---|---|---|
| S0 | Is this flyer still current? | 8 | showCard title: Locale Latch, fictional library, Stellar Testnet | S0 “You find a…” | recorder | — | Question and fictional/Testnet context readable without audio. | 1 | |
| S1 | The visitor and the flyer | 34 | Real read-only visitor route; frame QR and click its plain-link equivalent; select Making Workshop and show Spanish edition and source comparison area. | S1 “Picture a visitor…” | recorder | — | Actual QR and matching notice/locale/edition route, actual selected workshop and Garden Chat, Stellar Testnet, no Publish button. | 3 | |
| S2 | Before: both editions were current | 30 | Original 01-before.png on historical evidence canvas, 2026-12-21 22:09:39.445 UTC and N=6373464; hold both cards then bring exact source/status lines into focus. | S2 “This is the…” | recorder | — | Both names, Current edition, matching Room 2 and common N legible. No hover, animation or click on historical controls. | 2 | |
| S3 | After: only Making Workshop changed | 40 | Historical E22 event reference: prior click 22:09:39.595 UTC, confirmed dialog .624, one local POST .628; cut to 02-after.png at 22:09:51.499 UTC. Focus target, control and original proof labels; add distinct editorial full receipt ID derived from verified href and sanitized E22 receipt, never painted onto original pixels. No reenactment. | S3 “Now look at…” | recorder | — | Actual after image displays Source changed and Room 4/Room 2 contrast, Garden Chat Current and shared N=6373466. Original link and T=6373466 visible; separate labeled full ID agrees with verified href. Check exact voice/motion sync. | 2 | |
| S4 | What the visitor can check now | 29 | Actual isolated keyless app: Check now, select Garden Chat, wait for both current statuses. Show only what it serves; it intentionally displays no historical receipt or link. After the status lines, hard cut to a visibly separate Historical Testnet evidence card carrying verified canonical HTTPS reference and editorial hash from the original E22 proof and separate public GET. No account detail/raw receipt. | S4 “Back in the…” | recorder | — | At each spoken status cue, both real cards are concurrently visible, fresh, correct at the same N≥6373466 and show the unchanged control. Allow the normal eight-second refresh and Checking; never retain a prior view as current, pause/override the app, or speak a positive claim while stale/checking. Fit verified frames to measured narration; S4.5–6 refer to the separately labeled archival card, not an app link. Retake read-only or stop. | 3 | |
| S5 | Receipt is not a current badge | 26 | Actual isolated read-only app: show safe Publisher / Approved translator labels and the same actual ledger and unchanged control. In a separately labeled historical evidence card, not an app overlay or app link, show confirmed T and verified effective source from the sanitized exact original operation. No account screen, addresses, raw body or artificial expiry. | S5 “The configured publisher…” | recorder | — | Distinct fixed actors supported by real labels, actual same fresh N and unchanged control at the spoken cues, exact previously confirmed T only for historical proof; wait through auto refresh or retake/stop, never freeze old green. Printed paper, translation accuracy and actual room caveats visible. | 2 | |
| S9 | Scan the historical Testnet receipt | 13 | showCard outro with exact HTTPS receipt URL https://horizon-testnet.stellar.org/transactions/f3e8bcb916c72bc96efabee8149cea26729f56c90cdcf5687966d205f20eb84d as the recorder URL field; display LOCAL prototype; Scan: historical Stellar Testnet receipt (not a repo or app); Stellar Hacks: Full Orbit — one open pool, no separate bounty; and full hash with a deliberate readable wrap if needed. | S9 “Check the flyer…” | recorder | — | QR decodes from a scaled 1080p final frame to that exact canonical receipt URL; clean four-module quiet zone; hash and label legible, no horizontal clip, no Horizon raw body or repo/app/publication suggestion. | 1 | |

## 4 — Narration script

**S0** · words: 19 · planned: 8s @ ~2.4 w/s · tone: direct · gloss: Locale Latch → loh-KAL latch
1. You find a translated workshop flyer, but did its room change?
2. Locale Latch checks the edition before you go.

**S1** · words: 72 · planned: 34s @ ~2.4 w/s · tone: visitor first · gloss: QR → cue are; Stellar → STELL-er
1. Picture a visitor holding the Spanish flyer for a fictional library workshop.
2. The flyer mentions Room Two, and its code still opens the same edition.
3. Use the matching link to follow that exact edition in this local view.
4. The workshop remains selected, and Garden Chat is visible beneath it.
5. No wallet or editor account is needed to check a flyer.
6. What matters is whether this edition still follows the library's published notice.

**S2** · words: 66 · planned: 30s @ ~2.4 w/s · tone: measured history · gloss: Testnet → test-net
1. This is the actual earlier Testnet screen, saved before the approved update.
2. Both flyers say Current edition at the same observed ledger.
3. For Making Workshop, the Spanish edition was based on the Room Two notice.
4. The publisher's observed source also said Room Two at that point.
5. The Garden Chat edition matched its own separate source as well.
6. Keep that second card in view as a comparison.

**S3** · words: 90 · planned: 40s @ ~2.4 w/s · tone: deliberate, let the labels register · gloss: ledger → LEJ-er
1. Now look at the saved result of the original Testnet update.
2. The publisher changed one source notice with one approved operation.
3. No transaction is being sent while we watch these images.
4. Making Workshop now says Source changed, and the published notice says Room Four.
5. The Spanish edition still points to the earlier Room Two source.
6. Garden Chat still says Current edition, on the very same ledger.
7. That second result matters because an unrelated edition should not become stale.
8. The receipt links to the one confirmed update that these records reflect.

**S4** · words: 62 · planned: 29s @ ~2.4 w/s · tone: match pointer and speech · gloss: Stellar Testnet → STELL-er test-net
1. Back in the read-only visitor view, we check both notices again.
2. Now select Garden Chat, without changing what the publisher recorded.
3. It is current while the workshop still shows a changed source.
4. Both observed results carry the same fresh ledger number.
5. Separately, this historical evidence card identifies the original verified update.
6. The visitor did not need a wallet for that current check.

**S5** · words: 59 · planned: 26s @ ~2.4 w/s · tone: matter-of-fact · gloss: Testnet → test-net
1. The configured publisher supplies the source; the separately approved translator supplies the edition.
2. We match that publisher to the successful operation in the historical receipt.
3. The notices share one fresh ledger, and Garden Chat still matches.
4. An expired observation cannot stay current just because its receipt survives.
5. It does not verify printed paper, translation accuracy, or the actual room.

**S9** · words: 30 · planned: 13s @ ~2.4 w/s · tone: restrained closing · gloss: Locale Latch → loh-KAL latch
1. Check the flyer before you go.
2. Scan this code to verify the historical receipt and its single successful operation.
3. That proof is separate from a current observation in the app.

## 5 — Assembly plan

Order: S0 title → S1 → S2 → S3 → S4 → S5 → S9 outro. Hard cuts. S2/S3 show unmodified prior technical stills on a labeled historical canvas, not moving footage of the write. Use planned pan/zoom only on the original images; no click animation, recreated badge or misleading cuts. S4/S5 alternate actual isolated visitor UI with clearly separate editorial Historical Testnet evidence cards on hard cuts. The unprivileged app does not display a receipt or link, and no card is part of that UI. Require valid true paired frames at the measured app-status cues through its normal eight-second refresh. S9 encodes the exact canonical public historical receipt, not the app or repo; before final QC decode an actual scaled 1080p export frame, with quiet zone and label/hash readability. Captions: on, sentence-timed (compose), high contrast under the framed footage. Music: off. Finish: finish.py, −14 LUFS. Export: 1080p H.264, exports/demo-final.mp4. Mechanics: references/demo-stack.md. Validate motion against measured audio sentence starts; do not rely on rough run-sheet times to prove synchronization.

## 6 — QC record

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | | | |
| text legible at 1080p | | | |
| captions present + synced | | | |
| no capture yellow border | | | N/A unless a gfxcapture scene exists |
| no secret / no address that shouldn't be on screen | | | |
| per-scene duration within budget | | | |
| total duration within ±10% | | | |
| audio present, loudness sane | | | |
| pointer visible at every click | | | |
| title and captions clear of the product | | | |
| narration matches the recorded result | | | |
| page errors reviewed (each listed with a verdict) | | | |

## 7 — Publish block

| field | value |
|---|---|
| Upload target + account | GitHub Release via hub only — no verified account or public repo; manual gate parked |
| Title | Locale Latch: did the source notice change? — Stellar Hacks: Full Orbit |
| Description | A fictional library visitor checks a Spanish workshop flyer. An earlier verified Stellar Testnet update changed the Making Workshop source while Garden Chat stayed current. The demo distinguishes that historical receipt from a read-only current observation. One open pool, no separate bounty. Receipt: https://horizon-testnet.stellar.org/transactions/f3e8bcb916c72bc96efabee8149cea26729f56c90cdcf5687966d205f20eb84d. Local prototype, not a deployed service, submitted entry or public repository. Sample notices and synthetic narration (Kokoro ONNX af_heart); no sped-up footage. Music attribution: none (no music). |
| Tags | Locale Latch, Stellar Testnet, translated editions, public-good tooling, Stellar Hacks Full Orbit |
| Disclosures | Fictional library and sample notices; exact earlier historical stills separately labeled from present read-only checks; synthetic voice: Kokoro ONNX af_heart; sped-up footage: none; music: none |
| Visibility | LOCAL only now; release visibility manual and unverified |
| URL | TBD |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

## 8 — Status ledger

| date | event | by |
|---|---|---|
| 2026-12-21 | scripted | demo-studio INLINE |
| 2026-12-21 | approved | Independent review of E24 wording only (9d40d62fc740ee034d043b8814764b94ecb18581; superseded below) |
| 2026-12-21 | superseded-edit (separate isolated visitor UI and editorial historical receipt; fresh approval required) | demo-studio INLINE |
| 2026-12-21 | approved | Hub independent Stage 1 review E25 exact 1b718ad4bd64cede3db2b90299be8a3fa5f590cc / SHA f9e1ab7d065da8f85df065850dd60401577dfc716806c3f3a6350f40d47b9532 (script/storyboard only) |
| 2026-12-21 | pre-flight verified | demo-studio INLINE — actual keyless modes/observations and separate public archive; fresh same-cloud recorder tools |
