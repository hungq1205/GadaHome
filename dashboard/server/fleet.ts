/** The Machines page's requests, answered by the coordinator in `fleet/`. Behind the same checks as the other requests. */
import { hostname, platform, release } from "node:os";
import { join } from "node:path";
import { addresses, type Coordinator, type fleetServer, type Listen, worker } from "../../fleet/index.ts";
import type { stateFile } from "./state.ts";

/** Whether a machine is linked to an account, as the Accounts panel has it. A file that cannot be read lends nothing. */
export const linkedTo = (state: Pick<ReturnType<typeof stateFile>, "read">) => (machine: string) =>
  ((state.read().data.accounts ?? []) as { machine?: string }[]).some((a) => a.machine === machine);

/** The account linked to a machine, for cards and runs aimed at accounts. It stays with the coordinator. */
export const accountOf = (state: Pick<ReturnType<typeof stateFile>, "read">) => (machine: string) =>
  ((state.read().data.accounts ?? []) as { id: number; machine?: string }[]).find((a) => a.machine === machine)?.id;

/** This computer takes jobs too, as a worker inside the dashboard. Its results wait in `self/` beside the list. */
export function selfWorker(fleet: Coordinator, port: number, dir: string, signal?: AbortSignal, every?: number) {
  const mine = fleet.self(hostname(), `${platform()} ${release()}`);
  return worker(join(dir, "self"), { url: `http://127.0.0.1:${port}`, ...mine, limitMb: 500, spareMb: 500 }).loop(every, signal);
}

export type FleetApi = (path: string, method: string, body: () => Promise<string>) => Promise<[number, unknown]>;

export function fleetApi(fleet: Coordinator, net: Pick<ReturnType<typeof fleetServer>, "open" | "port" | "problem">, mine = addresses): FleetApi {
  const show = () => ({ ...fleet.view(), listen: fleet.listen(), port: net.port(), addresses: mine(), problem: net.problem() });
  const done = (why: string | null = null): [number, unknown] => (why ? [400, { why }] : [200, show()]);
  return async (path, method, body) => {
    if (path === "/collected/fleet" && method === "GET") return done();
    if (method !== "POST") return [404, {}];
    const b = JSON.parse((await body()) || "{}");
    switch (path.replace("/collected/fleet/", "")) {
      case "invite": return [200, fleet.invite()];
      case "pause": fleet.pause(String(b.id), b.paused === true); return done();
      case "remove": fleet.remove(String(b.id)); return done();
      case "card": return done(fleet.card(b));
      case "drop-card": fleet.dropCard(String(b.id)); return done();
      case "run-now": return done(fleet.runNow(String(b.kind), Number(b.hours), b.accounts));
      case "stop-now": fleet.stopNow(String(b.id)); return done();
      case "listen": {
        if (!["local", "private", "home"].includes(b.mode)) return done("There is no such choice");
        fleet.listen(b.mode as Listen);
        await net.open();
        return done();
      }
      default: return [404, {}];
    }
  };
}
