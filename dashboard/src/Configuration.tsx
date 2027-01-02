import { useEffect, useRef, useState } from "react";
import { RiAddLine, RiArrowRightSLine, RiCloseLine, RiDeleteBinLine, RiFolderAddLine, RiFolderFill, RiFolderOpenFill, RiPencilLine, RiPauseCircleFill, RiPauseLine, RiPlayLine, RiDownloadCloud2Line, RiCloudOffLine, RiErrorWarningFill, RiForbidLine, RiRefreshLine, RiEyeLine, RiEyeOffLine, RiLoader4Line } from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Button } from "@/components/base/buttons/button";
import { Tick } from "./Tick";
import { InputBase, TextField } from "@/components/base/input/input";
import { NumberField } from "@/components/base/number-field/number-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { accountProblem, addFolder, age, between, change, collected, db, type Folder, type Group, type GroupInput, groupProblem, heldBack, linkMachine, liveGroups, lookUp, readLines, removeAccount, saveAccount, saveGroup, slugOf, removeFolder, type RowRef, undoable } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { showDetail } from "./errors";
import { Hint } from "./marks";
import { fieldClass } from "./Detail";
import { loadCollected } from "./collected";
import { Program, useProgramStates } from "./Programs";
import { problem } from "./problem";
import { canChoose, choose, chosen, missing, MODULES } from "./modules";
import { Head, Panel, Seg, Shell } from "./ui";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** Makes the change and offers to take it back. */
function act(msg: string, f: () => void) {
  let undo = () => {};
  change(() => { undo = undoable(f); });
  toast(msg, { status: "success", actions: [{ label: "Undo", onClick: () => change(undo) }] });
}
const accountName = (id: number | null) => db.accounts.find((a) => a.id === id)?.name ?? "No account";

const IconButton = ({ label, icon: Icon, onClick, className }: { label: string; icon: typeof RiAddLine; onClick: () => void; className?: string }) => (
  <Hint label={label} className={className}><button type="button" aria-label={label} onClick={onClick} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground-icon-tertiary outline-none hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><Icon className="size-4.5" aria-hidden /></button></Hint>
);
function AccountSelect({ label, value, onPick, placeholder, className }: { label: string; value: number | null; onPick: (id: number) => void; placeholder?: string; className?: string }) {
  return (
    <Select aria-label={label} className={className} selectedKey={value === null ? null : String(value)} placeholder={placeholder ?? "No account"} onSelectionChange={(k) => { if (k !== null) onPick(+k); }}>
      {db.accounts.map((a) => <SelectItem key={a.id} id={String(a.id)}>{a.name}</SelectItem>)}
    </Select>
  );
}
function Rename({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const [text, setText] = useState(name), ref = useRef<HTMLSpanElement>(null), done = useRef(false);
  useEffect(() => { ref.current?.querySelector("input")?.select(); }, []);
  const end = (v: string | null) => { if (!done.current) { done.current = true; onDone(v?.trim() || null); } };
  return <span ref={ref} className="min-w-0 flex-1"><TextField aria-label="Name" size="small" className="w-full max-w-72" fieldClassName={fieldClass} value={text} onChange={setText} onBlur={() => end(text)} onKeyDown={(e) => { if (e.key === "Enter") end(text); if (e.key === "Escape") end(null); }}><InputBase /></TextField></span>;
}

function Groups() {
  const [sel, setSel] = useState<Set<number>>(new Set()), [closed, setClosed] = useState<number[]>([]), [edit, setEdit] = useState<string | null>(null), [adding, setAdding] = useState(false);
  const last = useRef<string | null>(null);
  const live = liveGroups(), picked = live.filter((g) => sel.has(g.id)), ids = picked.map((g) => g.id);
  const inside = (f: Folder) => live.filter((g) => g.folder === f.id), loose = live.filter((g) => g.folder === null);
  const rows: RowRef[] = [
    ...db.folders.flatMap((f) => { const mine = inside(f), shut = closed.includes(f.id); return [{ key: `f${f.id}`, ids: shut ? mine.map((g) => g.id) : [] }, ...(shut ? [] : mine.map((g) => ({ key: `g${g.id}`, ids: [g.id] })))]; }),
    ...loose.map((g) => ({ key: `g${g.id}`, ids: [g.id] })),
  ];
  const mark = (some: number[], on: boolean) => setSel((s) => { const n = new Set(s); some.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  const pick = (key: string, own: number[], shift: boolean) => {
    if (shift && last.current && rows.some((r) => r.key === last.current)) mark([...between(rows, last.current, key), ...own], true);
    else mark(own, !own.every((i) => sel.has(i)));
    last.current = key;
  };
  const clear = () => { setSel(new Set()); last.current = null; };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !(e.target as HTMLElement).closest("input,textarea,[role=listbox],[role=dialog]")) clear(); };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  /** A control on a selected row acts on the whole selection. */
  const reach = (g: Group) => (sel.has(g.id) && ids.length > 1 ? ids : [g.id]);
  const each = (some: number[], f: (g: Group) => void) => db.groups.forEach((g) => { if (some.includes(g.id)) f(g); });
  const assign = (some: number[], a: number) => act(`${count(some.length, "group")} assigned to ${accountName(a)}`, () => each(some, (g) => { g.owner = a; }));
  const enable = (some: number[], on: boolean) => act(`${count(some.length, "group")} ${on ? "enabled" : "disabled"}`, () => each(some, (g) => { g.on = on; }));
  const remove = (some: number[]) => { act(`${count(some.length, "group")} removed, posts kept`, () => each(some, (g) => { g.gone = true; })); mark(some, false); };
  const move = (some: number[], to: string) => {
    let id = to === "none" ? null : +to;
    if (to === "new") { act(`${count(some.length, "group")} moved`, () => { id = addFolder(); each(some, (g) => { g.folder = id; }); }); setEdit(`f${id}`); return; }
    act(`${count(some.length, "group")} moved to ${db.folders.find((f) => f.id === id)?.name ?? "no folder"}`, () => each(some, (g) => { g.folder = id; }));
  };
  const cols = "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 px-2 md:grid-cols-[2rem_minmax(0,1fr)_4rem_5rem_9rem_auto] md:gap-x-4";
  const numbers = (set: number[]) => {
    const s = new Set(set), a = collected(1, s).total, b = collected(14, s).total;
    return <><span className="text-end text-body-regular text-text-primary tabular-nums max-md:hidden">{a}</span><span className="text-end text-body-regular text-text-secondary tabular-nums max-md:hidden">{b}</span></>;
  };
  /** A click anywhere on the row that is not on a control picks it. */
  const rowClick = (key: string, own: number[]) => ({
    onMouseDown: (e: React.MouseEvent) => { if (e.shiftKey && !(e.target as HTMLElement).closest("input")) e.preventDefault(); },
    onClick: (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("button,input,label,select,[role=dialog],[role=listbox]")) pick(key, own, e.shiftKey); },
  });
  const row = (g: Group, nested: boolean) => {
    const on = sel.has(g.id), held = g.on ? heldBack(g) : "", key = `g${g.id}`;
    if (edit === key) return <div key={key} className="p-2"><GroupForm group={g} onClose={() => setEdit(null)} /></div>;
    return (
      <div key={key} data-row={g.name} {...rowClick(key, [g.id])} className={cx(cols, "group/row min-h-14 cursor-default py-1.5", on ? "bg-accent-500/10" : "hover:bg-background-primary-hover")}>
        <Tick label={`Select ${g.name}`} state={on} onPick={(shift) => pick(key, [g.id], shift)} />
        <span className={cx("flex min-w-0 items-center gap-2", nested && "ps-7")}>
          <span title={g.name} className={cx("truncate text-body-medium", g.on ? "text-text-primary" : "text-text-tertiary")}>{g.name}</span>
          {held && <Hint label={held}><RiPauseCircleFill role="img" aria-label={held} className="size-5 text-chart-8" /></Hint>}
        </span>
        {numbers([g.id])}
        <span className="min-w-0 max-md:col-start-2 max-md:row-start-2">
          {db.strategy === "Assigned" ? <AccountSelect label={`Account for ${g.name}`} className="w-full" value={g.owner} onPick={(a) => assign(reach(g), a)} /> : <span className="text-body-regular text-text-secondary">{db.strategy === "Single" ? accountName(db.single) : "In turn"}</span>}
        </span>
        <span className="flex items-center gap-0.5 max-md:row-start-1 max-md:col-start-3">
          <IconButton label={`Edit ${g.name}`} icon={RiPencilLine} onClick={() => setEdit(key)} />
          <IconButton label={`Remove ${g.name}`} icon={RiDeleteBinLine} onClick={() => remove([g.id])} className="max-md:hidden" />
          <Switch aria-label={`Enable ${g.name}`} isSelected={g.on} onChange={(v) => enable(reach(g), v)} className="ms-1.5" />
        </span>
      </div>
    );
  };
  return (
    <Shell title="Groups" side={
      <div className="flex flex-wrap items-center gap-2">
        <Seg label="Strategy" value={db.strategy} options={["Single", "Round robin", "Assigned"]} onChange={(v) => change(() => { db.strategy = v; })} />
        {db.strategy === "Single" && <AccountSelect label="Account for all groups" className="w-32" value={db.single} onPick={(a) => change(() => { db.single = a; })} />}
        <IconButton label="New folder" icon={RiFolderAddLine} onClick={() => { let id = 0; change(() => { id = addFolder(); }); setEdit(`f${id}`); }} />
        <Button size="small" leadingIcon={RiAddLine} onClick={() => setAdding(true)}>Add</Button>
      </div>}>
      {adding && <div className="mx-1.5 mb-2"><GroupForm onClose={() => setAdding(false)} onAdded={(some) => { setSel(new Set(some)); last.current = null; }} /></div>}
      <div className={cx("sticky top-0 z-10 rounded-2xl", picked.length > 0 && "max-md:py-1 bg-background-secondary-default")}>
        {picked.length ? (
          <div className="flex min-h-12 flex-wrap items-center gap-2 px-2">
            <Tick label="Select all groups" state={picked.length === live.length ? true : "some"} onPick={() => (picked.length === live.length ? clear() : mark(live.map((g) => g.id), true))} />
            <span className="me-1 text-body-medium text-text-primary tabular-nums" aria-live="polite">{picked.length} selected</span>
            {db.strategy === "Assigned" && <AccountSelect key={`a${ids}`} label="Assign selected" className="w-36" value={picked.every((g) => g.owner === picked[0].owner) ? picked[0].owner : null} placeholder="Assign to" onPick={(a) => assign(ids, a)} />}
            <Select aria-label="Move selected to folder" className="w-40" placeholder="Move to folder" selectedKey={null} onSelectionChange={(k) => { if (k !== null) move(ids, String(k)); }}>
              {[...db.folders.map((f) => <SelectItem key={f.id} id={String(f.id)}>{f.name}</SelectItem>), <SelectItem key="none" id="none">No folder</SelectItem>, <SelectItem key="new" id="new">New folder</SelectItem>]}
            </Select>
            <IconButton label="Enable" icon={RiPlayLine} onClick={() => enable(ids, true)} />
            <IconButton label="Disable" icon={RiPauseLine} onClick={() => enable(ids, false)} />
            <IconButton label="Remove" icon={RiDeleteBinLine} onClick={() => remove(ids)} />
            <IconButton label="Clear selection" icon={RiCloseLine} onClick={clear} className="md:ms-auto" />
          </div>
        ) : (
          <div className={cx(cols, "min-h-12 text-body-2-regular text-text-secondary")}>
            <Tick label="Select all groups" state={false} onPick={() => mark(live.map((g) => g.id), true)} />
            <span>{live.length} groups</span><span className="text-end max-md:hidden">Today</span><span className="text-end max-md:hidden">14 days</span><span className="max-md:hidden" /><span className="w-[7.4rem] max-md:w-auto" />
          </div>
        )}
      </div>
      <Panel className="divide-y divide-border-button-default select-none">
        {db.folders.map((f) => {
          const mine = inside(f), own = mine.map((g) => g.id), shut = closed.includes(f.id), key = `f${f.id}`, n = own.filter((i) => sel.has(i)).length;
          return [
            <div key={key} data-row={f.name} {...rowClick(key, own)} className={cx(cols, "min-h-12 cursor-default py-1 hover:bg-background-primary-hover")}>
              <Tick label={`Select ${f.name}`} state={n > 0 && n === own.length ? true : n > 0 ? "some" : false} onPick={(shift) => pick(key, own, shift)} />
              <span className="flex min-w-0 items-center gap-1">
                <button type="button" aria-expanded={!shut} aria-label={`${shut ? "Open" : "Close"} ${f.name}`} onClick={() => setClosed((c) => (shut ? c.filter((x) => x !== f.id) : [...c, f.id]))} className="-ms-1 flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1 text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                  <RiArrowRightSLine className={cx("size-4.5 transition-transform", !shut && "rotate-90")} />{shut ? <RiFolderFill className="size-5 text-accent-500" /> : <RiFolderOpenFill className="size-5 text-accent-500" />}
                </button>
                {edit === key ? <Rename name={f.name} onDone={(v) => { setEdit(null); if (v && v !== f.name) change(() => db.folders.forEach((x) => { if (x.id === f.id) x.name = v; })); }} /> : <><span className="truncate text-body-semibold text-text-primary">{f.name}</span><span className="ms-1 text-body-2-regular text-text-secondary tabular-nums">{mine.length}</span></>}
              </span>
              {numbers(own)}
              <span className="max-md:hidden" />
              <span className="flex items-center gap-0.5">
                <IconButton label={`Rename ${f.name}`} icon={RiPencilLine} onClick={() => setEdit(key)} />
                <IconButton label={`Remove folder ${f.name}`} icon={RiDeleteBinLine} onClick={() => act("Folder removed, groups kept", () => removeFolder(f.id))} />
                <Switch aria-label={`Enable all in ${f.name}`} isDisabled={!mine.length} isSelected={mine.some((g) => g.on)} onChange={(v) => enable(own, v)} className="ms-1.5" />
              </span>
            </div>,
            ...(shut ? [] : mine.map((g) => row(g, true))),
          ];
        })}
        {loose.map((g) => row(g, false))}
      </Panel>
    </Shell>
  );
}

const formClass = "flex flex-col gap-2 rounded-2xl border border-border-button-default bg-background-primary-default p-3 shadow-card select-text";
const Problem = ({ children }: { children: string }) => (children ? <span role="alert" className="text-body-2-regular text-text-error-primary">{children}</span> : null);

type Draft = GroupInput & { key: number; busy?: boolean; auto?: { name: string; fid: string } };
let nextKey = 0;
const draft = (x: Partial<GroupInput> = {}): Draft => ({ link: "", name: "", fid: "", ...x, key: nextKey++ });
/** A link fills in the name and the ID. What was typed by hand stays. */
function GroupLine({ d, first, only, note, onPatch, onPaste, onDrop }: { d: Draft; first: boolean; only: boolean; note: string; onPatch: (f: (d: Draft) => Partial<Draft>) => void; onPaste: (x: GroupInput[]) => void; onDrop?: () => void }) {
  const slug = slugOf(d.link), seen = useRef(only ? slug : null), patch = useRef(onPatch);
  patch.current = onPatch;
  useEffect(() => {
    if (slug === seen.current) return;
    if (!slug) { patch.current(() => ({ busy: false })); return; }
    patch.current(() => ({ busy: true }));
    const t = setTimeout(() => {
      seen.current = slug;
      // nothing can ask Facebook for them here, and made-up ones would be taken for real
      const found = db.real ? { name: "", fid: /^\d+$/.test(slug) ? slug : "" } : lookUp(slug);
      patch.current((x) => ({ busy: false, auto: found, name: !x.name || x.name === x.auto?.name ? found.name : x.name, fid: !x.fid || x.fid === x.auto?.fid ? found.fid : x.fid }));
    }, 900);
    return () => clearTimeout(t);
  }, [slug]);
  const field = (key: "link" | "name" | "fid", label: string, hint: string, className?: string) => (
    <TextField aria-label={label} size="small" className={cx("min-w-0", className)} fieldClassName={fieldClass} value={d[key]} onChange={(v) => onPatch(() => ({ [key]: v }))}>
      <InputBase placeholder={hint} autoComplete="off" autoFocus={key === "link" && first} inputMode={key === "fid" ? "numeric" : undefined}
        onPaste={key === "link" ? (e: React.ClipboardEvent) => { const x = readLines(e.clipboardData.getData("text")); if (x.length > 1 || x[0]?.name) { e.preventDefault(); onPaste(x); } } : undefined} />
    </TextField>
  );
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-2 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_11rem_2rem]">
        {field("link", "Link", "facebook.com/groups/…", "max-md:col-start-1")}
        {field("name", "Name", "Name", "max-md:col-start-1")}
        {field("fid", "ID", "ID", "max-md:col-start-1")}
        <span className="grid size-8 place-items-center max-md:col-start-2 max-md:row-start-1">
          {d.busy ? <Hint label="Getting the name and ID"><RiLoader4Line role="img" aria-label="Getting the name and ID" className="size-4.5 animate-spin text-foreground-icon-tertiary" /></Hint> : onDrop && <IconButton label="Remove this line" icon={RiCloseLine} onClick={onDrop} />}
        </span>
      </div>
      <Problem>{note}</Problem>
    </div>
  );
}
/** The three fields config.yaml has for a group. Adding takes any number of groups, editing takes one. */
function GroupForm({ group, onClose, onAdded }: { group?: Group; onClose: () => void; onAdded?: (ids: number[]) => void }) {
  const [list, setList] = useState<Draft[]>(() => [group ? draft({ link: `facebook.com/groups/${group.link}`, name: group.name, fid: group.fid }) : draft()]), [tried, setTried] = useState(false);
  const self = group?.id ?? null, blank = (d: Draft) => !d.link.trim() && !d.name.trim() && !d.fid.trim(), full = list.filter((d) => !blank(d));
  /** An empty line always waits at the end. */
  const keep = (x: Draft[]) => (group || (x.length && blank(x[x.length - 1])) ? x : [...x, draft()]);
  const problem = (d: Draft) => {
    if (blank(d) && !group) return "";
    const twin = full.some((x) => x.key < d.key && ((slugOf(x.link) && slugOf(x.link)?.toLowerCase() === slugOf(d.link)?.toLowerCase()) || (x.fid && x.fid === d.fid)));
    return groupProblem(d, self) || (twin ? "Same as a line above" : "");
  };
  const save = () => {
    setTried(true);
    if (!full.length || full.some((d) => d.busy || problem(d))) return;
    const ids: number[] = [];
    if (group) change(() => { saveGroup(full[0], self); });
    else { act(`${count(full.length, "group")} added`, () => full.forEach((d) => { const id = saveGroup(d); if (id !== null) ids.push(id); })); onAdded?.(ids); }
    onClose();
  };
  return (
    <div className={formClass} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} onKeyDownCapture={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); save(); } }}>
      {list.map((d) => {
        const p = problem(d);
        return <GroupLine key={d.key} d={d} first={d === list[0] && list.length === 1} only={!!group} note={tried || (slugOf(d.link) && !d.busy) ? p : ""}
          onPatch={(f) => setList((l) => keep(l.map((x) => (x.key === d.key ? { ...x, ...f(x) } : x))))}
          onPaste={(x) => setList((l) => (group ? l.map((y) => ({ ...y, link: x[0].link, name: x[0].name || y.name })) : keep(l.flatMap((y) => (y.key === d.key ? x.map((z) => draft(z)) : [y])))))}
          onDrop={!group && !blank(d) ? () => setList((l) => keep(l.filter((x) => x.key !== d.key))) : undefined} />;
      })}
      <div className="flex items-center gap-2"><Button size="small" onClick={save} disabled={!full.length || full.some((d) => d.busy)}>{group ? "Save" : "Add"}</Button><Button size="small" variant="secondary" onClick={onClose}>Cancel</Button></div>
    </div>
  );
}

/** The cookie is covered on screen without being a password field, so the browser never offers to save it. */
const COVER = { WebkitTextSecurity: "disc" } as React.CSSProperties;
function AccountForm({ id, onClose }: { id?: number; onClose: () => void }) {
  const old = db.accounts.find((a) => a.id === id), self = id ?? null;
  const [name, setName] = useState(old?.name ?? ""), [cookie, setCookie] = useState(""), [open, setOpen] = useState(false), [tried, setTried] = useState(false), [timeout, setTimeoutMin] = useState(old?.timeout ?? -1);
  const problem = accountProblem(name, cookie, self);
  const save = () => { setTried(true); if (problem) return; if (old) change(() => { saveAccount(name, cookie, self, timeout); }); else act("Account added", () => { saveAccount(name, cookie, null, timeout); }); onClose(); };
  return (
    <div className={formClass} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} onKeyDownCapture={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); save(); } }}>
      <TextField aria-label="Name" size="small" fieldClassName={fieldClass} value={name} onChange={setName}><InputBase autoFocus autoComplete="off" placeholder="Name" /></TextField>
      <div className="flex items-center gap-1">
        <TextField aria-label="Cookie" size="small" className="min-w-0 flex-1" fieldClassName={fieldClass} value={cookie} onChange={setCookie}><InputBase autoComplete="off" spellCheck="false" placeholder={old ? "New cookie" : "Cookie"} style={open || !cookie ? undefined : COVER} /></TextField>
        <IconButton label={open ? "Cover the cookie" : "Show the cookie"} icon={open ? RiEyeOffLine : RiEyeLine} onClick={() => setOpen(!open)} />
      </div>
      <Problem>{tried || cookie ? problem : ""}</Problem>
      <div className="flex items-center justify-between gap-2"><span className="text-body-regular text-text-primary">Timeout</span>
        <span className="flex items-center gap-2"><NumberField aria-label="Timeout in minutes, -1 for none" size="small" className="w-32" fieldClassName={fieldClass} minValue={-1} value={timeout} onChange={(v) => setTimeoutMin(v > 0 ? v : -1)} /><span className="w-8 text-body-2-regular text-text-secondary">min</span></span>
      </div>
      <div className="flex items-center gap-2"><Button size="small" onClick={save} disabled={!name.trim() || (!old && !cookie.trim())}>{old ? "Save" : "Add"}</Button><Button size="small" variant="secondary" onClick={onClose}>Cancel</Button></div>
    </div>
  );
}
/** An account Facebook refused: why, and a button to try it once more. */
function Refused({ name, user }: { name: string; user: string }) {
  const [busy, setBusy] = useState(false), r = db.refused[user];
  const label = `${r.why}. Since ${new Date(r.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const check = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const got = (await (await fetch(`/collected/check?user=${encodeURIComponent(user)}`, { method: "POST", headers: { "x-gada": "1" } })).json()) as { ok: boolean; why: string };
      if (got.ok) { change(() => { delete db.refused[user]; }); toast(got.why, { status: "success" }); }
      else toast(`${name} is still not reading: ${got.why}`, { status: "error" });
    } catch { toast(`${name} could not be checked`, { status: "error" }); }
    setBusy(false);
  };
  return (
    <>
      <Hint label={label}><RiForbidLine role="img" aria-label={label} className="size-5 text-red-500" /></Hint>
      <IconButton label={busy ? "Checking" : `Check ${name} again`} icon={busy ? RiLoader4Line : RiRefreshLine} className={busy ? "animate-spin" : undefined} onClick={() => void check()} />
    </>
  );
}
/** The account the address bar names, "#configuration/account/2": scrolled to and lit for a moment. */
function usePointedAt() {
  const [lit, setLit] = useState<number | null>(null);
  useEffect(() => {
    let after: ReturnType<typeof setTimeout>[] = [];
    const look = () => {
      const id = /^#configuration\/account\/(\d+)$/.exec(location.hash)?.[1];
      if (!id) return;
      after.forEach(clearTimeout);
      setLit(+id);
      after = [setTimeout(() => document.querySelector(`[data-account="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 100),
        // forgotten afterwards, so picking the same one again is noticed
        setTimeout(() => { setLit(null); history.replaceState(null, "", "#configuration"); }, 2500)];
    };
    look();
    addEventListener("hashchange", look);
    return () => { removeEventListener("hashchange", look); after.forEach(clearTimeout); };
  }, []);
  return lit;
}
/** The machines of the Machines page, or null where the page is served without them. */
function useMachines() {
  const [machines, setMachines] = useState<{ id: string; name: string; self?: boolean }[] | null>(null);
  useEffect(() => {
    const load = () => fetch("/collected/fleet").then((r) => (r.ok ? r.json() : null)).then((v: { machines?: { id: string; name: string; self?: boolean }[] } | null) => setMachines(v?.machines ?? null)).catch(() => {});
    void load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, []);
  return machines;
}
/** The one machine an account is tied to. Only free machines are offered, and a tied account does not crawl. */
function MachineSelect({ account, machines }: { account: (typeof db.accounts)[number]; machines: { id: string; name: string; self?: boolean }[] }) {
  const taken = new Set(db.accounts.filter((a) => a.id !== account.id).map((a) => a.machine));
  const gone = account.machine && !machines.some((m) => m.id === account.machine);
  return (
    <div className="flex items-center gap-2 pb-2 ps-10">
      <Select aria-label={`Machine of ${account.name}`} size="sm" className="w-48 max-w-full" selectedKey={account.machine ?? "none"} onSelectionChange={(k) => act(k === "none" ? `${account.name} unlinked, it can crawl again` : `${account.name} linked, it does not crawl`, () => { linkMachine(account.id, k === "none" ? null : String(k)); })}>
        {[<SelectItem key="none" id="none">No machine</SelectItem>,
          ...(gone ? [<SelectItem key={account.machine} id={account.machine!}>Removed machine</SelectItem>] : []),
          ...machines.filter((m) => !taken.has(m.id)).map((m) => <SelectItem key={m.id} id={m.id}>{m.self ? "This computer" : m.name}</SelectItem>)]}
      </Select>
      {account.machine && <span className="flex items-center gap-1 text-body-2-regular text-text-secondary"><RiForbidLine className="size-4 shrink-0" aria-hidden />No crawling</span>}
    </div>
  );
}
function Accounts() {
  const [edit, setEdit] = useState<number | "new" | null>(null), lit = usePointedAt(), machines = useMachines();
  return (
    <Shell title="Accounts" side={<Button size="small" leadingIcon={RiAddLine} onClick={() => setEdit("new")}>Add</Button>}><Panel className="divide-y divide-border-button-default">
      {edit === "new" && <div className="p-2"><AccountForm onClose={() => setEdit(null)} /></div>}
      {db.accounts.map((a) => {
        const n = db.strategy === "Assigned" ? liveGroups().filter((g) => g.owner === a.id).length : 0;
        if (edit === a.id) return <div key={a.id} className="p-2"><AccountForm id={a.id} onClose={() => setEdit(null)} /></div>;
        return (
          <div key={a.id} data-account={a.id} className={cx("px-4 transition-colors duration-500", lit === a.id && "bg-accent-500/15")}>
          <div className="flex min-h-14 items-center gap-1">
            <Avatar size="sm" initials={a.name[0].toUpperCase()} />
            <span className={cx("ms-2 min-w-0 truncate text-body-medium", a.on ? "text-text-primary" : "text-text-tertiary")}>{a.name}</span>
            <span className="ms-2 me-auto shrink-0 text-body-2-regular text-text-secondary">{db.strategy === "Assigned" && !db.refused[a.user] && count(n, "group")}</span>
            {db.refused[a.user] && <Refused name={a.name} user={a.user} />}
            <IconButton label={`Edit ${a.name}`} icon={RiPencilLine} onClick={() => setEdit(a.id)} />
            <IconButton label={`Remove ${a.name}`} icon={RiDeleteBinLine} onClick={() => act(n ? `Account removed, ${count(n, "group")} paused` : "Account removed", () => removeAccount(a.id))} />
            <Switch className="ms-1.5" aria-label={`Enable ${a.name}`} isSelected={a.on} onChange={(v) => act(`${a.name} ${v ? "enabled" : "disabled"}`, () => db.accounts.forEach((x) => { if (x.id === a.id) x.on = v; }))} />
          </div>
          {(machines || a.machine) && <MachineSelect account={a} machines={machines ?? []} />}
          </div>
        );
      })}
    </Panel></Shell>
  );
}

/** The main switch, with how the last visit went behind its icon. */
function Collecting() {
  const v = db.visit, failed = v?.error, on = db.collecting;
  const at = v ? new Date(v.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
  const label = failed && !on ? failed.why : !on ? "Not collecting from Facebook"
    : !v ? "Collecting from Facebook" : [`Last visit ${at}: ${v.added} new`, ...v.held, ...(failed ? [failed.why] : [])].join(". ");
  const Icon = failed ? RiErrorWarningFill : on ? RiDownloadCloud2Line : RiCloudOffLine;
  return (
    <span className="flex items-center gap-1">
      <Hint label={label} className="gap-2">
        <Icon role="img" aria-label={label} className={cx("size-5", failed ? "text-red-500" : on ? "text-accent-500" : "text-foreground-icon-tertiary")} />
        <Switch aria-label="Collect from Facebook" isSelected={on} onChange={(x) => change(() => { db.collecting = x; })} />
      </Hint>
      {failed && <DetailsButton onPress={() => showDetail(failed)} />}
    </span>
  );
}

/** Which version of each module does the work, in the order a post goes through them. */
function Modules() {
  const [busy, setBusy] = useState(false);
  useProgramStates();
  const set = async (id: string, version: string) => {
    const was = chosen(id);
    if (!choose(id, version) || chosen(id) === was) return;
    if (id !== "locator" || !db.real) return;
    setBusy(true);
    const ok = await loadCollected();
    setBusy(false);
    if (ok) toast("Every address was looked up again", { status: "success" });
    else problem("The addresses could not be looked up", db.problem!);
  };
  return (
    <Shell title="Modules"><Panel className="grid gap-px bg-separator-border sm:grid-cols-2 xl:grid-cols-5">
      {MODULES.map((m) => {
        const gone = missing(m), mine = m.versions.find((v) => v.id === db.modules[m.id] && canChoose(v))?.id ?? chosen(m.id);
        return (
          <div key={m.id} className="flex min-w-0 flex-col gap-2 bg-background-primary-default p-4 sm:max-xl:last:col-span-2">
            <span className="flex h-5 items-center gap-1.5 text-body-regular text-text-secondary">{m.label}
              {gone && <Hint label={`${gone.label}: ${gone.why?.toLowerCase()}`}><RiPauseCircleFill role="img" aria-label={`${gone.label}: ${gone.why?.toLowerCase()}`} className="size-4.5 text-chart-8" /></Hint>}
              {busy && m.id === "locator" && <RiLoader4Line role="img" aria-label="Looking up every address" className="size-4.5 animate-spin text-foreground-icon-tertiary" />}
            </span>
            <Select aria-label={m.label} className="w-full" isDisabled={busy} selectedKey={mine} onSelectionChange={(k) => { if (k !== null) void set(m.id, String(k)); }}>
              {m.versions.map((v) => <SelectItem key={v.id} id={v.id} textValue={v.label} isDisabled={!canChoose(v)}><span className="flex w-full items-center justify-between gap-4"><span className="truncate">{v.label}</span>{!v.ready && <span className="text-body-2-regular">{v.why}</span>}</span></SelectItem>)}
            </Select>
            {gone && canChoose(gone) && <p className="text-body-2-regular text-text-secondary">{m.versions.find((v) => v.id === chosen(m.id))!.label} is used until it runs</p>}
            {m.versions.filter((v) => v.program && !v.runs).map((v) => <div key={v.id} className="flex items-center justify-between gap-2"><span className="truncate text-body-2-regular text-text-primary">{v.programName ?? v.label}</span><Program version={v} /></div>)}
          </div>
        );
      })}
    </Panel></Shell>
  );
}

const Line = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="flex min-h-14 items-center justify-between gap-4 px-4"><span className="text-body-regular text-text-primary">{label}</span>{children}</div>;
export function Configuration() {
  const num = (label: string, value: number, set: (v: number) => void, unit = "", least = 1) => (
    <Line label={label}><span className="flex items-center gap-2"><NumberField aria-label={label} size="small" className="w-32" fieldClassName={fieldClass} minValue={least} value={value} onChange={(v) => change(() => set(v || least))} /><span className="w-10 text-body-2-regular text-text-secondary">{unit}</span></span></Line>
  );
  const hour = (label: string, key: "from" | "to", from: number, to: number) => (
    <Line label={label}><span className="flex items-center gap-2"><Select aria-label={label} className="w-32" selectedKey={String(db[key])} onSelectionChange={(k) => change(() => { db[key] = +k!; })}>
      {Array.from({ length: to - from + 1 }, (_, i) => <SelectItem key={from + i} id={String(from + i)}>{String(from + i).padStart(2, "0")}:00</SelectItem>)}
    </Select><span className="w-10" /></span></Line>
  );
  return (
    <>
      <Head title="Configuration">
        <Collecting />
      </Head>
      <Groups />
      <Modules />
      <div className="grid gap-4 md:max-xl:grid-cols-2 xl:grid-cols-3">
        <Accounts />
        <Shell title="Stop reading after"><Panel className="divide-y divide-border-button-default">
          {num("Known posts in a row", db.stop.known, (v) => { db.stop.known = v; })}
          {num("Time", db.stop.minutes, (v) => { db.stop.minutes = v; }, "min")}
          {num("Posts", db.stop.posts, (v) => { db.stop.posts = v; })}
          {num("Post age", db.stop.age, (v) => { db.stop.age = v; }, "days")}
        </Panel></Shell>
        <Shell title="Schedule"><Panel className="divide-y divide-border-button-default">
          {num("Every", db.every, (v) => { db.every = v; }, "min")}{num("Gap", db.gap, (v) => { db.gap = v; }, "sec", 0)}{hour("From", "from", 0, 12)}{hour("To", "to", 13, 24)}
          {num("Listings expire after", db.expire, (v) => { db.expire = v; age(); }, "days")}
        </Panel></Shell>
        <Shell title="Display"><Panel className="divide-y divide-border-button-default">
          <Line label="Photos in the list"><Switch aria-label="Photos in the list" isSelected={db.thumbs} onChange={(x) => change(() => { db.thumbs = x; })} /></Line>
        </Panel></Shell>
      </div>
    </>
  );
}
