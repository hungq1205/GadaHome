/** Deleted posts, by the day they were deleted. */
import { useState } from "react";
import { RiArrowGoBackLine, RiArrowLeftLine } from "@remixicon/react";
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

export function Trash({ back }: { back: () => void }) {
  const [sel, setSel] = useState<Set<number>>(new Set()), [last, setLast] = useState<string | null>(null);
  const items = [...db.trash].sort((a, b) => b.at - a.at), rows = items.map((t) => ({ key: String(t.post.id), ids: [t.post.id] }));
  const days = [...new Set(items.map((t) => dayOfDeleting(t.at)))], picked = items.filter((t) => sel.has(t.post.id)).map((t) => t.post.id);
  const pick = (ids: number[], key: string | null, shift: boolean) => {
    const some = shift && last && key ? between(rows, last, key) : ids, on = shift || !some.every((i) => sel.has(i));
    setSel((s) => { const n = new Set(s); some.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
    setLast(key);
  };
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
        return (
          <Shell key={day} title={day} side={<Tick label={`Select all of ${day}`} state={ids.every((i) => sel.has(i)) ? true : ids.some((i) => sel.has(i)) ? "some" : false} onPick={() => pick(ids, null, false)} />}>
            <Panel className="divide-y divide-border-button-default">
              {mine.map(({ post: p, at }) => (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2">
                  <Tick label="Select post" state={sel.has(p.id)} onPick={(shift) => pick([p.id], String(p.id), shift)} />
                  <span className="min-w-0 flex-1 truncate text-body-regular text-text-primary" lang="vi">{p.text}</span>
                  <Hint label="Days until it is removed for good"><span className="text-body-2-regular text-text-secondary tabular-nums">{daysLeft(at)} d</span></Hint>
                  <Hint label="Restore"><Button size="small" variant="secondary" iconOnly aria-label="Restore" leadingIcon={RiArrowGoBackLine} onClick={() => restore([p.id])} /></Hint>
                </div>
              ))}
            </Panel>
          </Shell>
        );
      })}
    </>
  );
}
