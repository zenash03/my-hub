// RAIL: Rail Generator (React port of rail-generator.html).
// Settings keys match the original input ids:
// preset rails panels type rungs pitch bay rw rw2 sw tb th strut rung flip em
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAX, build, dims, normal, ok, params, presetSettings, toSTL } from "./geometry.js";
import { saveBlob } from "../_shared/files.js";
import { mergeSettings, useToolHandle } from "../../settings/toolHandle.js";
import "./rail.css";

export const defaults = { preset: "v1", ...presetSettings("v1") };

export default function Rail({ initialSettings, onHandle }) {
  const [s, setS] = useState(() => ({ ...defaults, ...initialSettings }));
  const canvasRef = useRef(null);
  const view = useRef({ yaw: -0.5, pit: 0.9, zoom: 1 });

  useToolHandle(onHandle, () => s, (saved) => setS(mergeSettings(defaults, saved)));

  const P = useMemo(() => params(s), [s]);
  const mesh = useMemo(() => build(P), [P]);
  const d = dims(P);
  const over = d.W > MAX || d.L > MAX, bad = P.th > 0 && (P.sw > P.rw || P.sw > P.rw2);

  /* ---------- preview (own tiny renderer, works offline) ---------- */
  const draw = useCallback(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"), { yaw, pit, zoom } = view.current;
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const cx = d.W / 2, cy = d.L / 2, cz = d.H / 2, rad = Math.hypot(d.W, d.L, d.H) / 2;
    const sc = Math.min(w, h) / (2 * rad) * 0.92 * zoom, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const rot = (x, y, z) => { const a = x * cyw - y * syw, b = x * syw + y * cyw; return [a, b * cp + z * sp, z * cp - b * sp]; };
    const faces = [];
    for (const t of mesh) {
      const n = normal(t), nr = rot(n[0], n[1], n[2]);
      if (nr[2] <= 0) continue;
      const pts = t.map((q) => rot(q[0] - cx, q[1] - cy, q[2] - cz));
      faces.push({ pts, d: (pts[0][2] + pts[1][2] + pts[2][2]) / 3, sh: Math.max(0, nr[0] * 0.3 + nr[1] * 0.5 + nr[2] * 0.8) / 0.99 });
    }
    faces.sort((a, b) => a.d - b.d);
    const dark = matchMedia("(prefers-color-scheme:dark)").matches;
    ctx.lineWidth = 0.6; ctx.lineJoin = "round";
    for (const f of faces) {
      const l = (dark ? 22 : 30) + f.sh * (dark ? 42 : 40), c = `hsl(174,55%,${l}%)`;
      ctx.fillStyle = c; ctx.strokeStyle = c; ctx.beginPath();
      f.pts.forEach((q, i) => { const X = w / 2 + q[0] * sc, Y = h / 2 - q[1] * sc; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }, [mesh, d.W, d.L, d.H]);

  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; draw(); }, [draw]);

  useEffect(() => {
    const cv = canvasRef.current, v = view.current;
    let drag = null;
    const down = (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; };
    const up = () => { drag = null; cv.style.cursor = "grab"; };
    const move = (e) => {
      if (!drag) return;
      v.yaw += (e.clientX - drag[0]) * 0.01; v.pit = Math.max(0, Math.min(1.5708, v.pit - (e.clientY - drag[1]) * 0.01));
      drag = [e.clientX, e.clientY]; drawRef.current();
    };
    const wheel = (e) => { e.preventDefault(); v.zoom = Math.max(0.3, Math.min(5, v.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); drawRef.current(); };
    const resize = () => drawRef.current();
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointerup", up);
    cv.addEventListener("pointermove", move); cv.addEventListener("wheel", wheel, { passive: false });
    addEventListener("resize", resize);
    return () => {
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointermove", move); cv.removeEventListener("wheel", wheel);
      removeEventListener("resize", resize);
    };
  }, []);

  /* ---------- UI ---------- */
  const set = (id, key = "value") => (e) => { const val = e.target[key]; setS((prev) => ({ ...prev, [id]: val, preset: "custom" })); };
  const onPreset = (e) => { const k = e.target.value; setS((prev) => ({ ...prev, preset: k, ...presetSettings(k) })); };
  const reset = () => setS((prev) => { const k = prev.preset === "custom" ? "v1" : prev.preset; return { ...prev, preset: k, ...presetSettings(k) }; });
  const fit = () => setS((prev) => {
    const p = params(prev), next = { ...prev };
    while (p.rails > 2 && dims(p).W > MAX) { p.rails--; next.rails = String(p.rails); }
    while (p.panels > 1 && dims(p).L > MAX) { p.panels--; next.panels = String(p.panels); }
    return next;
  });
  const exp = () => {
    if (!ok(P)) return;
    saveBlob(new Blob([toSTL(build(P))], { type: "model/stl" }),
      `rails_${s.preset}_${P.rails}r_${P.panels}g_${P.type}_${Math.round(d.W)}x${Math.round(d.L)}.stl`);
  };

  const num = (id, label, attrs) => (
    <div className="row"><label htmlFor={"rail-" + id}>{label}</label><input type="number" id={"rail-" + id} value={s[id]} onChange={set(id)} {...attrs} /></div>
  );
  const chk = (id, label) => (
    <div className="row"><label htmlFor={"rail-" + id}>{label}</label><input type="checkbox" id={"rail-" + id} checked={s[id]} onChange={set(id, "checked")} /></div>
  );

  return (
    <div className="rail-tool">
      <div className="app">
        <div className="view"><canvas ref={canvasRef} /><div className="hint">Drag = rotate · Scroll = zoom</div></div>
        <div className="panel">
          <h1>Rail Generator (STL)</h1>
          <h2>Model</h2>
          <div className="row"><label htmlFor="rail-preset">Preset</label>
            <select id="rail-preset" value={s.preset} onChange={onPreset}>
              <option value="v1">v1 – stepped 2 mm</option><option value="v2">v2 – flat 3 mm</option>
              <option value="s1">1/64 · Light lattice (12 mm)</option><option value="s2">1/64 · Standard girder (20 mm)</option>
              <option value="s3">1/64 · Heavy double-bay (31 mm)</option><option value="custom">Custom</option>
            </select></div>
          <h2>Layout</h2>
          {num("rails", "Rails (parallel)", { min: 2, max: 8, step: 1 })}
          {num("panels", "Grid / panels (length)", { min: 1, max: 40, step: 1 })}
          <div className="row"><label htmlFor="rail-type">Cross type</label>
            <select id="rail-type" value={s.type} onChange={set("type")}>
              <option value="single">Single cross (zigzag)</option><option value="double">Double X cross</option>
            </select></div>
          {chk("rungs", "Rungs at each node")}
          <h2>Size (mm)</h2>
          {num("pitch", "Panel length", { min: 4, step: 0.5 })}
          {num("bay", "Gap between rails", { min: 2, step: 0.5 })}
          {num("rw", "Rail width (left / middle)", { min: 1, step: 0.5 })}
          {num("rw2", "Rail width (right)", { min: 1, step: 0.5 })}
          {num("sw", "Rail step width", { min: 0.5, step: 0.5 })}
          {num("tb", "Base thickness", { min: 0.4, step: 0.1 })}
          {num("th", "Step height (0 = flat)", { min: 0, step: 0.1 })}
          {num("strut", "Cross bar width", { min: 0.4, step: 0.1 })}
          {num("rung", "Rung thickness", { min: 0.4, step: 0.05 })}
          {chk("flip", "First diagonal from right")}
          {num("em", "End margin", { min: 1, step: 0.5 })}
          <div className="info">
            Size: <b>{d.W.toFixed(1)} × {d.L.toFixed(1)} × {d.H.toFixed(1)} mm</b><br />Triangles: {mesh.length}<br />
            {over ? <span className="bad">Over the {MAX} mm printer limit. Reduce size or press "Fit".</span>
              : bad ? <span className="bad">Step width must be ≤ rail width.</span>
                : <span className="ok">Fits the {MAX} mm print bed.</span>}
          </div>
          <div className="btns">
            <button className="p" onClick={exp} disabled={!ok(P)}>Export STL</button>
            <button onClick={fit}>Fit to 240 mm</button>
            <button onClick={reset}>Reset preset</button>
          </div>
        </div>
      </div>
    </div>
  );
}
