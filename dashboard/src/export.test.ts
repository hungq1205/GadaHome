/** What an export holds, checked without the page. */
import assert from "node:assert/strict";
import test from "node:test";
import { db } from "./data.ts";
import { collectedIn, dateOf, EXPORTERS, toCSV, toExport, toJSON } from "./export.ts";

/** Reads a CSV back the way a sheet does. */
function parse(csv: string) {
  const rows: string[][] = [[""]]; let quoted = false;
  for (let i = 1; i < csv.length; i++) {
    const c = csv[i], row = rows.at(-1)!;
    if (quoted) { if (c !== '"') row[row.length - 1] += c; else if (csv[i + 1] === '"') { row[row.length - 1] += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\r" && csv[i + 1] === "\n") { i++; rows.push([""]); }
    else row[row.length - 1] += c;
  }
  rows.pop();
  const [head, ...lines] = rows;
  return lines.map((l) => { assert.equal(l.length, head.length); return Object.fromEntries(head.map((h, i) => [h, l[i]])); });
}
const all = db.posts.map(toExport);

test("DSH-14 A sheet or JSON: a CSV has one line for each room, and a post without rooms still has one", () => {
  const rows = parse(toCSV(all));
  assert.equal(rows.length, all.reduce((n, p) => n + Math.max(1, p.rooms.length), 0));
  const three = all.find((p) => p.rooms.length === 3)!, mine = rows.filter((r) => r.post_id === String(three.post_id));
  assert.deepEqual(mine.map((r) => r.room), ["1", "2", "3"]);
  assert.ok(mine.every((r) => r.text === three.text && r.group === three.group));
  assert.equal(new Set(rows.map((r) => r.post_id)).size, db.posts.length);
  assert.ok(rows.some((r) => r.room === ""));
});
test("DSH-15 A sheet opens right: a CSV opens in Excel with Vietnamese letters, line breaks and commas whole", () => {
  const csv = toCSV(all);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  for (const r of parse(csv)) assert.equal(r.text.replace(/^'/, ""), all.find((p) => String(p.post_id) === r.post_id)!.text);
});
test("text from a post never runs as a formula, and a phone number keeps its first 0", () => {
  const [p] = all, made = { ...p, text: '=HYPERLINK("http://example.com","x")', rooms: [{ ...all.find((x) => x.rooms.length)!.rooms[0], fields: { phone: "0900000001", address: "+cmd", price_from: 3000000 } }] };
  const [r] = parse(toCSV([made]));
  assert.ok(r.text.startsWith("'=")); assert.equal(r.address, "'+cmd"); assert.equal(r.phone, "0900 000 001"); assert.equal(r.price_from, "3000000");
});
test("JSON keeps the rooms inside their post, and a hidden price as written", () => {
  const back = JSON.parse(toJSON(all));
  assert.deepEqual(back, all);
  assert.ok(back.some((p: (typeof all)[number]) => p.rooms.some((r) => r.fields.price_from_text === "5x" && r.missing.includes("price"))));
});
test("DSH-13 Posts can be exported: a time range takes posts collected on its days, both ends included", () => {
  assert.equal(dateOf(0), "2026-12-31"); assert.equal(dateOf(31), "2026-11-30");
  const day = (d: number) => collectedIn(db.posts, { from: dateOf(d), to: dateOf(d) });
  for (const d of [0, 3]) { assert.ok(day(d).length); assert.deepEqual(day(d), db.posts.filter((p) => p.seen.some((s) => s.day === d))); }
  assert.equal(collectedIn(db.posts, null).length, db.posts.length);
  assert.equal(collectedIn(db.posts, { from: "2020-01-01", to: "2020-01-02" }).length, 0);
  // collected again later: found by either day, and only in the group it was seen in then
  const p = db.posts.find((x) => x.seen.length > 1 && x.seen[0].day !== x.seen.at(-1)!.day && x.seen[0].group !== x.seen.at(-1)!.group)!, [last, first] = [p.seen[0], p.seen.at(-1)!];
  assert.ok(day(last.day).includes(p) && day(first.day).includes(p));
  assert.ok(!collectedIn(db.posts, { from: dateOf(first.day), to: dateOf(first.day) }, new Set([last.group])).includes(p));
});
test("DSH-16 The owner chooses where to: only the file exporter works, and one that is off refuses", async () => {
  assert.deepEqual(EXPORTERS.filter((e) => e.ready).map((e) => e.id), ["file"]);
  await assert.rejects(EXPORTERS.find((e) => e.id === "database")!.send([], "JSON"));
});
