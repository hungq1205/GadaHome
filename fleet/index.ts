/** What the dashboard uses of this module. */
export { coordinator, type Coordinator } from "./coordinator.ts";
export type { Job, Listen, Machine, View } from "./view.ts";
export type { Card, Manual } from "./schedule.ts";
export { addresses, fleetServer } from "./server.ts";
export { PORT } from "./protocol.ts";
export { worker } from "./worker.ts";
