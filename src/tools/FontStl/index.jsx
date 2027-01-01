// FONT: Font to STL Generator (React port of font-to-stl-generator.html).
// Settings keys match the original input ids:
// pre W H T keep sc base bm bev seg eng lim c_cap c_low c_num c_sym c_word txt wm cs ws2 ls ml
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import opentype from "opentype.js";
import JSZip from "jszip";
import { CATS, createFontKit, safe, stl, toS } from "./geometry.js";
import { saveBlob } from "../_shared/files.js";
import { mergeSettings, useToolHandle } from "../../settings/toolHandle.js";
import "./font.css";

export const defaults = {
  pre: "", W: "6", H: "6", T: "0.8", keep: true, sc: "100",
  base: "0", bm: "0.6", bev: "0", seg: "8", eng: "direct", lim: "240",
  c_cap: true, c_low: true, c_num: true, c_sym: true, c_word: true,
  txt: "HELLO WORLD", wm: "both", cs: "0.2", ws2: "0", ls: "0", ml: "120",
};

const SAMPLE_URL = "https://cdn.jsdelivr.net/npm/@fontsource/roboto@5.0.8/files/roboto-latin-700-normal.woff";

export default function FontStl({ initialSettings, onHandle }) {
  const [f, setF] = useState(() => ({ ...defaults, ...initialSettings }));
  const [df, setDf] = useState(f); // settings after the original's 200 ms debounce
  const [font, setFontObj] = useState(null);
  const [fontName, setFontName] = useState("");
  const [fontSvg, setFontSvg] = useState({ viewBox: "0 0 10 10", d: "" });
  const [tab, setTab] = useState("cap");
  const [sel, setSel] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [info, setInfo] = useState("Load a font to begin.");
  const [msg, setMsg] = useState("");
  const [prog, setProg] = useState(0);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef(null);
  const three = useRef(null);

  // The font file is too big to save, so only its name is kept as a reminder.
  useToolHandle(onHandle, () => ({ ...f, font: fontName }), (saved) => {
    setF(mergeSettings(defaults, saved));
    return saved.font && saved.font !== fontName ? `Font files aren't saved, so load "${saved.font}" again.` : "";
  });

  useEffect(() => { const t = setTimeout(() => setDf(f), 200); return () => clearTimeout(t); }, [f]);

  // Font helpers + a fresh model cache whenever the font or the (debounced) settings change.
  const kit = useMemo(() => (font ? { ...createFontKit(font), s: toS(df), mc: new Map() } : null), [font, df]);
  const its = useMemo(() => (kit ? kit.items(tab, kit.s) : []), [kit, tab]);
  const curSel = its.find((i) => i.file === sel) ? sel : its[0]?.file;
  const model = (it) => { const k = tab + it.file; if (!kit.mc.has(k)) kit.mc.set(k, it.build()); return kit.mc.get(k); };

  const summary = useMemo(() => {
    if (!kit) return null;
    let files = 0, chars = 0, warn = 0;
    for (const k in CATS) if (df["c_" + k]) {
      const list = kit.items(k, kit.s).filter((i) => !i.miss);
      files += list.length; if (k != "word") chars += list.length; warn += list.filter((i) => kit.over(i, kit.s)).length;
    }
    return { files, chars, warn };
  }, [kit, df]);

  /* ---------- preview scene (once) ---------- */
  useEffect(() => {
    const cv = canvasRef.current, ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true }), scene = new THREE.Scene(), grp = new THREE.Group();
    scene.add(grp, new THREE.AmbientLight(0xffffff, 0.55)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(40, -60, 100); scene.add(dl);
    scene.background = new THREE.Color(0x111716); const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 5000); cam.up.set(0, 0, 1);
    const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true;
    const resize = () => { const r = cv.getBoundingClientRect(); ren.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); };
    addEventListener("resize", resize);
    let raf; const loop = () => { raf = requestAnimationFrame(loop); ctl.update(); ren.render(scene, cam); }; loop();
    resize();
    three.current = { ren, scene, grp, cam, ctl, resize };
    return () => {
      cancelAnimationFrame(raf); removeEventListener("resize", resize); ctl.dispose();
      grp.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      ren.dispose(); three.current = null;
    };
  }, []);

  /* ---------- show model(s) in the preview ---------- */
  useEffect(() => {
    const t = three.current; if (!t || !kit) return;
    const { grp, cam, ctl, resize } = t, lim = kit.s.lim;
    const mesh = (m, bad) => {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3)); g.computeVertexNormals();
      return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: bad ? 0xff7b6b : 0xe9c441, roughness: 0.6 }));
    };
    try {
      const list = showAll ? its.filter((i) => !i.miss).map(model) : [model(its.find((i) => i.file == curSel) || its[0])];
      grp.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); grp.clear();
      const ms = list.filter(Boolean);
      if (!ms.length) { setInfo("Nothing to preview (glyph missing or empty)."); return; }
      const cols = Math.ceil(Math.sqrt(ms.length)), cell = Math.max(...ms.map((m) => Math.max(m.size[0], m.size[1]))) * 1.25 + 1;
      ms.forEach((m, i) => { const o = mesh(m, m.size.some((v) => v > lim)); if (ms.length > 1) o.position.set((i % cols) * cell, -Math.floor(i / cols) * cell, 0); grp.add(o); });
      resize(); const b = new THREE.Box3().setFromObject(grp), c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3()).length();
      ctl.target.copy(c); cam.position.set(c.x, c.y - d * 0.7, c.z + d * 0.9); cam.near = d / 200; cam.far = d * 50; cam.updateProjectionMatrix();
      if (ms.length == 1) {
        const m = ms[0];
        setInfo(<>{m.size.map((v) => v.toFixed(2)).join(" × ")} mm&nbsp; {
          m.size.some((v) => v > lim) ? <span className="bad">exceeds {lim} mm printer limit</span>
            : m.wt === true ? <span className="ok">watertight</span>
              : m.wt === false ? <span className="bad">mesh check: {m.wn} open edges</span>
                : <span>base plate: union in slicer</span>}</>);
      } else setInfo(`${ms.length} models shown, spacing is for preview only`);
    } catch (e) { setInfo(<span className="bad">{e.message}</span>); }
    // model() reads kit/tab, both already covered by `its`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [its, curSel, showAll]);

  /* ---------- UI ---------- */
  const set = (id, key = "value") => (e) => {
    const v = e.target[key];
    setF((prev) => ({ ...prev, [id]: v, ...(["W", "H", "T"].includes(id) ? { pre: "" } : {}) }));
  };
  const onPreset = (e) => {
    const v = e.target.value;
    if (!v) { setF((prev) => ({ ...prev, pre: v })); return; }
    const [W, H, T] = v.split(",");
    setF((prev) => ({ ...prev, pre: v, W, H, T }));
  };

  function setFont(buf, name) {
    let fnt;
    try { fnt = opentype.parse(buf); } catch (e) { setMsg(<span className="bad">Couldn't read this font: {e.message}. Try a TTF, OTF or WOFF file.</span>); return; }
    const n = fnt.names, nm = ((n.fullName || n.fontFamily || {}).en || name).replace(/\.\w+$/, "");
    const p = fnt.getPath("Aa Bb 123 @&?", 0, 40, 40), b = p.getBoundingBox();
    setFontName(nm); setFontSvg({ viewBox: `${b.x1 - 4} ${b.y1 - 4} ${b.x2 - b.x1 + 8} ${b.y2 - b.y1 + 8}`, d: p.toPathData(2) });
    setFontObj(fnt); setSel(null); setMsg("");
  }
  const onFile = async (e) => { const file = e.target.files[0]; if (file) setFont(await file.arrayBuffer(), file.name); };
  const loadSample = async () => {
    try { const r = await fetch(SAMPLE_URL); setFont(await r.arrayBuffer(), "Roboto Bold"); }
    catch { setMsg(<span className="bad">Sample font needs an internet connection. Upload a font file instead.</span>); }
  };
  const dlOne = () => { const it = its.find((i) => i.file == curSel), m = it && model(it); if (m) saveBlob(new Blob([stl(m.pos)]), it.file); };

  /* ---------- batch export ---------- */
  const generate = async () => {
    if (!font) return;
    const k2 = createFontKit(font), s = toS(f), zip = new JSZip(), jobs = [], log = [], bad = [];
    setBusy(true);
    for (const k in CATS) if (f["c_" + k]) k2.items(k, s).forEach((it) => (it.miss ? log.push(`Skipped ${it.label}: glyph missing in font`) : jobs.push([k, it])));
    let done = 0, nw = 0;
    for (const [k, it] of jobs) {
      try {
        const m = it.build();
        if (!m) log.push(`Skipped ${it.file}: empty geometry`);
        else {
          zip.folder(CATS[k][0]).file(it.file, stl(m.pos));
          if (m.size.some((v) => v > s.lim)) bad.push(`${it.file} is ${m.size.map((v) => v.toFixed(1)).join("×")} mm, over the ${s.lim} mm limit`);
          if (m.wt === false) { nw++; log.push(`${it.file}: open edges detected`); }
        }
      } catch (e) { log.push(`Error in ${it.file}: ${e.message}`); }
      setProg(++done / jobs.length * 90); setMsg(`Generating ${done}/${jobs.length}…`);
      if (done % 3 == 0) await new Promise((r) => setTimeout(r));
    }
    const rep = `Font: ${fontName}\nSize: ${s.W}x${s.H}x${s.T} mm (keep proportions: ${s.keep}), scale ${s.sc * 100}%\nBase: ${s.base} mm, bevel: ${s.bev} mm\nPrinter limit: ${s.lim} mm\nFiles: ${done}\n\nWarnings:\n${[...bad, ...log].join("\n") || "none"}\n`;
    zip.file("_report.txt", rep);
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" }, (m) => setProg(90 + m.percent / 10));
    saveBlob(blob, `${safe(fontName)}_${s.W}x${s.H}x${s.T}mm.zip`);
    setMsg(<><span className="ok">Done: {done} files in ZIP.</span>
      {bad.length ? <><br /><span className="bad">{bad.length} over the printer limit; see _report.txt</span></> : null}
      {log.length ? <><br />{log.length} notes in _report.txt</> : null}</>);
    setBusy(false);
  };

  const num = (id, label, attrs) => <div><label>{label}</label><input type="number" value={f[id]} onChange={set(id)} {...attrs} /></div>;
  const chk = (id, label) => <div className="chk"><input type="checkbox" checked={f[id]} onChange={set(id, "checked")} />{label}</div>;
  const s = kit?.s;

  return (
    <div className="font-tool">
      <aside>
        <h1>Font to STL Generator</h1>
        <details open><summary>Font</summary>
          <label>Font file (TTF, OTF, WOFF)</label><input type="file" accept=".ttf,.otf,.woff" onChange={onFile} />
          <div style={{ marginTop: 6 }}><button onClick={loadSample}>Load sample font</button></div>
          <div className="chk" style={{ color: "var(--mu)", fontSize: 12 }}>WOFF2 isn't supported by the parser; convert it to TTF/WOFF first.</div>
        </details>
        <details open><summary>Size (mm)</summary>
          <label>Scale preset</label>
          <select value={f.pre} onChange={onPreset}>
            <option value="">Custom</option><option value="6,6,0.8">1:64</option><option value="9,9,1">1:43</option>
            <option value="16,16,1.5">1:24</option><option value="21,21,2">1:18</option><option value="32,32,2.5">1:12</option>
          </select>
          <div className="row">
            {num("W", "Width", { step: 0.1, min: 0.5 })}
            {num("H", "Height", { step: 0.1, min: 0.5 })}
            {num("T", "Thickness", { step: 0.1, min: 0.2 })}
          </div>
          <div className="chk"><input type="checkbox" checked={f.keep} onChange={set("keep", "checked")} /><span>Keep font proportions (width is a maximum)</span></div>
          <label>Height means capital-letter height. Font scaling (%)</label><input type="number" value={f.sc} onChange={set("sc")} min="10" max="500" />
        </details>
        <details><summary>Geometry</summary>
          <div className="row2">{num("base", "Base plate (mm, 0 = none)", { step: 0.1, min: 0 })}{num("bm", "Base margin (mm)", { step: 0.1, min: 0 })}</div>
          <div className="row2">{num("bev", "Bevel (mm)", { step: 0.05, min: 0 })}{num("seg", "Curve detail", { min: 2, max: 24 })}</div>
          <label>Outline method</label>
          <select value={f.eng} onChange={set("eng")}><option value="direct">Direct outlines (cleaned)</option><option value="svg">Font → SVG → extrude</option></select>
          <label>Printer limit per axis (mm)</label><input type="number" value={f.lim} onChange={set("lim")} />
        </details>
        <details open><summary>Characters</summary>
          {chk("c_cap", "Capital letters (A–Z)")}{chk("c_low", "Small letters (a–z)")}
          {chk("c_num", "Numbers (0–9)")}{chk("c_sym", "Symbols")}{chk("c_word", "Word wrap / text")}
        </details>
        <details open><summary>Word wrap</summary>
          <label>Text (blank line = new paragraph)</label><textarea rows="3" value={f.txt} onChange={set("txt")} />
          <label>Export</label>
          <select value={f.wm} onChange={set("wm")}><option value="both">Each word + full layout</option><option value="words">Each word only</option><option value="layout">Full layout only</option></select>
          <div className="row">{num("cs", "Letter gap", { step: 0.1 })}{num("ws2", "Word gap", { step: 0.1 })}{num("ls", "Line gap", { step: 0.1 })}</div>
          <label>Wrap width (mm, capped by printer limit)</label><input type="number" value={f.ml} onChange={set("ml")} />
        </details>
      </aside>
      <main>
        <div className="fp"><span className="fn">{fontName || "No font loaded"}</span>
          <svg viewBox={fontSvg.viewBox} preserveAspectRatio="xMinYMid meet">{fontSvg.d && <path d={fontSvg.d} />}</svg></div>
        <div className="ws">
          <div className="left">
            <div className="tabs">
              {Object.keys(CATS).map((k) => <button key={k} className={k == tab ? "on" : ""} onClick={() => { setTab(k); setSel(null); }}>{CATS[k][1]}</button>)}
            </div>
            <div className="grid">
              {kit && its.map((it) => (
                <button key={it.file}
                  className={"t" + (it.file == curSel ? " on" : "") + (it.miss ? " miss" : "") + (kit.over(it, s) ? " over" : "") + (it.word ? " w" : "")}
                  title={it.file + (it.miss ? " (glyph missing in this font)" : "")}
                  onClick={() => { setSel(it.file); setShowAll(false); }}>
                  {it.word ? it.label : <>
                    <svg viewBox="-4 -34 48 46"><path d={font.charToGlyph(it.ch).getPath(0, 0, 40).toPathData(2)} /></svg>
                    {it.label.length > 6 ? it.label.slice(0, 6) + "…" : it.label}
                  </>}
                </button>
              ))}
            </div>
          </div>
          <div className="pv">
            <div className="bar"><span className="info">{info}</span>
              <button onClick={() => setShowAll((v) => !v)}>Show all</button><button onClick={dlOne}>Download STL</button></div>
            <canvas ref={canvasRef} />
          </div>
        </div>
      </main>
      <footer>
        <div>{summary ? <>{summary.chars} characters selected<br />{summary.files} STL files &middot; {s.W}×{s.H}×{s.T} mm
          {summary.warn ? <><br /><span className="bad">{summary.warn} exceed {s.lim} mm</span></> : null}</> : "0 files"}</div>
        <div className="prog"><div className="bar2"><i style={{ width: prog + "%" }} /></div><div className="msg">{msg}</div></div>
        <button className="pri" disabled={busy || !summary?.files} onClick={generate}>Generate All &amp; Download ZIP</button>
      </footer>
    </div>
  );
}
