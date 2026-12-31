// What a module says when something went wrong: one shape for every module and every version of it.
// It may hold post text and phone numbers, so it is shown to the owner only and never stored in the repository.
export interface Detail {
  module: string; version: string;
  step: string;                                            // what it was doing
  input: Record<string, unknown>;                          // what it was given
  tried: { what: string; result: string }[];               // what it did, in order, and what came of it
  why: string;                                             // why it stopped, in a sentence
  time: string;                                            // ISO
  raw?: string;                                            // the error as the program gave it
}
/** A module that can explain itself calls this for each thing it tries. */
export type Note = (what: string, result: string) => void;

export const rawError = (e: unknown): string => {
  if (!(e instanceof Error)) return String(e);
  return [e.stack ?? e.message, e.cause === undefined ? '' : `Cause: ${rawError(e.cause)}`].filter(Boolean).join('\n');
};
/** Logins never belong in a log, whatever a program puts in its error. */
const covered = (s: string) => s
  .replace(/\b(c_user|xs|datr|sb|fr|presence|gada_session)=[^;\s"']+/gi, '$1=[covered]')
  .replace(/\b(authorization|cookie|password|passwd|token|secret|api[_-]?key)("?\s*[:=]\s*"?)(bearer\s+)?[^\s"',;&]+/gi, '$1$2[covered]');

export const asText = (d: Detail) => covered([
  `${d.module} / ${d.version}`, `Time: ${d.time}`, `Step: ${d.step}`, `Why: ${d.why}`,
  '', 'Given:', ...Object.entries(d.input).map(([k, v]) => `  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`),
  '', 'Tried:', ...(d.tried.length ? d.tried.map((t, i) => `  ${i + 1}. ${t.what}: ${t.result}`) : ['  nothing']),
  ...(d.raw ? ['', 'Error:', d.raw] : []),
].join('\n'));
