// Pure geometry for the Font to STL generator (ported from font-to-stl-generator.html).
// Everything that needs the parsed opentype font lives in createFontKit(font).
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

export const SYM = { "@": "At", "#": "Hash", "$": "Dollar", "%": "Percent", "&": "Ampersand", "*": "Asterisk", "+": "Plus", "-": "Minus", "=": "Equals", "/": "Slash", "\\": "Backslash", "!": "Exclamation", "?": "Question", ".": "Period", ",": "Comma", ":": "Colon", ";": "Semicolon", "(": "ParenLeft", ")": "ParenRight", "[": "BracketLeft", "]": "BracketRight", "{": "BraceLeft", "}": "BraceRight", "<": "Less", ">": "Greater", "_": "Underscore", "\"": "Quote", "'": "Apostrophe", "`": "Backtick", "~": "Tilde", "^": "Caret", "|": "Pipe" };
const rng = (a, n) => [...Array(n)].map((_, i) => String.fromCharCode(a.charCodeAt(0) + i));
export const CATS = { cap: ["01_Capital_Letters", "Capitals", rng("A", 26)], low: ["02_Small_Letters", "Small", rng("a", 26)], num: ["03_Numbers", "Numbers", rng("0", 10)], sym: ["04_Symbols", "Symbols", Object.keys(SYM)], word: ["05_Word_Wrap", "Words", []] };

export const pad = (n) => String(n).padStart(2, "0");
export const safe = (w) => (w.replace(/[^A-Za-z0-9]+/g, "_").slice(0, 24).replace(/^_|_$/g, "")) || "text";

/** Form settings (original input ids) -> numeric values used by the geometry (same shape as the original S()). */
export const toS = (f) => ({ W: +f.W, H: +f.H, T: +f.T, keep: f.keep, sc: +f.sc / 100, base: +f.base, bm: +f.bm, bev: +f.bev, seg: +f.seg, lim: +f.lim, cs: +f.cs, ws: +f.ws2, ls: +f.ls, ml: +f.ml, eng: f.eng, wm: f.wm, txt: f.txt });

/* ---------- font-independent geometry ---------- */
function contours(path, n) {
  const out = []; let c = [], x0 = 0, y0 = 0;
  for (const m of path.commands) {
    if (m.type == "M") { if (c.length) out.push(c); c = [[m.x, m.y]]; x0 = m.x; y0 = m.y; }
    else if (m.type == "L") { c.push([m.x, m.y]); x0 = m.x; y0 = m.y; }
    else if (m.type == "Q") { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; c.push([u * u * x0 + 2 * u * t * m.x1 + t * t * m.x, u * u * y0 + 2 * u * t * m.y1 + t * t * m.y]); } x0 = m.x; y0 = m.y; }
    else if (m.type == "C") { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; c.push([u * u * u * x0 + 3 * u * u * t * m.x1 + 3 * u * t * t * m.x2 + t * t * t * m.x, u * u * u * y0 + 3 * u * u * t * m.y1 + 3 * u * t * t * m.y2 + t * t * t * m.y]); } x0 = m.x; y0 = m.y; }
    else if (m.type == "Z") { if (c.length) out.push(c); c = []; }
  }
  if (c.length) out.push(c); return out;
}
const clean = (c) => {
  const o = []; for (const p of c) { const l = o[o.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 2e-3) o.push(p); }
  if (o.length > 1 && Math.hypot(o[0][0] - o.at(-1)[0], o[0][1] - o.at(-1)[1]) < 2e-3) o.pop(); return o;
};
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const V = (p) => p.map((q) => new THREE.Vector2(q[0], q[1]));
function ext(shapes, t, b, cs = 8) {
  const o = b > 0 ? { curveSegments: cs, depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 } : { curveSegments: cs, depth: t, bevelEnabled: false };
  const g = new THREE.ExtrudeGeometry(shapes, o); if (b > 0) g.translate(0, 0, b); return g;
}
function bbox(pos) { const a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], pos[i + k]); z[k] = Math.max(z[k], pos[i + k]); } return { min: a, size: z.map((v, k) => v - a[k]) }; }
function watertight(pos) {
  const q = (i) => pos[i] + "," + pos[i + 1] + "," + pos[i + 2], E = new Map();
  for (let i = 0; i < pos.length; i += 9) {
    const k = [q(i), q(i + 3), q(i + 6)];
    for (let j = 0; j < 3; j++) { const a = k[j], b = k[(j + 1) % 3]; if (a == b) continue; const e = a < b ? a + "|" + b : b + "|" + a; E.set(e, (E.get(e) || 0) + 1); }
  }
  let bad = 0; for (const v of E.values()) if (v % 2) bad++; return bad;
}
function finish(shapes, s) {
  const b = Math.min(s.bev, s.T / 3); const g = ext(shapes, s.T, b, s.seg); g.computeBoundingBox(); const bb = g.boundingBox;
  g.translate(-bb.min.x, -bb.min.y, 0); const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y; let pos = g.attributes.position.array;
  if (s.base > 0) {
    const m = s.bm, r = new THREE.Shape(V([[0, 0], [w + 2 * m, 0], [w + 2 * m, h + 2 * m], [0, h + 2 * m]])); const bg = ext([r], s.base, 0);
    g.translate(m, m, s.base - 0.01); const p2 = g.attributes.position.array, p1 = bg.attributes.position.array; pos = new Float32Array(p1.length + p2.length); pos.set(p1); pos.set(p2, p1.length);
  }
  const wn = s.base > 0 ? null : watertight(pos); return { pos, size: bbox(pos).size, wt: wn === null ? null : wn === 0, wn };
}
export function stl(pos) {
  const n = pos.length / 9, dv = new DataView(new ArrayBuffer(84 + n * 50)); dv.setUint32(80, n, true); let o = 84;
  for (let i = 0; i < pos.length; i += 9) {
    const u = [pos[i + 3] - pos[i], pos[i + 4] - pos[i + 1], pos[i + 5] - pos[i + 2]], v = [pos[i + 6] - pos[i], pos[i + 7] - pos[i + 1], pos[i + 8] - pos[i + 2]];
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(nx, ny, nz) || 1;
    [nx / l, ny / l, nz / l, ...pos.slice(i, i + 9)].forEach((x, k) => dv.setFloat32(o + k * 4, x, true)); o += 50;
  }
  return dv.buffer;
}

/* ---------- font-dependent geometry + models ---------- */
export function createFontKit(font) {
  function ref() { const b = font.charToGlyph("H").getBoundingBox(); return { h: b.y2 - b.y1 || font.unitsPerEm * 0.7, w: b.x2 - b.x1 || font.unitsPerEm * 0.7 }; }
  function K(s) { const r = ref(), sy = s.H * s.sc / r.h; return { sx: s.keep ? sy : s.W * s.sc / r.w, sy }; }
  function glyphSVG(g, sx, sy, ox, oy) {
    const f = (x, y) => (ox + x * sx).toFixed(4) + " " + (oy - y * sy).toFixed(4); let d = "";
    for (const m of g.getPath(0, 0, font.unitsPerEm).commands) d += m.type == "Z" ? "Z" : m.type + (m.type == "M" || m.type == "L" ? f(m.x, m.y) : m.type == "Q" ? f(m.x1, m.y1) + " " + f(m.x, m.y) : f(m.x1, m.y1) + " " + f(m.x2, m.y2) + " " + f(m.x, m.y));
    return d;
  }
  function glyphShapesDirect(g, sx, sy, ox, oy, n) {
    const cs = contours(g.getPath(0, 0, font.unitsPerEm), n).map((c) => clean(c.map((p) => [ox + p[0] * sx, oy - p[1] * sy]))).filter((c) => c.length > 2);
    if (!cs.length) return [];
    const ar = cs.map(area), big = ar.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0), sh = [], holes = [];
    cs.forEach((c, i) => (ar[i] * big > 0 ? sh.push({ o: c, h: [] }) : holes.push(c)));
    holes.forEach((h) => { let b = null; for (const s of sh) if (inside(h[0], s.o) && (!b || Math.abs(area(s.o)) < Math.abs(area(b.o)))) b = s; if (b) b.h.push(h); });
    return sh.map((s) => { const x = new THREE.Shape(V(s.o)); s.h.forEach((h) => x.holes.push(new THREE.Path(V(h)))); return x; });
  }
  function glyphShapes(g, sx, sy, ox, oy, n, eng) {
    if (eng == "direct") return glyphShapesDirect(g, sx, sy, ox, oy, n);
    const r = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${glyphSVG(g, sx, sy, ox, oy)}"/></svg>`);
    return r.paths.flatMap((p) => SVGLoader.createShapes(p));
  }
  function letterModel(ch, s) {
    const g = font.charToGlyph(ch), b = g.getBoundingBox(), r = ref(); let sy = s.H * s.sc / r.h, sx = sy;
    if (s.keep) { const gw = b.x2 - b.x1; if (gw > 0) sx = sy = Math.min(sy, s.W * s.sc / gw); } else sx = s.W * s.sc / r.w;
    const sh = glyphShapes(g, sx, sy, 0, 0, s.seg, s.eng); return sh.length ? finish(sh, s) : null;
  }
  function measure(w, s) {
    const k = K(s), gl = font.stringToGlyphs(w), ch = []; let x = 0;
    gl.forEach((g, i) => { ch.push({ g, x }); x += g.advanceWidth * k.sx + s.cs; if (gl[i + 1]) x += font.getKerningValue(g, gl[i + 1]) * k.sx; });
    return { ch, w: x - s.cs };
  }
  const pitch = (s) => s.H * s.sc * 1.5 + s.ls;
  function wrapLines(text, s) {
    const k = K(s), W = Math.min(s.ml, s.lim), sp = font.charToGlyph(" ").advanceWidth * k.sx + s.ws, lines = [];
    for (const para of text.split("\n")) {
      let line = [], x = 0;
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const m = measure(w, s), pcs = [];
        if (m.w > W) { let a = 0; for (let i = 1; i <= m.ch.length; i++) { const e = i < m.ch.length ? m.ch[i].x : m.w; if (e - m.ch[a].x > W && i - 1 > a) { pcs.push([a, i - 1]); a = i - 1; } } pcs.push([a, m.ch.length]); } else pcs.push([0, m.ch.length]);
        for (const [a, b] of pcs) {
          const x0 = m.ch[a].x, e = b < m.ch.length ? m.ch[b].x - s.cs : m.w, pw = e - x0, px = line.length ? x + sp : 0;
          if (line.length && px + pw > W) { lines.push(line); line = []; x = 0; }
          const xx = line.length ? x + sp : 0; line.push({ x: xx, ch: m.ch.slice(a, b).map((c) => ({ g: c.g, x: c.x - x0 })) }); x = xx + pw;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function linesModel(lines, s) {
    const k = K(s), sh = [];
    lines.forEach((ln, li) => ln.forEach((w) => w.ch.forEach((c) => sh.push(...glyphShapes(c.g, k.sx, k.sy, w.x + c.x, -li * pitch(s), s.seg, s.eng)))));
    return sh.length ? finish(sh, s) : null;
  }
  function items(cat, s) {
    if (cat != "word") return CATS[cat][2].map((ch) => ({ ch, file: (cat == "sym" ? SYM[ch] : ch) + ".stl", label: cat == "sym" ? SYM[ch] : ch, miss: font.charToGlyph(ch).index === 0, build: () => letterModel(ch, s) }));
    const out = [], mode = s.wm, txt = s.txt;
    if (mode != "layout") txt.split(/\s+/).filter(Boolean).forEach((w, i) => out.push({ file: `Word_${pad(i + 1)}_${safe(w)}.stl`, label: w, word: 1, build: () => linesModel([[{ x: 0, ch: measure(w, s).ch }]], s) }));
    if (mode != "words") {
      const L = wrapLines(txt, s), per = Math.max(1, Math.floor((s.lim - 2 * (s.base ? s.bm : 0)) / pitch(s))), n = Math.ceil(L.length / per) || 0;
      for (let i = 0; i < n; i++) out.push({ file: `Layout_Part_${pad(i + 1)}_of_${pad(n)}.stl`, label: `Layout ${i + 1}/${n}`, word: 1, build: () => linesModel(L.slice(i * per, (i + 1) * per), s) });
    }
    return out;
  }
  function over(it, s) {
    if (it.word || it.miss) return false; const g = font.charToGlyph(it.ch), b = g.getBoundingBox(), r = ref(), sy = s.H * s.sc / r.h;
    let sx = s.keep ? sy : s.W * s.sc / r.w, y = sy; if (s.keep) { const gw = b.x2 - b.x1; if (gw > 0) sx = y = Math.min(sy, s.W * s.sc / gw); }
    const m = s.base ? 2 * s.bm : 0; return Math.max((b.x2 - b.x1) * sx, (b.y2 - b.y1) * y) + m > s.lim || s.T + s.base > s.lim;
  }
  return { items, over };
}
