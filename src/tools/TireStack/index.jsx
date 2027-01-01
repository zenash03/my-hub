// TIRE: Miniature Tire Stack Generator (React port of tire_stack_generator.html).
// Settings keys match the original input ids: OD ID WD N S FU ST J TL TN TD, plus `colors` and `seed`.
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { params, rng, tireGeo } from "./geometry.js";
import { saveBlob, stlBytes, zip } from "../_shared/files.js";
import { mergeSettings, useToolHandle } from "../../settings/toolHandle.js";
import "./tire.css";

export const defaults = {
  OD: "65", ID: "40", WD: "20",
  N: "4", S: "64", FU: "0.15",
  ST: "rand", J: "35", TL: "15",
  TN: "30", TD: "0.2",
  colors: ["#f4f4f0", "#1a1a1a", "#f4f4f0", "#1a1a1a"],
  seed: 7,
};

const FIT_KEYS = ["OD", "ID", "WD", "N", "S", "FU", "TN", "TD"];
const PRE = { k: ["#1a1a1a"], w: ["#f4f4f0"], r: ["#d62020"], rw: ["#d62020", "#f4f4f0"], kw: ["#f4f4f0", "#1a1a1a"] };

function fitColors(colors, n) {
  const c = colors.slice(0, n);
  while (c.length < n) c.push("#1a1a1a");
  return c;
}

export default function TireStack({ initialSettings, onHandle }) {
  const [s, setS] = useState(() => ({ ...defaults, ...initialSettings }));
  const canvasRef = useRef(null);
  const three = useRef(null);
  const lastFit = useRef(null);

  useToolHandle(onHandle, () => s, (saved) => setS(mergeSettings(defaults, saved)));

  const p = useMemo(() => params(s), [s]);
  const colors = fitColors(s.colors, p.n);
  const single = useMemo(() => tireGeo(p.ro, p.ri, p.w, p.td, p.tn), [p.ro, p.ri, p.w, p.td, p.tn]);

  const set = (id) => (e) => setS((prev) => {
    const next = { ...prev, [id]: e.target.value };
    if (id === "N") next.colors = fitColors(prev.colors, params(next).n);
    return next;
  });
  const setColor = (i, v) => setS((prev) => { const c = fitColors(prev.colors, p.n); c[i] = v; return { ...prev, colors: c }; });
  const applyPreset = (k) => setS((prev) => ({ ...prev, colors: fitColors(prev.colors, p.n).map((_, i) => PRE[k][i % PRE[k].length]) }));

  /* three setup (once) */
  useEffect(() => {
    const cv = canvasRef.current, renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 0.95));
    const dl = new THREE.DirectionalLight(0xffffff, 0.7); dl.position.set(2, 3, 3); scene.add(dl);
    const grp = new THREE.Group(); scene.add(grp);
    const t = { renderer, scene, cam, grp, th: 0.6, ph: 1.2, dist: 40, tgt: new THREE.Vector3() };
    t.upCam = () => {
      cam.position.set(t.tgt.x + t.dist * Math.sin(t.ph) * Math.sin(t.th), t.tgt.y + t.dist * Math.cos(t.ph), t.tgt.z + t.dist * Math.sin(t.ph) * Math.cos(t.th));
      cam.lookAt(t.tgt); renderer.render(scene, cam);
    };
    const resize = () => { const r = cv.getBoundingClientRect(); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); t.upCam(); };
    three.current = t;
    let drag = null;
    const down = (e) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); };
    const move = (e) => { if (!drag) return; t.th -= (e.clientX - drag.x) * 0.008; t.ph = Math.min(3, Math.max(0.15, t.ph - (e.clientY - drag.y) * 0.008)); drag.x = e.clientX; drag.y = e.clientY; t.upCam(); };
    const up = () => { drag = null; };
    const wheel = (e) => { e.preventDefault(); t.dist *= e.deltaY > 0 ? 1.1 : 0.9; t.upCam(); };
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up); cv.addEventListener("wheel", wheel, { passive: false });
    addEventListener("resize", resize);
    resize();
    return () => {
      lastFit.current = null;
      removeEventListener("resize", resize);
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up); cv.removeEventListener("wheel", wheel);
      grp.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      renderer.dispose(); three.current = null;
    };
  }, []);

  /* rebuild stack */
  const colorKey = colors.join(",");
  useEffect(() => {
    const t = three.current; if (!t) return;
    const fitKey = FIT_KEYS.map((k) => s[k]).join("|");
    const fit = lastFit.current !== fitKey; lastFit.current = fitKey;
    const { grp } = t, { n, w, fu, amt, tilt, ro } = p, cols = colorKey.split(",");
    while (grp.children.length) { const m = grp.children.pop(); m.geometry.dispose(); m.material.dispose(); }
    const R = rng(s.seed), mode = s.ST, pos = new THREE.BufferAttribute(new Float32Array(single), 3);
    const base = new THREE.BufferGeometry(); base.setAttribute("position", pos); base.computeVertexNormals();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(base.clone(), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.8 }));
      let jx, jz;
      if (mode === "zig") { jx = (i % 2 ? 1 : -1) * amt * (0.6 + 0.4 * R()); jz = (R() * 2 - 1) * amt * 0.25; }
      else if (mode === "lean") { jx = (i - (n - 1) / 2) * amt * 0.45 + (R() * 2 - 1) * amt * 0.3; jz = (R() * 2 - 1) * amt * 0.2; }
      else { jx = (R() * 2 - 1) * amt; jz = (R() * 2 - 1) * amt * 0.35; }
      m.position.set(jx, i * (w - fu) + w / 2, jz);
      m.rotation.set((R() * 2 - 1) * tilt * Math.PI / 180, R() * Math.PI * 2, (R() * 2 - 1) * tilt * Math.PI / 180);
      m.updateMatrix(); m.userData.i = i; grp.add(m);
    }
    base.dispose();
    const h = n * (w - fu) + fu; t.tgt.set(0, h / 2, 0);
    if (fit) t.dist = Math.max(h, ro * 2) * 2.6;
    t.upCam();
  }, [s, p, single, colorKey]);

  /* STL export (Z = tire axis, print upright) */
  const download = () => {
    const t = three.current; if (!t) return;
    const meshTris = (mesh) => {
      const v = new THREE.Vector3(), out = [];
      for (let i = 0; i < single.length; i += 3) { v.set(single[i], single[i + 1], single[i + 2]).applyMatrix4(mesh.matrix); out.push(v.x, -v.z, v.y); }
      return out;
    };
    const files = [], all = [], by = {};
    // Loop instead of push(...tr): a full tire is ~170k numbers, which overflows the call stack as spread arguments.
    const append = (dst, src) => { for (let j = 0; j < src.length; j++) dst.push(src[j]); };
    t.grp.children.forEach((m, i) => { const tr = meshTris(m); append(all, tr); append(by[colors[i]] = by[colors[i]] || [], tr); });
    // lift whole stack so the lowest point sits on the bed
    let mn = 1e9; for (let i = 2; i < all.length; i += 3) mn = Math.min(mn, all[i]);
    const sh = (a) => { const o = new Array(a.length); for (let i = 0; i < a.length; i++) o[i] = i % 3 === 2 ? a[i] - mn : a[i]; return o; };
    files.push({ name: "tire_stack_all.stl", data: stlBytes(sh(all)) });
    const keys = Object.keys(by);
    if (keys.length > 1) keys.forEach((c, i) => files.push({ name: `color_${i + 1}_${c.slice(1)}.stl`, data: stlBytes(sh(by[c])) }));
    const one = []; for (let i = 0; i < single.length; i += 3) one.push(single[i], -single[i + 2], single[i + 1] + p.w / 2);
    files.push({ name: "single_tire.stl", data: stlBytes(one) });
    saveBlob(zip(files), `tire_stack_${p.n}_1-${s.S}.zip`);
  };

  const num = (id, label, attrs) => <label>{label}<input type="number" value={s[id]} onChange={set(id)} {...attrs} /></label>;

  return (
    <div className="tire-tool">
      <div className="app">
        <div className="panel">
          <h1>Miniature Tire Stack Generator</h1>
          <p className="s">Real tire size in cm, scaled down, with a wobbly stack. Exports STL.</p>
          <h2>Real tire size (cm)</h2>
          <div className="row">
            {num("OD", "Outer Ø", { min: 5, step: 1 })}
            {num("ID", "Hole Ø", { min: 1, step: 1 })}
            {num("WD", "Width", { min: 2, step: 1 })}
          </div>
          <h2>Stack &amp; scale</h2>
          <div className="row">
            {num("N", "Tires", { min: 1, max: 12 })}
            {num("S", "Scale 1 /", { min: 1 })}
            {num("FU", "Fuse (mm)", { min: 0, max: 0.5, step: 0.05 })}
          </div>
          <h2>Jiggle</h2>
          <label>Style
            <select value={s.ST} onChange={set("ST")}>
              <option value="rand">Random left / right</option>
              <option value="zig">Zigzag left / right</option>
              <option value="lean">Leaning one way</option>
            </select>
          </label>
          <label style={{ marginTop: 6 }}>Sideways offset <span>{p.amt.toFixed(2)} mm</span><input type="range" min="0" max="100" value={s.J} onChange={set("J")} /></label>
          <label>Tilt <span>{p.tilt.toFixed(1)}°</span><input type="range" min="0" max="50" value={s.TL} onChange={set("TL")} /></label>
          <div className="btns"><button onClick={() => setS((prev) => ({ ...prev, seed: Math.floor(Math.random() * 1e6) }))}>🎲 Re-roll jiggle</button></div>
          <h2>Tread</h2>
          <div className="row2">
            {num("TN", "Groove count", { min: 8, max: 60 })}
            {num("TD", "Depth (mm)", { min: 0, max: 0.6, step: 0.05 })}
          </div>
          <h2>Colours (top to bottom)</h2>
          <div className="tire-cols">
            {colors.map((v, i) => <input key={i} type="color" value={v} title={"Tire " + (i + 1)} onChange={(e) => setColor(i, e.target.value)} />)}
          </div>
          <div className="btns">
            <button onClick={() => applyPreset("k")}>All black</button>
            <button onClick={() => applyPreset("w")}>All white</button>
            <button onClick={() => applyPreset("r")}>All red</button>
            <button onClick={() => applyPreset("rw")}>Red+white</button>
            <button onClick={() => applyPreset("kw")}>Black+white</button>
          </div>
          <button className="p" onClick={download}>Download STL files (.zip)</button>
          <div className="tire-info">
            {`Tire: Ø${(p.ro * 2).toFixed(1)} mm, hole Ø${(p.ri * 2).toFixed(1)} mm, ${p.w.toFixed(1)} mm wide\nStack height: ${(p.n * (p.w - p.fu) + p.fu).toFixed(1)} mm (${p.n} tires)`}
          </div>
        </div>
        <div className="panel tire-view">
          <canvas ref={canvasRef} />
          <div className="tire-hint">Drag to rotate · scroll to zoom</div>
        </div>
      </div>
    </div>
  );
}
