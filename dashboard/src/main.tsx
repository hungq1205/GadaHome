import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@/styles/globals.css";
import App from "./App";
import { loadCollected } from "./collected";
import { startModules } from "./modules";

await startModules();
await loadCollected();
createRoot(document.getElementById("root")!).render(<App />);
