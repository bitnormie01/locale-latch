# core verification plan — RETROSPECTIVE

**DO NOT DISPATCH**: these are retrospective, unapproved verification artifacts, not a new approved build/Idea Forge/Architect baton. Current Step 1 remains blocked pending proper stage review. Historical archive plans and manifest are not dispatch inputs.

**Goal:** Verify current core source and offline tests.
**Architecture:** Current static release; check only existing committed code. No historical red-to-green claim.
**Tech Stack:** Node.js ≥22.12; npm; TypeScript 5.9.3; Stellar SDK 17.4.0; Freighter API 6.0.2 (deprecated npm warning); qrcode 1.5.4; esbuild 0.28.2; Playwright 1.60.0.
**Source spec:** docs/superpowers/specs/2026-12-23-locale-latch-current-release-design.md
---
### Task 1: Verify current core source and offline tests

**Files:**
- Test: `tests/records.test.ts`
- Test: `tests/ledger.test.ts`
- Test: `tests/web.test.ts`
- Test: `tests/fake-ledger.ts`
- Test: `src/freighter.ts`
- Test: `src/guard.ts`
- Test: `src/horizon.ts`
- Test: `src/ledger.ts`
- Test: `src/links.ts`
- Test: `src/records.ts`
- Test: `src/story.ts`

**Effort:** medium

**Provides:**
**Requires:**

- [ ] **Step 1: Verify base.** Ensure the current release and installed locked dependencies match the design record; inspect existing files without edits.
- [ ] **Step 2: Recheck the existing subsystem.** If the gate fails, report actual failure; do not guess an earlier approval or bypass safety.

- [ ] **Step 3: Run current acceptance gate**
      Run: `npm test && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 4: Commit (kernel-performed — no agent runs this)**
      Verification only; no tracked product change expected (allow_empty). The kernel rechecks the declared scope. Do not fabricate a historical task commit.
      Message: `docs: verify locale-latch core current release`
