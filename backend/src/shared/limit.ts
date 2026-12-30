// Request limit: slows anyone collecting phone numbers in bulk. Counts are kept in memory, for one server only.
export interface Limit { minute: number; day: number }

export function createLimiter(now = () => Date.now()) {
  const seen = new Map<string, { until: number; count: number }>();
  const window = (key: string, span: number) => {
    let w = seen.get(key);
    if (!w || w.until <= now()) seen.set(key, w = { until: now() + span, count: 0 });
    return w;
  };
  /** Seconds to wait, or 0 to go ahead. */
  function check(who: string, limit: Limit) {
    if (seen.size > 100_000) for (const [key, w] of seen) if (w.until <= now()) seen.delete(key);
    for (const [name, span] of [['minute', 60_000], ['day', 86_400_000]] as const) {
      const w = window(`${who} ${name}`, span);
      if (++w.count > limit[name]) return Math.ceil((w.until - now()) / 1000);
    }
    return 0;
  }
  /** The same, without counting this time. */
  check.waiting = (who: string, limit: Limit) => {
    for (const name of ['minute', 'day'] as const) {
      const w = seen.get(`${who} ${name}`);
      if (w && w.until > now() && w.count >= limit[name]) return Math.ceil((w.until - now()) / 1000);
    }
    return 0;
  };
  return check;
}
