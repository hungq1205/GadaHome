import { useRef, useState } from "react";
import { RiCheckLine, RiCloseLine, RiFileCopyLine, RiFileSearchLine } from "@remixicon/react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { db } from "./data";
import { asText, type Detail, showDetail } from "./errors";
import { Hint } from "./marks";

const icon = "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring";

export const DetailsButton = ({ onPress }: { onPress: () => void }) => (
  <Hint label="Details"><button type="button" aria-label="Details" onClick={onPress} className={icon}><RiFileSearchLine className="size-4.5" /></button></Hint>
);

function Log({ d }: { d: Detail }) {
  const [copied, setCopied] = useState(false), box = useRef<HTMLPreElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(asText(d)); } catch {
      // over plain http a browser gives no clipboard, so the text is selected and copied the old way
      const range = document.createRange(); range.selectNodeContents(box.current!);
      getSelection()!.removeAllRanges(); getSelection()!.addRange(range);
      if (!document.execCommand("copy")) return;
    }
    setCopied(true);
  };
  return (
    <>
      <header className="flex items-center gap-1 border-b border-separator-border p-2 ps-4">
        <h2 className="me-auto min-w-0 truncate text-body-semibold text-text-primary">{d.module}</h2>
        <Hint label={copied ? "Copied" : "Copy"}><button type="button" autoFocus aria-label="Copy" onClick={copy} className={icon}>{copied ? <RiCheckLine className="size-4.5" /> : <RiFileCopyLine className="size-4.5" />}</button></Hint>
        <button type="button" aria-label="Close" onClick={() => showDetail(null)} className={icon}><RiCloseLine className="size-5" /></button>
      </header>
      <pre ref={box} className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[13px] leading-5 whitespace-pre-wrap break-words text-text-primary select-text" tabIndex={0}>{asText(d)}</pre>
    </>
  );
}
export const ErrorDetail = () => (
  <ModalOverlay isOpen={!!db.shown} onOpenChange={(v) => { if (!v) showDetail(null); }} isDismissable className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-3 sm:p-8">
    <Modal className="flex max-h-full w-full max-w-2xl">
      <Dialog aria-label="Error details" className="flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default outline-none">{db.shown && <Log d={db.shown} />}</Dialog>
    </Modal>
  </ModalOverlay>
);
