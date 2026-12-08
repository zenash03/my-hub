// Pure geometry for the tire stack generator (ported from tire_stack_generator.html).

export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** Settings (original input ids) -> model values in mm. */
export function params(s) {
  const g = (id) => parseFloat(s[id]), k = 10 / (g("S") || 64);
  const n = Math.max(1, Math.round(g("N"))) || 1;
  const ro = g("OD") * k / 2, ri = Math.min(g("ID") * k / 2, ro - 1), w = g("WD") * k;
  return { k, n, ro, ri, w, td: g("TD"), tn: Math.round(g("TN")), fu: g("FU"), amt: g("J") / 100 * ro * 0.25, tilt: g("TL") / 10 };
}

/* tire revolved about Y axis; closed profile loop in (r,y) */
export function tireGeo(ro, ri, w, td, tn) {
  const cr = Math.min(w * 0.3, (ro - ri) * 0.25), A = 5, M = 16, pts = [];
  const arc = (cx, cy, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push({ r: cx + cr * Math.cos(a), y: cy + cr * Math.sin(a) }); } };
  pts.push({ r: ri + cr, y: -w / 2 });
  arc(ro - cr, -w / 2 + cr, -90, 0, A);
  for (let j = 0; j < M; j++) pts.push({ r: ro, y: -w / 2 + cr + (w - 2 * cr) * j / M, t: 1 });
  arc(ro - cr, w / 2 - cr, 0, 90, A);
  pts.push({ r: ro - cr, y: w / 2 });
  arc(ri + cr, w / 2 - cr, 90, 180, A);
  pts.push({ r: ri, y: w / 2 - cr });
  arc(ri + cr, -w / 2 + cr, 180, 270, A);
  const NS = tn * 8, NP = pts.length, V = [];
  for (let k = 0; k < NS; k++) {
    const th = k / NS * Math.PI * 2, row = [];
    pts.forEach((p) => {
      let r = p.r;
      if (p.t) { const u = p.y / (w / 2 - cr), g = sstep(0.5, 0.8, Math.cos(tn * th - 2.2 * Math.abs(u))); r -= td * g; }
      row.push([r * Math.cos(th), p.y, r * Math.sin(th)]);
    });
    V.push(row);
  }
  const out = [];
  for (let k = 0; k < NS; k++) {
    const k2 = (k + 1) % NS;
    for (let m = 0; m < NP; m++) {
      const m2 = (m + 1) % NP, a = V[k][m], b = V[k][m2], c = V[k2][m2], d = V[k2][m];
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return out;
}
