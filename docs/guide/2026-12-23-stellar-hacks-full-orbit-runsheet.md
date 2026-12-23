# Recovery runsheet — Locale Latch

**DO NOT DISPATCH**: these are retrospective, unapproved verification artifacts, not a new approved build/Idea Forge/Architect baton. Current Step 1 remains blocked pending proper stage review. Historical archive plans and manifest are not dispatch inputs.

Date 2026-12-23, source base 45bdc0e7ed7b4591b78bbb237ef174dc74745f2b. Existing public release, not a reopened autopilot campaign.
| Stage | Status | Evidence |
|---|---|---|
| 0a | partial historical public pack recovered | docs/resources/2026-12-16-stellar-hacks-full-orbit/ |
| 0 | original brief restored; current release distinction | docs/idea-forge/ |
| 1 | current retrospective design and validation plans, independent review pending | docs/superpowers/ |
| 2 | current offline build, typecheck, 12/12 tests and keyless live verifier PASS | current commands below |
| 2.5 | existing tracked MP4 metadata verified, no new video approval | docs/demo/ |
| 3 | historical proof readback PASS; no current deploy, wallet, submission or new upload | docs/gates/ |
## Current command receipts
npm ci with workspace-local cache; npm run check; npm run build; npm test; npm run verify — all exit 0. npm run test:browser with CHROMIUM_EXECUTABLE=/usr/bin/chromium reported all three scenarios failed and did not exit; interrupted the hanging run. Exact failure cause not certified; no workaround attempted.
## Provenance and limitations
Original local source archive commit 0f035e79398f4898825877618a17c1dd6fa1fea7 preserved selected public-safe artifacts; current release is a later rewrite. Historical copies are not current execution instructions.
Skipped private portfolio list, user-specific consents, machine details, identity, original gate ledger and unreviewed archive content; no secrets or private links in this patch. No original complete campaign asserted.
## Recovered artifacts
- `docs/idea-forge/2026-12-21-locale-latch-brief.md`; source SHA-256 `4d7b9f71b7d7921f3e0d15b4a6bc06756515f49ae4619c3e55568746651e6031`; restored SHA-256 `4d7b9f71b7d7921f3e0d15b4a6bc06756515f49ae4619c3e55568746651e6031`.
- `docs/superpowers/specs/2026-12-21-locale-latch-design.md`; source SHA-256 `5c849c43af6c93d6117d22d376818a2445d95e9150589e27aa4763097da6f197`; restored SHA-256 `5c849c43af6c93d6117d22d376818a2445d95e9150589e27aa4763097da6f197`.
- `docs/superpowers/history/2026-12-21/plans/2026-12-21-locale-latch.md` (derivative: machine-specific local paths redacted); source SHA-256 `a2209732fa268e04b101a67dba6ba3c1a69ddc1304e987480d8827314497c5fd`; restored SHA-256 `64bc6bab42b0d9707776d59903d9c61ae91d967cd9d202cec2ce8a426ebc7175`.
- `docs/demo/2026-12-21-demo-script.md`; source SHA-256 `5af80503164906e633e36052250ee2546358dece66c5c8d3af50e46a0b3aee67`; restored SHA-256 `5af80503164906e633e36052250ee2546358dece66c5c8d3af50e46a0b3aee67`.
- `docs/demo/2026-12-21-demo-storyboard.md`; source SHA-256 `1dc1cdc6f35b3905419b69470373a59ef06943e77beb88be7d6d6c3844acc1e7`; restored SHA-256 `1dc1cdc6f35b3905419b69470373a59ef06943e77beb88be7d6d6c3844acc1e7`.
- `docs/superpowers/history/2026-12-21/manifest.json`; source SHA-256 `6aee4811e1f9df6f1396c5e744afd7f1963abc36a2f0206518ed946e1c3c6917`. Historical manifest is not runnable against current tree.
