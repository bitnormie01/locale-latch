<!-- demo-script-schema: v2 -->
# Locale Latch — demo script

## 0 — Production card

| field | value |
|---|---|
| Project | Locale Latch |
| Event | Stellar Hacks: Full Orbit |
| Target length | 1:30 |
| Resolution / fps | 1920×1080 @ 30 |
| Voice | Kokoro ONNX · af_heart |
| Music | off |
| Wallet on camera | N/A · read-only |
| Upload target | Local review only |
| Layout | framed · 1360×765 |
| Assembly | compose |
| Schema | v2 |

## 1 — Story & time budget

Prove: The workshop flyer points readers to a changed room while Garden Chat remains current.
Money shot: scene S2.

| criterion | weight | seconds |
|---|---|---|
| Working product | 30 | 27 |
| Innovation | 25 | 22.5 |
| Market fit | 25 | 22.5 |
| Code quality | 20 | 18 |

## 2 — Pre-flight — set up before recording

| # | item | how to verify | ✓ |
|---|---|---|---|
| 1 | App running | Hosted build, no local server. Open https://bitnormie01.github.io/locale-latch/ and https://github.com/bitnormie01/locale-latch and verify project headings. | ✓ |
| 2 | Demo data | Check the public Testnet example against the README. Confirm the workshop is Out of date and the new notice says Room 4. | ✓ |
| 3 | Wallet state | N/A. Public examples only, no signing or funding. | ✓ |
| 4 | Browser hygiene | New headless context at 1360×765, no login, storage state or extensions. | ✓ |
| 5 | Desktop hygiene | No desktop capture. Check the viewport for private data and notifications. | ✓ |
| 6 | Capture toolchain | See the session card below. Require row 20 before capture. | ✓ |
| 7 | Assets | Text title “Locale Latch”, Full Orbit outro and QR for https://github.com/bitnormie01/locale-latch. No logo or music. | ✓ |

Session card · 2026-12-24 · Step 2.5. Rows 9, 11, 16 and 19 passed with Node 22.21, npm 10.9, Python 3.13, over 35 GiB free and FFmpeg 8.1.1 with libx264, AAC and subtitles. Rows 5, 6, 8, 10, 12 and 13 are inapplicable for local headless capture with Kokoro. Row 20 subsequently passed with Chromium 161.0.8219.4 and Playwright FFmpeg.

## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---|---|---|---|---|---|---|---|
| S0 | Locale Latch | 6.5 | showCard title | S0 The library moved… | recorder | — | Project and claim visible | 3 | 1 |
| S1 | A reader at the door | 18.5 | Open the visitor page and locate the two existing flyer links | S1 Imagine arriving with… | recorder | — | Making Workshop and Garden Chat available | 3 | 1 |
| S2 | The workshop moved | 25.5 | Open the existing Making Workshop flyer and inspect the current source text | S2 Here is the… | recorder | — | the workshop is Out of date and the new notice says Room 4 | 3 | 1 |
| S3 | Compare a current flyer | 19.5 | Return to the samples and open Garden Chat | S3 Now open the… | recorder | — | Garden Chat reads Current | 3 | 1 |
| S4 | What current means | 12.5 | Show visitor disclaimer and publisher and translator account labels | S4 Current tells you… | recorder | — | Scope disclaimer visible | 3 | 1 |
| S5 | Try it yourself | 5.6 | showCard outro | S5 Scan for the… | recorder | — | Full Orbit and repository QR visible | 3 | 1 |

## 4 — Narration script

**S0** · words: 14 · planned: 5.8s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. The library moved a workshop, but the Spanish flyer is still on the wall.

**S1** · words: 40 · planned: 16.7s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. Imagine arriving with a printed flyer and finding an empty room.
2. The library corrected the original notice yesterday.
3. How would you know whether your translation still matches it?
4. Locale Latch puts a code on the flyer that lets you check.

**S2** · words: 55 · planned: 22.9s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. Here is the visitor view for the sample workshop.
2. The translator published a Spanish edition based on an earlier English notice.
3. The publisher later moved the workshop to room four.
4. The page flags the translation as out of date and shows the revised wording.
5. A reader can see what changed before following the old directions.

**S3** · words: 42 · planned: 17.5s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. Now open the Garden Chat flyer.
2. This translation still points to the current version of its source.
3. The translator recorded a fingerprint of the original text on Stellar Testnet.
4. The reader compares it with the publisher’s latest text to detect a change.

**S4** · words: 27 · planned: 11.2s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. Current tells you which version the translator used.
2. It cannot tell you whether the translation is accurate.
3. You still need to know who published the original notice.

**S5** · words: 12 · planned: 5.0s @ ~2.4 w/s · tone: conversational · gloss: QR → Q R
1. Scan for the sample flyers and check both results in your browser.

## 5 — Assembly plan

Cut directly from the title through S1, S2, S3 and S4 to the S5 repository card. Use compose with high-contrast sentence captions below the footage and a separate SRT. Music off. Normalize to −14 LUFS with finish.py and export 1080p H.264 to exports/demo-final.mp4 per references/demo-stack.md.

## 6 — QC record

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | S2 | pass | Verified against the public sample or linked Testnet evidence |
| text legible at 1080p | S0–S5 | pass | Reviewed scene frames and browser screenshots |
| captions present + synced | S0–S5 | pass | Sentence clips and SRT checked against the script |
| no capture yellow border | S0–S5 | N/A | Browser capture only |
| no secret / no address that shouldn't be on screen | S0–S5 | pass | Public examples and public identifiers only |
| per-scene duration within budget | S0–S5 | pass | Actual seconds in order: 6.6, 18.6, 25.6, 19.6, 12.6, 5.7 |
| total duration within ±10% | S0–S5 | pass | 88.6 seconds |
| audio present, loudness sane | S0–S5 | pass | AAC 48 kHz, -14.6 LUFS |
| pointer visible at every click | S0–S5 | pass | Recorder pointer used for app interactions |
| title and captions clear of the product | S0–S5 | pass | Framed layout |
| narration matches the recorded result | S0–S5 | pass | Claims checked against the captured results |
| page errors reviewed (each listed with a verdict) | S0–S5 | pass | No page errors |

## 7 — Publish block

| field | value |
|---|---|
| Upload target + account | Local only, no upload authorized |
| Title | Locale Latch — The workshop moved |
| Description | The workshop flyer points readers to a changed room while Garden Chat remains current. Try it at https://bitnormie01.github.io/locale-latch/ Source https://github.com/bitnormie01/locale-latch · Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage. Music attribution is inapplicable. |
| Tags | Stellar, Full Orbit, Testnet, Locale Latch |
| Disclosures | Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage |
| Visibility | unlisted |
| URL | TBD |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

## 8 — Status ledger

| date | event | by |
|---|---|---|
| 2026-12-24 | scripted | demo-studio |
| 2026-12-24 | approved | Project owner in chat, including Kokoro af_heart |
| 2026-12-24 | pre-flight verified | Demo Studio, six headless scene checks passed |
| 2026-12-24 | narrated (kokoro-onnx full, af_heart) | Demo Studio |
| 2026-12-24 | recorded (6/6 scenes) | Demo Studio |
| 2026-12-24 | assembled | Demo Studio |
| 2026-12-24 | finished (I=-14.6 LUFS) | Demo Studio |
| 2026-12-24 | rehearsed (silent preview) | Demo Studio |
| 2026-12-24 | QC passed [residuals:  human watch and listening pending] | Demo Studio |
