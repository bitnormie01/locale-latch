/** The two Testnet accounts a reader trusts. Public keys only. */
export type Pins = { publisher: string; translator: string };

/** A published pair of accounts plus the transactions that wrote their data entries. */
export type Deployment = Pins & {
  transactions: {
    publisher: string;
    translator: string;
    /** The latest room-change publication, or null if none has been made. */
    roomChange: string | null;
  };
};

/** Account data of both pinned accounts, observed at one shared ledger. */
export type Snapshot = {
  ledger: number;
  closeMs: number;
  expiresMs: number;
  source: Record<string, string>;
  edition: Record<string, string>;
};
