/** The toast for an error, with its Details button. */
import { toast } from "@/components/base/toast/toast";
import { type Detail, showDetail } from "./errors";

export const problem = (title: string, d: Detail) => toast(title, { status: "error", duration: 20_000, actions: [{ label: "Details", onClick: () => showDetail(d) }] });
