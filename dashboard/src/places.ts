/** What the server and the Map tab both know of a nearby place. */
import type { Place } from "../../backend/src/shared/feed.ts";

/** `into`: the key of the place it was merged into. */
export type Row = Place & { edited?: boolean; into?: string };
export const keyOf = (p: Pick<Place, "source" | "source_id">) => `${p.source}:${p.source_id}`;
