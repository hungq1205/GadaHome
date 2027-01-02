/** Every error in the dashboard keeps what led to it, in the shape every module uses, and opens it from a Details button. */
import { asText, type Detail, rawError } from "../../backend/src/shared/detail.ts";
import { change, db } from "./data.ts";

export { asText, type Detail, rawError };
export const detail = (module: string, version: string, step: string, why: string, more: Partial<Detail> = {}): Detail => ({ module, version, step, why, input: {}, tried: [], time: new Date().toISOString(), ...more });
export const showDetail = (d: Detail | null) => change(() => { db.shown = d; });

/** What the local server answered, or the detail of why there is no answer. */
export async function ask<T>(url: string, what: Detail): Promise<{ ok: T; detail?: undefined } | { ok?: undefined; detail: Detail; status: number }> {
  let status = 0;
  try {
    const r = await fetch(url);
    status = r.status;
    // the sign-in has ended: only the sign-in page can help
    if (status === 401 && typeof location !== "undefined") location.reload();
    const body = r.headers.get("content-type")?.includes("json") ? ((await r.json()) as T & { detail?: Detail }) : null;
    if (r.ok && body) return { ok: body };
    const why = status === 401 ? "The sign-in has ended. Reload the page and sign in again" : `The dashboard's server answered ${status}`;
    return { status, detail: body?.detail ?? { ...what, why, tried: [{ what: url.split("?")[0], result: `HTTP ${status}` }] } };
  } catch (e) {
    return { status, detail: { ...what, why: "The dashboard's server did not answer", tried: [{ what: url.split("?")[0], result: "no answer" }], raw: rawError(e) } };
  }
}
