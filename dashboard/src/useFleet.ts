/** The coordinator's list as the dashboard serves it, for the Machines page and the job schedule. */
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/base/toast/toast";
import type { Listen, View } from "../../fleet/view.ts";

export type Fleet = View & { listen: Listen; port: number; addresses: { private: string[]; home: string[] }; problem: string | null };
export type Act = (what: string, body: object) => Promise<boolean>;

/** What the page shows is read again every few seconds, as machines come and go on their own. */
export function useFleet() {
  const [fleet, setFleet] = useState<Fleet | null>(null), [off, setOff] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch("/collected/fleet");
      if (r.status === 401) return location.reload();
      if (!r.ok) return setOff(r.status === 404 ? "Machines need the dashboard started with npm start" : `The dashboard answered ${r.status}`);
      setFleet((await r.json()) as Fleet); setOff("");
    } catch { setOff("The dashboard cannot be reached"); }
  }, []);
  useEffect(() => { void load(); const t = setInterval(() => void load(), 3000); return () => clearInterval(t); }, [load]);
  const post = async (what: string, body: object) => {
    const r = await fetch(`/collected/fleet/${what}`, { method: "POST", headers: { "content-type": "application/json", "x-gada": "1" }, body: JSON.stringify(body) }).catch(() => null);
    const got = await r?.json().catch(() => null);
    if (!r?.ok) { toast(got?.why ?? got?.detail?.why ?? "The change did not reach the computer", { status: "error" }); return null; }
    if (got.machines) setFleet(got as Fleet);
    return got;
  };
  const act: Act = async (what, body) => !!(await post(what, body));
  return { fleet, off, act, post };
}
