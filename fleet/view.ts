/** What the coordinator holds and shows. No computer-only code, so a page can use these types too. */
import type { Report } from "./protocol.ts";
import type { Card, Manual } from "./schedule.ts";

/** Who can reach the coordinator: this computer, a private network too, or the home network. */
export type Listen = "local" | "private" | "home";
export type Machine = { id: string; name: string; os: string; joined: number; seen: number; paused: boolean; job: string | null; /** The coordinator's own computer. */ self?: boolean; buffer?: Report["buffer"] };
export type Job = { id: string; run: string; kind: string; params: Record<string, number>; state: "waiting" | "lent" | "done" | "failed" | "closed"; machine?: string; losses: number; items: number; note?: string; ended?: number };
export type View = {
  now: number;
  machines: (Machine & { online: boolean })[];
  cards: (Card & { open: boolean })[];
  manual: Manual[];
  jobs: Job[];
  total: Record<string, number>;
  kinds: { kind: string; label: string }[];
};
