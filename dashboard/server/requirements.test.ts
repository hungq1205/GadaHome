import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every dashboard requirement is tested or listed as not tested", () => {
  const wanted = [...read("openspec/changes/connect-dashboard/specs/dashboard/spec.md").matchAll(/^### Requirement: (.+)$/gm)].map((m) => m[1]);
  const tested = new Set<string>();
  for (const dir of ["dashboard/src", "dashboard/server"])
    for (const f of readdirSync(new URL(`../../${dir}`, import.meta.url)).filter((f) => f.endsWith(".test.ts"))) {
      const code = read(`${dir}/${f}`);
      for (const [, title] of code.matchAll(/^test\("((?:DSH|ARC)-[^"]+)"/gm)) tested.add(title.split(": ")[0]);
      for (const [, name] of code.matchAll(/^\/\/ also: (.+)$/gm)) tested.add(name.trim());
    }
  const listed = [...read("docs/dashboard.md").split("\n## Not tested\n")[1].matchAll(/^- ([^:\n]+)/gm)].map((m) => m[1]);
  assert.deepEqual([...tested].filter((n) => !wanted.includes(n)), []);
  assert.deepEqual(wanted.filter((n) => tested.has(n) === listed.includes(n)), []);
});
