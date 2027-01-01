// Settings IDs: <MODULE>-<YYMM>-<NNN>, e.g. RAIL-2612-001.
// NNN restarts at 001 every month, per module.
export const ID_RE = /^([A-Z]{3,4})-(\d{4})-(\d{3})$/;

const two = (n) => String(n).padStart(2, "0");
export const yymm = (d = new Date()) => two(d.getFullYear() % 100) + two(d.getMonth() + 1);
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

// Next ID after the highest one in usedIds for this module and month. Gaps are never refilled.
export function nextId(code, usedIds, date = new Date()) {
  const month = yymm(date);
  let max = 0;
  for (const id of usedIds) {
    const m = ID_RE.exec(id);
    if (m && m[1] === code && m[2] === month) max = Math.max(max, Number(m[3]));
  }
  if (max >= 999) throw new Error(`All 999 ${code} IDs for this month are used.`);
  return `${code}-${month}-${String(max + 1).padStart(3, "0")}`;
}
