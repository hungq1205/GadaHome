import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@/styles/globals.css";
import App from "./App";
import { loadCollected, says } from "./collected";
import { startModules } from "./modules";
import { db } from "./data";
import { detail, rawError } from "./errors";
import { problem } from "./problem";

says.notSaved = (d) => problem("The change was not saved", d);
await startModules();
await loadCollected();
createRoot(document.getElementById("root")!).render(<App />);
if (db.problem) problem("The collected posts could not be shown", db.problem);
// anything that breaks where nothing was prepared for it
const broke = (e: unknown) => problem("Something went wrong", detail("Dashboard", "page", "Running the page", e instanceof Error ? e.message : String(e), { input: { page: location.hash }, raw: rawError(e) }));
addEventListener("error", (e) => broke(e.error ?? e.message));
addEventListener("unhandledrejection", (e) => broke(e.reason));
