/** Deleted posts, by the day they were deleted. */
import { useState } from "react";
import { RiArrowDownSLine, RiArrowGoBackLine, RiArrowLeftLine, RiArrowUpSLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { between, daysLeft, db, restorePosts, trashPosts } from "./data";
import { Hint } from "./marks";
import { Tick } from "./Tick";
import { Head, Panel, Shell } from "./ui";

const date = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
function dayOfDeleting(at: number) {
  const now = Date.now() + db.skew;
  return date(at) === date(now) ? "Today" : date(at) === date(now - 86400_000) ? "Yesterday" : date(at);
}

const time = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function Trash({ back }: { back: () => void }) {
  const [sel, setSel] = useState<Set<number>>(new Set()), [last, setLast] = useState<string | null>(null), [open, setOpen] = useState<number[]>([]);
  const items = [...db.trash].sort((a, b) => b.at - a.at), rows = items.map((t) => ({ key: String(t.post.id), ids: [t.post.id] }));
  const days = [...new Set(items.map((t) => dayOfDeleting(t.at)))], picked = items.filter((t) => sel.has(t.post.id)).map((t) => t.post.id);
  const pick = (ids: number[], key: string | null, shift: boolean) => {
    const some = shift && last && key ? between(rows, last, key) : ids, on = shift || !some.every((i) => sel.has(i));
    setSel((s) => { const n = new Set(s); some.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
    setLast(key);
  };
  const tick = (ids: number[]) => (ids.every((i) => sel.has(i)) ? true : ids.some((i) => sel.has(i)) ? "some" : false);
  const restore = (ids: number[]) => { restorePosts(ids); setSel(new Set()); toast(ids.length > 1 ? `${ids.length} posts restored` : "Restored", { status: "success", actions: [{ label: "Undo", onClick: () => trashPosts(ids) }] }); };
  return (
    <>
      <Head title="Trash">
        {picked.length > 0 && <Button size="small" leadingIcon={RiArrowGoBackLine} onClick={() => restore(picked)}>Restore {picked.length}</Button>}
        <Button size="small" variant="secondary" leadingIcon={RiArrowLeftLine} onClick={back}>Posts</Button>
      </Head>
      {!items.length && <Shell><Panel><p className="p-6 text-center text-body-regular text-text-secondary">Empty</p></Panel></Shell>}
      {days.map((day) => {
        const mine = items.filter((t) => dayOfDeleting(t.at) === day), ids = mine.map((t) => t.post.id);
        // posts deleted in one step share their moment, and can come back together
        const batches = [...new Set(mine.map((t) => t.at))].map((at) => mine.filter((t) => t.at === at));
        return (
          <Shell key={day} title={day} side={<Tick label={`Select all of ${day}`} state={tick(ids)} onPick={() => pick(ids, null, false)} />}>
            <Panel className="divide-y divide-border-button-default">
              {batches.map((batch) => {
                const at = batch[0].at, many = batch.length > 1, all = batch.map((t) => t.post.id), shut = batch.length > 10 && !open.includes(at);
                return (
                  <div key={at} className="divide-y divide-border-button-default">
                    {many && <div className="flex items-center gap-3 bg-background-secondary-default px-3 py-2">
                      <Tick label="Select these" state={tick(all)} onPick={() => pick(all, null, false)} />
                      <span className="me-auto text-body-medium text-text-primary">{time(at)} · {all.length} posts</span>
                      {batch.length > 10 && <Hint label={shut ? "Show them" : "Hide them"}><Button size="small" variant="secondary" iconOnly aria-label={shut ? "Show them" : "Hide them"} aria-expanded={!shut} leadingIcon={shut ? RiArrowDownSLine : RiArrowUpSLine} onClick={() => setOpen(shut ? [...open, at] : open.filter((x) => x !== at))} /></Hint>}
                      <Button size="small" variant="secondary" leadingIcon={RiArrowGoBackLine} onClick={() => restore(all)}>Restore {all.length}</Button>
                    </div>}
                    {!shut && batch.map(({ post: p }) => (
                      <div key={p.id} className="flex items-center gap-3 px-3 py-2">
                        <Tick label="Select post" state={sel.has(p.id)} onPick={(shift) => pick([p.id], String(p.id), shift)} />
                        <span className="min-w-0 flex-1 truncate text-body-regular text-text-primary" lang="vi">{p.text}</span>
                        <Hint label="Days until it is removed for good"><span className="text-body-2-regular text-text-secondary tabular-nums">{daysLeft(at)} d</span></Hint>
                        <Hint label="Restore"><Button size="small" variant="secondary" iconOnly aria-label="Restore" leadingIcon={RiArrowGoBackLine} onClick={() => restore([p.id])} /></Hint>
                      </div>
                    ))}
                  </div>
                );
              })}
            </Panel>
          </Shell>
        );
      })}
    </>
  );
}
