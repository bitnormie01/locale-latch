/**
 * Holds the one observation allowed on screen. It disappears when it goes
 * stale, and a slow or superseded response can never bring it back.
 */
export function createGuard(clock: () => number) {
  let generation = 0;
  let pending: { id: number; start: number } | null = null;
  let value: unknown = null;
  let until = 0;
  return {
    /** Start a request. The current observation stays visible until it expires. */
    begin() {
      pending = { id: ++generation, start: clock() };
      return pending;
    },
    /** Lifetime is counted from when the request started, not when it returned. */
    accept(ticket: { id: number; start: number }, result: { ttlMs: number }): boolean {
      if (ticket !== pending || ticket.id !== generation || !Number.isFinite(result.ttlMs)) return false;
      pending = null;
      const now = clock();
      const remaining = result.ttlMs - (now - ticket.start);
      if (remaining <= 0) return false;
      value = result;
      until = now + remaining;
      return true;
    },
    current(): unknown {
      if (clock() >= until) value = null;
      return value;
    },
  };
}
