/** When work runs: cards that repeat on some days, and "run now" for some hours. All times are Hanoi's. */
export type Card = { id: string; /** 0 is Sunday. The day the card starts on. */ days: number[]; /** "HH:MM". */ start: string; /** At or before the start means the next day. */ end: string; kind: string; on: boolean; /** Only the machines linked to these accounts. None: all machines. */ accounts?: number[] };
export type Manual = { id: string; kind: string; from: number; until: number; accounts?: number[] };
/** A time work is open. `run` names this one opening, so its jobs are made once. */
export type Window = { run: string; kind: string; until: number; accounts?: number[] };

const HANOI = 7 * 3600_000, DAY = 86400_000;
export const minutes = (time: string) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

export function openWindows(cards: Card[], manual: Manual[], now: number): Window[] {
  const open: Window[] = [];
  const midnight = Math.floor((now + HANOI) / DAY) * DAY - HANOI;
  for (const card of cards) {
    const from = minutes(card.start), to = minutes(card.end);
    if (!card.on || from === null || to === null) continue;
    // an opening that began yesterday may still be open
    for (const day of [midnight - DAY, midnight]) {
      const start = day + from * 60_000, until = day + (to <= from ? to + 24 * 60 : to) * 60_000;
      const date = new Date(day + HANOI);
      if (card.days.includes(date.getUTCDay()) && now >= start && now < until) open.push({ run: `card:${card.id}:${date.toISOString().slice(0, 10)}`, kind: card.kind, until, accounts: card.accounts });
    }
  }
  for (const m of manual) if (now >= m.from && now < m.until) open.push({ run: `now:${m.id}`, kind: m.kind, until: m.until, accounts: m.accounts });
  return open;
}
