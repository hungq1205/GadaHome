// The owner's places as files, for the Locator: what was read out of their list, what they changed by hand, and Google's
// answers for addresses asked before. They are real places, so the files stay outside the repository.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** An address with its point, and what is there when it has a name. `sure`: put there or corrected by the owner. */
export interface KnownPlace { id?: string; name?: string; address: string | null; lat: number; lon: number; reviews?: number; sure?: boolean }
/** What Google Maps answered for an address asked before. */
export interface Answer { asked: string; district: string; name: string; address: string; lat: number; lon: number }
export interface Known { addresses?: KnownPlace[]; answers?: Answer[] }

export const KNOWN_FILES = { addresses: 'addresses.json', edits: 'edits.json', answers: 'google.json' };
/** `places` in the folder of the collected posts: GADA_COLLECTED, or `collected` beside the repository. */
const FOLDER = join(process.env.GADA_COLLECTED ?? fileURLToPath(new URL('../../../../collected', import.meta.url)), 'places');

type Place = { source: string; source_id: string; name: string; address?: string | null; lat: number; lon: number };
type Edits = { changes: Record<string, Partial<Place> & { was: Place; into?: string | null }>; added: Place[] };

/** A file that is not there holds nothing. */
export function readKnown(folder = FOLDER): Required<Known> {
  const read = <T>(file: string, none: T): T => (existsSync(join(folder, file)) ? (JSON.parse(readFileSync(join(folder, file), 'utf8')) as T) : none);
  const { changes, added } = read<Edits>(KNOWN_FILES.edits, { changes: {}, added: [] });
  // what the owner added or corrected by hand stands in place of what was read
  const mine = [...added, ...Object.values(changes).map(({ was, into: _, ...c }) => ({ ...was, ...c }))]
    .map(p => ({ id: `${p.source}:${p.source_id}`, name: p.name, address: p.address ?? '', lat: p.lat, lon: p.lon, sure: true }));
  const changed = new Set<string | undefined>(mine.map(p => p.id));
  return { addresses: [...read<KnownPlace[]>(KNOWN_FILES.addresses, []).filter(k => !changed.has(k.id)), ...mine], answers: read<Answer[]>(KNOWN_FILES.answers, []) };
}
