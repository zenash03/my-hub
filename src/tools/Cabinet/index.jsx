// CAB: Miniature Cabinet Generator (React port of drawer_custom.html).
// Settings keys match the original input ids: W H D C R S T CL P c1 c2, plus `cells`.
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { carcass, cellOrigin, drawer, drawerOk, drawerPrint, params, xf } from "./geometry.js";
import { saveBlob, stlBytes, zip } from "../_shared/files.js";
import { mergeSettings, useToolHandle } from "../../settings/toolHandle.js";
import "./cabinet.css";

export const defaults = {
  W: "60", H: "150", D: "50",
  C: "1", R: "4", S: "64",
  T: "0.8", CL: "0.2",
  P: "60", c1: "#f2efe6", c2: "#8a8f94",
  cells: [["d"], ["d"], ["d"], ["d"]],
};

const FIT_KEYS = ["W", "H", "D", "T", "CL", "S", "R", "C"];
const count = (n) => Math.max(1, Math.round(n)) || 1;

function resizeCells(cells, R, C) {
  return Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => (cells[r] && cells[r][c]) || "d"));
}

function geo(arr) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(arr), 3));
  g.computeVertexNormals(); return g;
}

export default function Cabinet({ initialSettings, onHandle }) {
  const [s, setS] = useState(() => ({ ...defaults, ...initialSettings }));
  const [pulled, setPulled] = useState({});
  const canvasRef = useRef(null);
  const three = useRef(null); // { renderer, scene, cam, grp, cam state, drawerMeshes }
  const lastFit = useRef(null);

  useToolHandle(onHandle, () => s, (saved) => {
    const next = mergeSettings(defaults, saved);
    next.cells = resizeCells(next.cells, count(next.R), count(next.C));
    setS(next); setPulled({});
  });

  const p = useMemo(() => params(s), [s]);
  const ok = drawerOk(p);
  const nDrawers = s.cells.flat().filter((x) => x === "d").length;

  const set = (id) => (e) => {
    const v = e.target.value;
    setS((prev) => {
      const next = { ...prev, [id]: v };
      if (id === "R" || id === "C") next.cells = resizeCells(prev.cells, count(next.R), count(next.C));
      return next;
    });
    if (id === "R" || id === "C") setPulled({});
  };

  const toggleCell = (r, c) => {
    setS((prev) => ({ ...prev, cells: prev.cells.map((row, i) => row.map((v, j) => (i === r && j === c ? (v === "d" ? "o" : "d") : v))) }));
    setPulled((prev) => { const n = { ...prev }; delete n[r + "," + c]; return n; });
  };

  const fill = (m) => {
    setS((prev) => ({
      ...prev,
      cells: prev.cells.map((row, r) => row.map((_, c) => (m === "d" ? "d" : m === "o" ? "o" : m === "alt" ? ((r + c) % 2 ? "o" : "d") : (r < prev.cells.length / 2 ? "o" : "d")))),
    }));
    setPulled({});
  };

  /* ---- 3D preview setup (once) ---- */
  useEffect(() => {
    const cv = canvasRef.current;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.9));
    const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(1, 2, 3); scene.add(dl);
    const grp = new THREE.Group(); scene.add(grp);
    const t = { renderer, scene, cam, grp, th: 0.55, ph: 1.25, dist: 60, tgt: new THREE.Vector3(), drawerMeshes: [] };
    t.upCam = () => {
      cam.position.set(t.tgt.x + t.dist * Math.sin(t.ph) * Math.sin(t.th), t.tgt.y + t.dist * Math.cos(t.ph), t.tgt.z + t.dist * Math.sin(t.ph) * Math.cos(t.th));
      cam.lookAt(t.tgt); renderer.render(scene, cam);
    };
    const resize = () => {
      const r = cv.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); t.upCam();
    };
    three.current = t;

    let drag = null;
    const down = (e) => { drag = { x: e.clientX, y: e.clientY, mv: 0 }; cv.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.mv += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX; drag.y = e.clientY; t.th -= dx * 0.008; t.ph = Math.min(3, Math.max(0.15, t.ph - dy * 0.008)); t.upCam();
    };
    const up = (e) => {
      if (drag && drag.mv < 5) {
        const r = cv.getBoundingClientRect(), rc = new THREE.Raycaster();
        rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
        const h = rc.intersectObjects(t.drawerMeshes)[0];
        if (h) { const k = h.object.userData.r + "," + h.object.userData.c; setPulled((prev) => ({ ...prev, [k]: !prev[k] })); }
      }
      drag = null;
    };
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
      renderer.dispose();
      three.current = null;
    };
  }, []);

  /* ---- rebuild scene whenever settings / pulled drawers change ---- */
  useEffect(() => {
    const t = three.current; if (!t) return;
    const fitKey = FIT_KEYS.map((k) => s[k]).join("|");
    const fit = lastFit.current !== fitKey; lastFit.current = fitKey;
    const { grp } = t;
    while (grp.children.length) { const m = grp.children.pop(); m.geometry.dispose(); m.material.dispose(); }
    t.drawerMeshes = [];
    grp.add(new THREE.Mesh(geo(carcass(p)), new THREE.MeshStandardMaterial({ color: s.c1 })));
    if (drawerOk(p)) {
      const dg = geo(drawer(p));
      for (let r = 0; r < p.R; r++) for (let c = 0; c < p.C; c++) {
        if (!s.cells[r] || s.cells[r][c] !== "d") continue;
        const m = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: s.c2 }));
        const o = cellOrigin(p, r, c); m.userData = { r, c, o };
        m.position.set(o[0], o[1], o[2] + (pulled[r + "," + c] ? s.P / 100 * p.dd * 0.8 : 0));
        grp.add(m); t.drawerMeshes.push(m);
      }
    }
    t.tgt.set(p.W / 2, p.H / 2, p.D / 2);
    if (fit) t.dist = Math.max(p.W, p.H, p.D) * 2.4;
    t.upCam();
  }, [s, p, pulled]);

  const warn = [];
  if (p.cw < 2 || p.ch < 2) warn.push("Cells are very small. Reduce rows/columns or the wall thickness.");
  if (!ok) warn.push("Drawers too small to generate. Cells need to be larger.");

  const download = () => {
    const files = [], car = carcass(p);
    files.push({ name: "cabinet.stl", data: stlBytes(car) });
    let plate = car.slice();
    if (ok && nDrawers) {
      const dr = drawerPrint(drawer(p), p);
      files.push({ name: "drawer_print_x" + nDrawers + ".stl", data: stlBytes(dr) });
      let x = p.W + 4, y = 0;
      for (let i = 0; i < nDrawers; i++) {
        if (x + p.dw > 180) { x = 0; y = p.H + 4; }
        plate = plate.concat(xf(dr, (a, b, c) => [a, b, c], x, y));
        x += p.dw + 3;
      }
      // drawers wrap: after wrapping they sit above the cabinet
    }
    files.push({ name: "plate_all_parts.stl", data: stlBytes(plate) });
    saveBlob(zip(files), `cabinet_${p.C}x${p.R}_1-${s.S}.zip`);
  };

  const num = (id, label, attrs) => (
    <label>{label}<input type="number" value={s[id]} onChange={set(id)} {...attrs} /></label>
  );

  return (
    <div className="cab-tool">
      <div className="app">
        <div className="panel">
          <h1>Miniature Cabinet Generator</h1>
          <p className="s">Real-world size in cm, scaled down, exported as printable STL.</p>
          <h2>Real size (cm)</h2>
          <div className="row">
            {num("W", "Width", { min: 5, step: 1 })}
            {num("H", "Height", { min: 5, step: 1 })}
            {num("D", "Depth", { min: 5, step: 1 })}
          </div>
          <h2>Layout &amp; scale</h2>
          <div className="row">
            {num("C", "Columns", { min: 1, max: 8 })}
            {num("R", "Rows", { min: 1, max: 12 })}
            {num("S", "Scale 1 /", { min: 1 })}
          </div>
          <h2>Print settings (mm, model)</h2>
          <div className="row2">
            {num("T", "Wall thickness", { min: 0.4, max: 2, step: 0.1 })}
            {num("CL", "Drawer clearance", { min: 0.05, max: 0.6, step: 0.05 })}
          </div>
          <h2>Cells (click to toggle)</h2>
          <div className="cab-grid" style={{ gridTemplateColumns: `repeat(${s.cells[0]?.length || 1},1fr)` }}>
            {s.cells.map((row, r) => row.map((v, c) => (
              <button key={r + "," + c} className={v} onClick={() => toggleCell(r, c)}>{v === "d" ? "Drawer" : "Open"}</button>
            )))}
          </div>
          <div className="btns">
            <button onClick={() => fill("d")}>All drawers</button>
            <button onClick={() => fill("o")}>All open</button>
            <button onClick={() => fill("alt")}>Alternate</button>
            <button onClick={() => fill("top")}>Open top half</button>
          </div>
          <h2>Preview</h2>
          <label>Pull-out of selected drawers<input type="range" min="0" max="100" value={s.P} onChange={set("P")} /></label>
          <div className="row2" style={{ marginTop: 6 }}>
            <label>Cabinet colour<input type="color" value={s.c1} onChange={set("c1")} /></label>
            <label>Drawer colour<input type="color" value={s.c2} onChange={set("c2")} /></label>
          </div>
          <button className="p" onClick={download}>Download STL files (.zip)</button>
          <div className="cab-warn">{warn.join(" ")}</div>
          <div className="cab-info">
            {`Cabinet: ${p.W.toFixed(1)} × ${p.H.toFixed(1)} × ${p.D.toFixed(1)} mm\nCell: ${p.cw.toFixed(1)} × ${p.ch.toFixed(1)} mm\nDrawer: ${p.dw.toFixed(1)} × ${p.dh.toFixed(1)} × ${p.dd.toFixed(1)} mm  (${nDrawers} to print)`}
          </div>
        </div>
        <div className="panel cab-view">
          <canvas ref={canvasRef} />
          <div className="cab-hint">Drag to rotate · scroll to zoom · click a drawer to pull it</div>
        </div>
      </div>
    </div>
  );
}
