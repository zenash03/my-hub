// Pure geometry for the 1/64 cabinet generator (ported from drawer_custom.html).
// All values in model millimetres. Triangle soups are flat [x,y,z,...] arrays.

export function addBox(a, x0, y0, z0, x1, y1, z1) {
  if (x1 - x0 <= 0 || y1 - y0 <= 0 || z1 - z0 <= 0) return;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]].forEach((f) => {
    [[0, 1, 2], [0, 2, 3]].forEach((t) => t.forEach((i) => a.push(...v[f[i]])));
  });
}

/** Settings (keyed by the original input ids) -> derived model parameters. */
export function params(s) {
  const g = (id) => parseFloat(s[id]);
  const sc = g("S") || 64, k = 10 / sc;
  const p = { W: g("W") * k, H: g("H") * k, D: g("D") * k, C: Math.max(1, Math.round(g("C"))), R: Math.max(1, Math.round(g("R"))), t: g("T"), cl: g("CL") };
  p.cw = (p.W - 2 * p.t - (p.C - 1) * p.t) / p.C;
  p.ch = (p.H - 2 * p.t - (p.R - 1) * p.t) / p.R;
  p.dw = p.cw - 2 * p.cl; p.dh = p.ch - 2 * p.cl; p.dd = p.D - p.t - p.cl;
  return p;
}

export const drawerOk = (p) => p.dw > 2 * p.t + 0.4 && p.dh > 2 * p.t + 0.4 && p.dd > 2 * p.t;

export function carcass(p) {
  const a = [], { W, H, D, t, C, R, cw, ch } = p;
  addBox(a, 0, 0, 0, W, H, t);
  addBox(a, 0, t, t, t, H - t, D); addBox(a, W - t, t, t, W, H - t, D);
  addBox(a, 0, 0, t, W, t, D); addBox(a, 0, H - t, t, W, H, D);
  for (let c = 1; c < C; c++) { const x = t + c * cw + (c - 1) * t; addBox(a, x, t, t, x + t, H - t, D); }
  for (let r = 1; r < R; r++) { const y = H - t - r * (ch + t); addBox(a, t, y, t, W - t, y + t, D); }
  return a;
}

export function drawer(p) {
  const a = [], { dw, dh, dd, t } = p;
  addBox(a, 0, 0, 0, dw, t, dd);
  addBox(a, 0, t, 0, t, dh, dd); addBox(a, dw - t, t, 0, dw, dh, dd);
  addBox(a, t, t, 0, dw - t, dh, t);
  const z0 = dd - t;
  if (dh >= 2.6 && dw >= 3) {
    const sw = Math.min(dw * 0.45, dw - 2 * t - 0.8), sh = 0.6, cy = dh * 0.62;
    const sx0 = (dw - sw) / 2, sx1 = sx0 + sw, sy0 = cy - sh / 2, sy1 = cy + sh / 2;
    addBox(a, t, t, z0, dw - t, sy0, dd); addBox(a, t, sy1, z0, dw - t, dh, dd);
    addBox(a, t, sy0, z0, sx0, sy1, dd); addBox(a, sx1, sy0, z0, dw - t, sy1, dd);
  } else addBox(a, t, t, z0, dw - t, dh, dd);
  return a;
}

export function cellOrigin(p, r, c) {
  return [p.t + c * (p.cw + p.t) + p.cl, p.H - p.t - (r + 1) * p.ch - r * p.t + p.cl, p.t];
}

export function xf(arr, f, dx = 0, dy = 0) {
  const out = []; for (let i = 0; i < arr.length; i += 3) { const q = f(arr[i], arr[i + 1], arr[i + 2]); out.push(q[0] + dx, q[1] + dy, q[2]); } return out;
}

/** Drawer rotated to print upright (front face down). */
export const drawerPrint = (a, p) => xf(a, (x, y, z) => [x, p.dd - z, y]);
