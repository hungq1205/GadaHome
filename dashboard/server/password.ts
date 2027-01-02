/**
 * The owner's password. Only a scrypt hash is kept, in a file outside the repository that only the owner can read.
 * Run this file (`npm run password`) to set it: it is typed in the terminal and not shown.
 */
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";

export const LEAST = 8;
export const passwordFile = () => process.env.GADA_PASSWORD_FILE ?? join(homedir(), ".config/gada-dashboard/password");
/** Where the hashes of the sign-ins are kept, so a restart signs nobody out. */
export const SESSIONS = join(dirname(passwordFile()), "sessions.json");
const hash = (password: string, salt: Buffer) => new Promise<Buffer>((done, fail) => scrypt(password.normalize("NFC"), salt, 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 2 ** 27 }, (e, key) => (e ? fail(e) : done(key))));

export async function setPassword(password: string, file = passwordFile()) {
  if (password.length < LEAST) throw new Error(`Use at least ${LEAST} characters`);
  const salt = randomBytes(16), line = `${salt.toString("hex")}:${(await hash(password, salt)).toString("hex")}\n`;
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(`${file}.new`, line, { mode: 0o600 });
  renameSync(`${file}.new`, file);
  rmSync(join(dirname(file), "sessions.json"), { force: true });   // a new password signs every device out
}
/** Null when none is set. A file that cannot be understood is an error, never "no password". */
export function savedPassword(file = passwordFile()): ((password: string) => Promise<boolean>) | null {
  if (!existsSync(file)) return null;
  const m = readFileSync(file, "utf8").trim().match(/^([0-9a-f]{32}):([0-9a-f]{64})$/);
  if (!m) throw new Error(`The password file is damaged: ${file}`);
  const salt = Buffer.from(m[1], "hex"), key = Buffer.from(m[2], "hex");
  return async (password) => timingSafeEqual(await hash(password, salt), key);
}

function ask(question: string) {
  return new Promise<string>((done) => {
    const { stdin, stdout } = process; let text = "";
    stdout.write(question); stdin.setRawMode(true); stdin.setEncoding("utf8"); stdin.resume();
    const on = (keys: string) => {
      for (const k of keys) {
        if (k === "\u0003") { stdout.write("\n"); process.exit(130); }
        if (k === "\r" || k === "\n") { stdin.off("data", on); stdin.setRawMode(false); stdin.pause(); stdout.write("\n"); return done(text); }
        if (k === "\u007f" || k === "\b") text = [...text].slice(0, -1).join(""); else if (k >= " ") text += k;
      }
    };
    stdin.on("data", on);
  });
}
if (import.meta.main) {
  if (!process.stdin.isTTY) { console.error("Run this in a terminal"); process.exit(1); }
  const password = await ask(`New password, at least ${LEAST} characters: `);
  if (password.length < LEAST) { console.error("Too short, nothing was changed"); process.exit(1); }
  if (password !== (await ask("Again: "))) { console.error("They differ, nothing was changed"); process.exit(1); }
  await setPassword(password);
  try { execFileSync("systemctl", ["--user", "restart", "gada-dashboard"], { stdio: "ignore" }); console.log("Password set. The dashboard now opens from other devices too, with this password."); }
  catch { console.log("Password set. Start the dashboard again to use it."); }
}
