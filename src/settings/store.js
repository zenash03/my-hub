// Saved settings come from two places:
//  - presets/<MODULE>.json in the repo: permanent, available on every device ("hub")
//  - localStorage: saved with the Save button, this browser only ("browser")
import { findToolByCode } from "../registry.js";
import { decode } from "./codec.js";
import { ID_RE, isoDate, nextId } from "./ids.js";

const KEY = "hub-settings";
const files = import.meta.glob("../../presets/*.json", { eager: true, import: "default" });
const presets = Object.assign({}, ...Object.values(files));

// { items: { [id]: { name, saved, settings } }, used: [last ID per module and month] }
// `used` keeps removed IDs from being handed out again.
function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return { items: v?.items || {}, used: v?.used || [] };
  } catch { return { items: {}, used: [] }; }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const moduleOf = (id) => id.split("-")[0];

// Newest first. A browser copy disappears from the list once the identical design is in the Hub.
export function listSaved(code) {
  const { items } = readLocal();
  const rows = [
    ...Object.entries(presets).map(([id, e]) => ({ ...e, id, where: "hub" })),
    ...Object.entries(items).filter(([id, e]) => !same(presets[id]?.settings, e.settings)).map(([id, e]) => ({ ...e, id, where: "browser" })),
  ];
  return rows
    .filter((r) => (code ? moduleOf(r.id) === code : findToolByCode(moduleOf(r.id))))
    .sort((a, b) => b.id.slice(-8).localeCompare(a.id.slice(-8)) || a.id.localeCompare(b.id));
}

export function suggestId(code) {
  const { items, used } = readLocal();
  return nextId(code, [...Object.keys(presets), ...Object.keys(items), ...used]);
}

// Throws when the browser refuses to store it (private mode, storage full).
export function saveLocal(code, name, settings) {
  const id = suggestId(code);
  const { items, used } = readLocal();
  items[id] = { name, saved: isoDate(), settings };
  const last = [...used.filter((u) => u.slice(0, -4) !== id.slice(0, -4)), id];
  localStorage.setItem(KEY, JSON.stringify({ items, used: last }));
  return id;
}

export function removeLocal(id) {
  const { items, used } = readLocal();
  delete items[id];
  localStorage.setItem(KEY, JSON.stringify({ items, used }));
}

// Turns what was typed (ID or export code) into { tool, settings, label } or { error }.
export function resolve(text) {
  const id = text.trim().toUpperCase();
  const m = ID_RE.exec(id);
  if (m) {
    const tool = findToolByCode(m[1]);
    if (!tool) return { error: `No tool has the code ${m[1]}.` };
    const entry = presets[id] || readLocal().items[id];
    if (!entry) return { error: `${id} isn't stored in the Hub or saved in this browser. If you saved it on another device, paste its code instead.` };
    return { tool, settings: entry.settings, label: id };
  }
  if (/^[A-Z]{3,4}-\d{4}-./i.test(text.trim())) {
    return { error: "That looks like the tool's own settings code. Paste it into the Settings code box inside the tool." };
  }
  const d = decode(text);
  if (!d) return { error: "Not a Settings ID or a complete export code." };
  const tool = findToolByCode(d.code);
  return tool ? { tool, settings: d.settings, label: `${d.code} code` } : { error: `No tool has the code ${d.code}.` };
}
