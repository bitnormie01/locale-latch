# Locale Latch — current-release design record (RETROSPECTIVE)

**DO NOT DISPATCH**: these are retrospective, unapproved verification artifacts, not a new approved build/Idea Forge/Architect baton. Current Step 1 remains blocked pending proper stage review. Historical archive plans and manifest are not dispatch inputs.

Base: `45bdc0e7ed7b4591b78bbb237ef174dc74745f2b`. Prepared 2026-12-23 from public release tree, not historical design approval. Existing code is not changed.
## Problem and goal
Publisher and translator use separate Stellar Testnet accounts to publish notices and translations, and a QR reader checks whether a distributed flyer still matches the latest edition and source.
## Scope and architecture
Record encoding src/records.ts: ll2:s:<notice>:<nn>, ll2:t:<notice>:<lang>:h and chunk entries, SHA-256, 64-byte chunks with max 1,024 bytes. src/horizon.ts requires same fresh ledger for both accounts. src/links.ts parses hash-only QR routing; src/guard.ts expires stale answer; src/ledger.ts handles role writes through explicit signer; src/freighter.ts enforces Testnet; src/story.ts prepares synthetic sample; web/app.ts static UI.
Single static browser app + CLI where present, public Horizon dependency. No proprietary account backend.
## Data flow and error boundaries
sample.json; live checks Making Workshop source-changed and Garden Chat current on same ledger 6400363; four recorded transactions confirmed.
Account ownership is trust root, not directory identity. Real Freighter extension untested; adapter test double tested. A forged flyer using different attacker-owned accounts can say Current. Text public; synthetic data only. Practice keys unencrypted and throwaway. Testnet sign/fund only with separate consent; this review did not write.
## Design decisions
Choose this documented existing architecture instead of inventing a contract; actual code and README are the evidence. Earlier prototype and present release differ, so old plan tasks must not be replayed. Current public source and read-only verification only. Keep operational writes, wallets, faucet and submission gates outside this repair.
## Acceptance
Install lockfile, compile/build, run offline unit tests, and perform existing read-only verification. Browser status separately reported; no inferred CI, deployment or original TDD approval. An independent review of current documentation is required before dispatching any new build task. No historical review assertion added.
