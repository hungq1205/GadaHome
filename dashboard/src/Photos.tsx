import { useEffect, useState } from "react";
import { RiArrowLeftSLine, RiArrowRightSLine, RiCloseLine, RiImageLine } from "@remixicon/react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { cx } from "@/utils/cx";
import { db, type Post } from "./data";

/** Where there is no photo to show: crossed out, so it is not taken for one still on its way. */
const Missing = ({ label }: { label: string }) => (
  <span role="img" aria-label={label} className="absolute inset-0 bg-background-secondary-hover text-foreground-icon-tertiary">
    <svg className="size-full" viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden><path d="M0 0L10 10M10 0L0 10" stroke="currentColor" vectorEffect="non-scaling-stroke" /></svg>
  </span>
);
/** One photo from its link, crossed out where there is no link or it no longer opens, or a placeholder where it is not asked for. Whole when large, filling its box when small. */
const Photo = ({ n, large, src, asked = true }: { n: number; large?: boolean; src?: string; asked?: boolean }) => {
  const [gone, setGone] = useState("");
  if (asked && (!src || gone === src)) return <Missing label={`Photo ${n + 1} is not there`} />;
  if (asked) return <img src={src} alt={`Photo ${n + 1}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setGone(src!)} className={cx("absolute inset-0 size-full", large ? "object-contain" : "object-cover")} />;
  return (
    <span role="img" aria-label={`Photo ${n + 1}`} className="grid size-full place-items-center bg-background-secondary-hover text-foreground-icon-tertiary">
      <span className="flex flex-col items-center gap-1"><RiImageLine className={large ? "size-10" : "size-4"} aria-hidden />{large && <span className="text-body-2-regular text-text-secondary">Photo {n + 1}</span>}</span>
    </span>
  );
};
const round = "absolute z-10 grid size-9 cursor-pointer place-items-center rounded-full border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-card outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring";

/** First photo of a row in the list: a placeholder, unless the owner asked for the photos. */
export const Thumb = ({ post }: { post: Post }) => (
  <span className="relative block size-12 shrink-0 overflow-hidden rounded-lg border border-border-button-default">
    {!post.photos ? <Missing label="No photos" /> : <><Photo n={0} asked={db.thumbs} src={post.pics?.[0]} /><span className="absolute end-0.5 bottom-0.5 rounded-sm bg-background-primary-default px-1 text-caption-1-medium text-text-primary tabular-nums">{post.photos}</span></>}
  </span>
);

/** One large photo that fills the space it is given, and the rest as a strip. Opens to the whole window. */
export function Photos({ post }: { post: Post }) {
  const [n, setN] = useState(0), [open, setOpen] = useState(false), total = post.photos;
  useEffect(() => setN(0), [post.id]);
  if (!total) return <div className="relative min-h-20 flex-1 overflow-hidden rounded-2xl border border-border-button-default"><Missing label="No photos" /></div>;
  const move = (d: number) => setN((x) => (x + d + total) % total);
  const keys = (e: React.KeyboardEvent) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); };
  const stage = (full: boolean) => (
    <>
      {full ? <Photo n={n} large src={post.pics?.[n]} /> : <button type="button" aria-label="Enlarge photo" onClick={() => setOpen(true)} className="absolute inset-0 cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"><Photo n={n} large src={post.pics?.[n]} /></button>}
      {total > 1 && <>
        <button type="button" aria-label="Previous photo" onClick={() => move(-1)} className={cx(round, "start-2 top-1/2 -translate-y-1/2")}><RiArrowLeftSLine className="size-5" /></button>
        <button type="button" aria-label="Next photo" onClick={() => move(1)} className={cx(round, "end-2 top-1/2 -translate-y-1/2")}><RiArrowRightSLine className="size-5" /></button>
      </>}
      <span className="absolute end-2 bottom-2 rounded-md bg-background-primary-default px-1.5 py-0.5 text-body-2-medium text-text-primary tabular-nums">{n + 1} / {total}</span>
    </>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" onKeyDown={keys}>
      <div className="relative min-h-36 flex-1 overflow-hidden rounded-2xl border border-border-button-default max-sm:aspect-[4/3] max-sm:flex-none">{stage(false)}</div>
      {total > 1 && (
        <div className="flex shrink-0 gap-1.5 overflow-x-auto p-0.5 [scrollbar-width:none]">
          {Array.from({ length: total }, (_, i) => (
            <button key={i} type="button" aria-label={`Show photo ${i + 1}`} aria-pressed={i === n} onClick={() => setN(i)}
              className={cx("relative h-11 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring", i === n ? "ring-2 ring-accent-500" : "opacity-70 hover:opacity-100")}><Photo n={i} src={post.pics?.[i]} /></button>
          ))}
        </div>
      )}
      <ModalOverlay isOpen={open} onOpenChange={setOpen} isDismissable className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 sm:p-8">
        <Modal className="h-full w-full max-w-6xl">
          <Dialog aria-label="Photo" className="relative h-full overflow-hidden rounded-3xl bg-background-primary-default outline-none">
            <div className="h-full">{stage(true)}</div>
            <button type="button" autoFocus aria-label="Close" onClick={() => setOpen(false)} className={cx(round, "end-3 top-3")}><RiCloseLine className="size-5" /></button>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}
