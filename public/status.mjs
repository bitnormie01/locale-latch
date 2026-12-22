/**
 * Holds the one observation allowed on screen. It disappears when its ledger
 * goes stale, and a slow or superseded response can never bring it back.
 */
export function createGuard(clock) {
  let generation = 0;
  let pending = null;
  let value = null;
  let until = 0;

  function invalidate() {
    generation++;
    pending = null;
    value = null;
    until = 0;
  }
  /** Start a request. The current observation stays visible until it expires. */
  function begin() {
    generation++;
    pending = { id: generation, start: clock() };
    return pending;
  }
  /** Lifetime is counted from when the request started, not when it returned. */
  function accept(ticket, result) {
    if (ticket !== pending || ticket.id !== generation || !Number.isFinite(result.ttlMs)) return false;
    pending = null;
    const now = clock();
    const remaining = result.ttlMs - (now - ticket.start);
    if (remaining <= 0) return false;
    value = result;
    until = now + remaining;
    return true;
  }
  function current() {
    if (clock() >= until) value = null;
    return value;
  }
  return { begin, accept, current, invalidate };
}
