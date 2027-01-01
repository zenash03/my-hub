import assert from "node:assert/strict";
import { test } from "node:test";
import { decode, encode } from "./codec.js";
import { nextId } from "./ids.js";
import { mergeSettings } from "./toolHandle.js";

const jan = new Date(2027, 0, 15);

test("IDs count per module and month, and gaps are not refilled", () => {
  assert.equal(nextId("RAIL", [], jan), "RAIL-2701-001");
  assert.equal(nextId("RAIL", ["RAIL-2701-003", "RAIL-2612-009", "TIRE-2701-007"], jan), "RAIL-2701-004");
  assert.throws(() => nextId("RAIL", ["RAIL-2701-999"], jan));
});

test("export codes round-trip, also when wrapped or given a lowercase prefix", () => {
  const settings = { txt: "CAFÉ 🛞\nline 2", n: 1.5, on: true, cells: [["d", "o"]] };
  const code = encode("FONT", settings);
  assert.deepEqual(decode(code), { code: "FONT", settings });
  assert.deepEqual(decode(` ${code.slice(0, 20)}\n${code.slice(20)} `), { code: "FONT", settings });
  assert.deepEqual(decode(code.replace("FONT", "font")), { code: "FONT", settings });
});

test("damaged codes are rejected", () => {
  const code = encode("RAIL", { rails: "3", panels: "12" });
  for (const bad of ["", "RAIL", "RAIL:", "RAIL:abc", code.slice(0, -12), encode("RAIL", [1]), encode("RAIL", null)]) assert.equal(decode(bad), null, bad);
});

test("mergeSettings keeps known keys in the tool's own types", () => {
  const d = { W: "60", on: true, cells: [["d"]], seed: 7 };
  assert.deepEqual(mergeSettings(d, { W: 80, on: false, cells: "x", seed: null, extra: 1 }), { W: "80", on: false, cells: [["d"]], seed: 7 });
  assert.deepEqual(mergeSettings(d, undefined), d);
});
