// Pure geometry for the rail generator (ported from rail-generator.html).
// Triangles are [[x,y,z],[x,y,z],[x,y,z]].

export const MAX = 240;
export const IDS = ["rails", "panels", "pitch", "bay", "rw", "rw2", "sw", "tb", "th", "strut", "em", "rung"];
export const PRESETS = {
  v1: { rails: 2, panels: 8, pitch: 24, bay: 12, rw: 4, rw2: 4, sw: 2, tb: 1, th: 1, strut: 1.2, em: 4, rung: 1, flip: false, type: "single", rungs: true },
  s1: { rails: 2, panels: 12, pitch: 12, bay: 7, rw: 2.5, rw2: 2.5, sw: 1, tb: 2, th: 0, strut: 1, em: 2, rung: 0.8, flip: false, type: "single", rungs: true },
  s2: { rails: 2, panels: 12, pitch: 17.07, bay: 13.5, rw: 3.5, rw2: 3, sw: 1, tb: 3, th: 0, strut: 1, em: 2.5, rung: 0.85, flip: true, type: "single", rungs: true },
  s3: { rails: 3, panels: 9, pitch: 22, bay: 11, rw: 3, rw2: 3, sw: 1.5, tb: 2, th: 1, strut: 1.2, em: 3, rung: 1, flip: false, type: "double", rungs: true },
  v2: { rails: 2, panels: 10, pitch: 17.07, bay: 13.5, rw: 3.5, rw2: 3, sw: 1, tb: 3, th: 0, strut: 1, em: 2.5, rung: 0.85, flip: true, type: "single", rungs: true },
};

/** Preset values in the same shape as the form settings (numbers as strings). */
export function presetSettings(k) {
  const d = PRESETS[k]; if (!d) return null;
  const o = { type: d.type, rungs: d.rungs, flip: d.flip };
  IDS.forEach((i) => (o[i] = String(d[i])));
  return o;
}

export function params(s) {
  const p = {};
  IDS.forEach((i) => (p[i] = parseFloat(s[i]) || 0));
  p.rails = Math.max(2, Math.round(p.rails));
  p.panels = Math.max(1, Math.round(p.panels));
  p.type = s.type; p.rungs = s.rungs; p.flip = s.flip;
  return p;
}
export function railW(p, r) { return r == p.rails - 1 ? p.rw2 : p.rw; }
export function railX(p) { const xs = []; let x = 0; for (let r = 0; r < p.rails; r++) { xs.push(x); x += railW(p, r) + p.bay; } return xs; }
export function dims(p) { let W = (p.rails - 1) * p.bay; for (let r = 0; r < p.rails; r++) W += railW(p, r); return { W, L: 2 * p.em + p.panels * p.pitch, H: p.tb + p.th }; }
export function ok(p) { const d = dims(p); return d.W <= MAX && d.L <= MAX && (p.th <= 0 || (p.sw <= p.rw && p.sw <= p.rw2)) && p.bay > 0 && p.pitch > 0; }

/* ---------- geometry: extruded convex CCW polygons ---------- */
function prism(poly, z0, z1, out) {
  const n = poly.length;
  for (let i = 1; i < n - 1; i++) {
    out.push([[poly[0][0], poly[0][1], z1], [poly[i][0], poly[i][1], z1], [poly[i + 1][0], poly[i + 1][1], z1]]);
    out.push([[poly[0][0], poly[0][1], z0], [poly[i + 1][0], poly[i + 1][1], z0], [poly[i][0], poly[i][1], z0]]);
  }
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    out.push([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]]);
    out.push([[a[0], a[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]);
  }
}
function box(o, x0, x1, y0, y1, z0, z1) { prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, o); }
function bar(o, ax, ay, bx, by, w, z1) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2;
  prism([[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]], 0, z1, o);
}
export function build(p) {
  const T = [], { W, L, H } = dims(p), E = p.em, R = p.rails, xs = railX(p), sw = p.sw, flat = p.th <= 0;
  box(T, 0, W, 0, E, 0, p.tb); box(T, 0, W, L - E, L, 0, p.tb);
  if (!flat) {
    const oL = p.rw - Math.min(sw, p.rw), oR = p.rw2 - Math.min(sw, p.rw2);
    box(T, oL, W - oR, E / 2, E, p.tb, H); box(T, oL, W - oR, L - E, L - E / 2, p.tb, H);
  }
  for (let r = 0; r < R; r++) {
    const x0 = xs[r], x1 = x0 + railW(p, r);
    box(T, x0, x1, 0, L, 0, p.tb);
    if (flat) continue;
    let a = x0, b = x1;
    if (r == 0) { a = x1 - Math.min(sw, x1 - x0); } else if (r == R - 1) { b = x0 + Math.min(sw, x1 - x0); }
    box(T, a, b, E / 2, L - E / 2, p.tb, H);
  }
  for (let b = 0; b < R - 1; b++) {
    const xl = xs[b] + railW(p, b), xr = xs[b + 1];
    for (let k = 0; k < p.panels; k++) {
      const y0 = E + k * p.pitch, y1 = y0 + p.pitch;
      if (p.type == "double") { bar(T, xl, y0, xr, y1, p.strut, H); bar(T, xr, y0, xl, y1, p.strut, H); }
      else if ((k % 2 == 0) != p.flip) bar(T, xl, y0, xr, y1, p.strut, H); else bar(T, xr, y0, xl, y1, p.strut, H);
      if (p.rungs && k > 0) box(T, xl, xr, y0 - p.rung / 2, y0 + p.rung / 2, 0, H);
    }
  }
  return T;
}
export function normal(t) {
  const a = t[0], b = t[1], c = t[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
export function toSTL(T) {
  const buf = new ArrayBuffer(84 + 50 * T.length), v = new DataView(buf);
  v.setUint32(80, T.length, true); let o = 84;
  for (const t of T) {
    for (const vec of [normal(t), t[0], t[1], t[2]]) for (let i = 0; i < 3; i++) { v.setFloat32(o, vec[i], true); o += 4; }
    v.setUint16(o, 0, true); o += 2;
  }
  return buf;
}
