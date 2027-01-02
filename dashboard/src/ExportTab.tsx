import { useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { db } from "./data";
import { ExportForm } from "./ExportPosts";
import { websiteHomes } from "./export";
import { ask, detail, rawError } from "./errors";
import { Hint } from "./marks";
import { problem } from "./problem";
import { Head, Panel, Shell } from "./ui";
import { ago } from "./when";

type Written = { homes: number; at: number | null; file: string; rejected: { home: string; why: string }[]; places: number };
const what = () => detail("Exporter", "Website files", "Writing the files", "");

/** The page that sends the homes on: the website's files, and a file to download. */
export function ExportTab() {
  const [last, setLast] = useState<Written | null>(null), [busy, setBusy] = useState(false);
  const homes = db.real ? websiteHomes(db.posts, db.blocked) : [];
  useEffect(() => { if (db.real) void ask<Written>("/collected/website", what()).then((r) => r.ok && setLast(r.ok)); }, []);
  const update = async () => {
    setBusy(true);
    try {
      const r = await fetch("/collected/website", { method: "POST", headers: { "content-type": "application/json", "x-gada": "1" }, body: JSON.stringify({ homes }) });
      const body = await r.json() as Written & { detail?: ReturnType<typeof what> };
      if (!r.ok) problem("The website files were not written", body.detail ?? { ...what(), why: `The dashboard's server answered ${r.status}` });
      else {
        setLast(body);
        toast(`${body.homes.toLocaleString("en")} homes${body.places ? ` and ${body.places.toLocaleString("en")} places` : ""} written`, { status: "success" });
        if (body.rejected.length) problem(`${body.rejected.length} homes left out`, { ...what(), why: body.rejected[0].why, tried: body.rejected.slice(0, 50).map((x) => ({ what: x.home, result: x.why })) });
      }
    } catch (e) { problem("The website files were not written", { ...what(), why: "The dashboard's server did not answer", raw: rawError(e) }); }
    setBusy(false);
  };
  return (
    <>
      <Head title="Export" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Shell title="Website" side={last?.at ? <Hint label={`${last.homes.toLocaleString("en")} homes in ${last.file}`}><span className="text-body-regular text-text-secondary tabular-nums">{ago(last.at, Date.now())}</span></Hint> : undefined}>
          <Panel className="flex items-center justify-between gap-3 p-4">
            <p className="text-title-1-medium text-text-primary tabular-nums">{homes.length.toLocaleString("en")} <span className="text-body-regular text-text-secondary">homes{last?.places ? ` · ${last.places.toLocaleString("en")} places` : ""}</span></p>
            <Button size="small" onClick={update} disabled={!db.real || busy}>Update</Button>
          </Panel>
        </Shell>
        <Shell title="Download">
          <Panel className="p-4"><ExportForm posts={db.posts} ids={null} /></Panel>
        </Shell>
      </div>
    </>
  );
}
