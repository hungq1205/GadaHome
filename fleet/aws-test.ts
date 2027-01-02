/**
 * Takes one AWS machine from creation to shutdown with the sample job, from the computer that has the AWS sign-in:
 *   node aws-test.ts                                   says which account and region it would use, and does nothing
 *   node aws-test.ts --account <id> [--terminate]      creates a t3.micro, installs the worker, runs the job, shuts it down
 * The machine reaches a coordinator started here through SSH, so nothing at home is opened and no account is needed for a
 * private network. It needs the `aws` and `ssh` commands. The real coordinator and its data are not touched.
 */
import { execFile, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { isIPv4 } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { coordinator } from "./coordinator.ts";
import { fleetServer } from "./server.ts";

export type Deps = {
  /** Runs a command and returns what it printed. */
  run: (command: string, args: string[]) => Promise<string>;
  /** This computer's addresses as the internet sees them: a connection with two lines has two. */
  ips: () => Promise<string[]>;
  /** A coordinator on this computer, and the tunnel that brings it to the machine. */
  coordinator: (ssh: string[]) => Promise<{ code: string; /** Runs the sample job to the end. Returns what was kept. */ drive: () => Promise<{ items: number; done: number; jobs: number }>; close: () => void }>;
  pause: (ms: number) => Promise<unknown>;
  log: (line: string) => void;
};
export type Options = { region: string; profile?: string; account?: string; terminate?: boolean; /** More addresses of this computer to let in. */ allow?: string[]; /** Where the key to the machine is kept. */ dir: string; name: string };

const AMI = "/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id";
/** Switches itself off even if this computer never comes back to do it. */
const DEADMAN = "#!/bin/sh\nshutdown -h +45\n";
const NODE = [
  "set -e", "cd /tmp", "base=https://nodejs.org/dist/latest-v24.x", "curl -fsSLO $base/SHASUMS256.txt",
  "f=$(grep -o 'node-v24[0-9.]*-linux-x64.tar.xz' SHASUMS256.txt | head -1)", "curl -fsSLO $base/$f",
  "grep \" $f\\$\" SHASUMS256.txt | sha256sum -c -", "sudo tar -xJf $f -C /usr/local --strip-components=1", "node --version",
].join("; ");

export async function awsTest(o: Options, deps: Deps) {
  const aws = async (...args: string[]) => (await deps.run("aws", [...args, "--region", o.region, ...(o.profile ? ["--profile", o.profile] : []), "--output", "json"])).trim();
  const json = async (...args: string[]) => JSON.parse(await aws(...args));

  const { Account } = await json("sts", "get-caller-identity");
  deps.log(`Account ${Account}, region ${o.region}.`);
  if (o.account !== Account) {
    deps.log(o.account ? `That is not the account you named (${o.account}). Nothing was created.` : `Nothing was created. To go ahead: node aws-test.ts --region ${o.region} --account ${Account}`);
    deps.log("It creates one t3.micro, about $0.02 an hour while on, and switches it off when done.");
    return { ok: !o.account, created: false };
  }

  let instance = "", group = "", keyed = false, here: Awaited<ReturnType<Deps["coordinator"]>> | null = null, ok = false, closing: Promise<void> | null = null;
  const key = join(o.dir, "key");
  const shut = () => (closing ??= (async () => {
    here?.close();
    const left: string[] = [];
    try {
      if (instance) {
        const end = o.terminate ? "terminate" : "stop";
        await aws("ec2", `${end}-instances`, "--instance-ids", instance);
        await aws("ec2", "wait", o.terminate ? "instance-terminated" : "instance-stopped", "--instance-ids", instance);
        deps.log(`Machine ${instance} is ${o.terminate ? "deleted" : "stopped"}.`);
        if (!o.terminate) left.push(`the stopped machine ${instance} and its 8 GB disk, about $0.80 a month`, `its key pair and firewall group ${o.name}, free`, `to delete it: aws ec2 terminate-instances --instance-ids ${instance} --region ${o.region}`);
      }
      // a stopped machine keeps these
      if (!instance || o.terminate) {
        if (group) await aws("ec2", "delete-security-group", "--group-id", group);
        if (keyed) await aws("ec2", "delete-key-pair", "--key-name", o.name);
      }
    } catch (e) {
      ok = false;
      left.push(`CHECK THE AWS CONSOLE: shutting down failed (${(e as Error).message.trim()}). Machine: ${instance || "none"}, firewall group: ${group || "none"}, key pair: ${keyed ? o.name : "none"}`);
    }
    deps.log(left.length ? `Left in AWS:\n${left.map((l) => `  - ${l}`).join("\n")}` : "Nothing is left in AWS.");
  })());

  try {
    const ami = (await json("ssm", "get-parameter", "--name", AMI)).Parameter.Value as string;
    mkdirSync(o.dir, { recursive: true, mode: 0o700 });
    await deps.run("ssh-keygen", ["-t", "ed25519", "-N", "", "-q", "-f", key]);
    await aws("ec2", "import-key-pair", "--key-name", o.name, "--public-key-material", `fileb://${key}.pub`);
    keyed = true;
    group = (await json("ec2", "create-security-group", "--group-name", o.name, "--description", "Gada fleet test: SSH from one address")).GroupId;
    const from = [...new Set([...(await deps.ips()), ...(o.allow ?? [])])];
    if (!from.length || !from.every((ip) => isIPv4(ip))) throw new Error(`Not an address to let in: ${from.join(", ") || "none found"}`);
    for (const ip of from) await aws("ec2", "authorize-security-group-ingress", "--group-id", group, "--protocol", "tcp", "--port", "22", "--cidr", `${ip}/32`);
    instance = (await json("ec2", "run-instances", "--image-id", ami, "--instance-type", "t3.micro", "--count", "1", "--key-name", o.name, "--security-group-ids", group,
      "--credit-specification", "CpuCredits=standard", "--user-data", DEADMAN,
      "--tag-specifications", `ResourceType=instance,Tags=[{Key=Name,Value=${o.name}}]`, `ResourceType=volume,Tags=[{Key=Name,Value=${o.name}}]`)).Instances[0].InstanceId;
    deps.log(`Created ${instance}. Waiting for it to start.`);
    await aws("ec2", "wait", "instance-running", "--instance-ids", instance);
    const host = (await json("ec2", "describe-instances", "--instance-ids", instance)).Reservations[0].Instances[0].PublicIpAddress as string;
    if (!host) throw new Error("The machine has no public address");
    const ssh = ["-i", key, "-o", "StrictHostKeyChecking=accept-new", "-o", `UserKnownHostsFile=${join(o.dir, "known_hosts")}`, "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", `ubuntu@${host}`];
    const remote = (command: string) => deps.run("ssh", [...ssh, command]);
    for (let n = 1; ; n++) {
      try { await remote("true"); break; }
      catch (e) {
        if (n >= 30) throw new Error(`${(e as Error).message.trim()}\nSSH was let in from ${from.join(", ")} only. If your internet has another address, add it with --allow <address>`);
        await deps.pause(5000);
      }
    }
    deps.log("It answers. Installing Node.");
    await remote(NODE);
    here = await deps.coordinator(ssh);
    deps.log("Installing the worker.");
    await remote(`curl -fsSL http://127.0.0.1:3001/install.sh | sh -s -- ${here.code} --name aws-test`);
    deps.log("Running the sample job.");
    const got = await here.drive();
    ok = got.jobs > 0 && got.done === got.jobs;
    deps.log(`${got.done} of ${got.jobs} jobs done, ${got.items} items reached the coordinator.`);
  } catch (e) {
    deps.log(`The test failed: ${(e as Error).message.trim()}`);
  } finally {
    await shut();
  }
  return { ok, created: !!instance };
}

const real = (dir: string): Deps => ({
  run: (command, args) => new Promise((done, fail) => execFile(command, args, { timeout: 15 * 60_000, maxBuffer: 1e7 }, (e, out, err) => (e ? fail(new Error(`${command} ${args.slice(0, 2).join(" ")}: ${err.trim() || e.message}`)) : done(out)))),
  // asked several times, each on a connection of its own, as two lines take turns
  async ips() {
    const seen = new Set<string>();
    for (let n = 0; n < 8; n++) seen.add((await (await fetch("https://checkip.amazonaws.com", { headers: { connection: "close" }, signal: AbortSignal.timeout(15_000) })).text()).trim());
    return [...seen];
  },
  async coordinator(ssh) {
    const fleet = coordinator(join(dir, "coordinator")), net = fleetServer(fleet, 0);
    await net.open();
    const tunnel = spawn("ssh", ["-N", "-o", "ExitOnForwardFailure=yes", "-o", "ServerAliveInterval=15", "-R", `3001:127.0.0.1:${net.port()}`, ...ssh], { stdio: ["ignore", "inherit", "inherit"] });
    await wait(5000);
    if (tunnel.exitCode !== null) { net.close(); throw new Error("The tunnel did not open"); }
    return {
      code: fleet.invite().code,
      async drive() {
        const wrong = fleet.runNow("sample", 1);
        if (wrong) throw new Error(wrong);
        for (let n = 0; ; n++) {
          const v = fleet.view(), done = v.jobs.filter((j) => j.state === "done").length;
          if ((done === v.jobs.length || v.jobs.some((j) => j.state === "failed")) || n >= 60) return { items: v.total.sample ?? 0, done, jobs: v.jobs.length };
          await wait(5000);
        }
      },
      close() { tunnel.kill(); net.close(); },
    };
  },
  pause: (ms) => wait(ms),
  log: (line) => console.log(line),
});

if (process.argv[1]?.endsWith("aws-test.ts")) {
  const { values } = parseArgs({ options: { region: { type: "string", default: "ap-southeast-1" }, profile: { type: "string" }, account: { type: "string" }, terminate: { type: "boolean" }, allow: { type: "string", multiple: true } } });
  const name = `gada-fleet-test-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`, dir = join(homedir(), ".config", "gada-fleet-aws", name);
  const { ok } = await awsTest({ ...values, region: values.region!, dir, name }, real(dir));
  process.exit(ok ? 0 : 1);
}
