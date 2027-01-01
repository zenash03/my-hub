import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { encode } from "../settings/codec.js";
import { listSaved, removeLocal, resolve, saveLocal, suggestId } from "../settings/store.js";
import SavedList from "./SavedList.jsx";

// handle is null until the tool has loaded. See src/settings/toolHandle.js
export default function SettingsPanel({ tool, handle }) {
  const [open, setOpen] = useState(null); // null | "save" | "load"
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(null); // { id, name, code, error }
  const [text, setText] = useState("");
  const [msg, setMsg] = useState(null); // { text, bad, undo }
  const [copied, setCopied] = useState("");
  const [, refresh] = useState(0);
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const codeRef = useRef(null);

  const toggle = (which) => { setOpen(open === which ? null : which); setMsg(null); setSaved(null); };

  const apply = async (settings, label) => {
    try {
      const undo = await handle.get();
      const note = await handle.apply(settings);
      setOpen(null);
      setMsg({ text: `Loaded ${label}.${note ? " " + note : ""}`, undo });
    } catch (e) { setMsg({ text: e.message, bad: true }); }
  };
  const undo = async () => {
    try { await handle.apply(msg.undo); setMsg({ text: "Back to what you had before." }); }
    catch (e) { setMsg({ text: e.message, bad: true }); }
  };

  // Arriving from the Load settings page, or from another tool's Load box.
  useEffect(() => {
    if (!handle || !state?.load) return;
    navigate(pathname, { replace: true, state: null }); // so a refresh doesn't load it again
    // eslint-disable-next-line react-hooks/set-state-in-effect
    apply(state.load.settings, state.load.label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, state]);

  const save = async (e) => {
    e.preventDefault();
    let settings;
    try { settings = await handle.get(); } catch (err) { setMsg({ text: err.message, bad: true }); return; }
    const title = name.trim(), code = encode(tool.code, settings);
    try { setSaved({ id: saveLocal(tool.code, title, settings), name: title, code }); }
    catch { setSaved({ id: suggestId(tool.code), name: title, code, error: true }); }
    setName(""); setMsg(null); setCopied("");
  };

  const load = (e) => {
    e.preventDefault();
    const r = resolve(text);
    if (r.error) { setMsg({ text: r.error, bad: true }); return; }
    setText("");
    if (r.tool.code === tool.code) apply(r.settings, r.label);
    else navigate(`/tool/${r.tool.slug}`, { state: { load: { settings: r.settings, label: r.label } } });
  };

  const copy = async (what, value) => {
    try { await navigator.clipboard.writeText(value); setCopied(what); }
    catch { codeRef.current.select(); setCopied("failed"); }
  };

  const rows = open === "load" ? listSaved(tool.code) : [];

  return (
    <div className="settings-panel">
      <div className="settings-bar">
        <button disabled={!handle} aria-expanded={open === "save"} onClick={() => toggle("save")}>Save settings</button>
        <button disabled={!handle} aria-expanded={open === "load"} onClick={() => toggle("load")}>Load settings</button>
        {msg && !open && <span role="status" className={msg.bad ? "bad" : "hint"}>{msg.text}</span>}
        {msg?.undo && !open && <button onClick={undo}>Undo</button>}
      </div>

      {open === "save" && !saved && (
        <form className="settings-box" onSubmit={save}>
          <label>Name (optional)
            <input autoFocus value={name} maxLength={80} placeholder="Name this design" onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="primary">Save as {suggestId(tool.code)}</button>
          {msg && <p role="status" className="bad">{msg.text}</p>}
        </form>
      )}

      {open === "save" && saved && (
        <div className="settings-box">
          <p role="status" className={saved.error ? "bad" : ""}>
            {saved.error
              ? "This browser couldn't store the design. Copy its code below to keep it."
              : <>Saved as <b>{saved.id}</b> in this browser.</>}
          </p>
          <label>Code
            <input ref={codeRef} readOnly value={saved.code} onFocus={(e) => e.target.select()} />
          </label>
          <button onClick={() => copy("code", saved.code)}>{copied === "code" ? "Copied" : "Copy code"}</button>
          <button onClick={() => copy("claude", `Save setting ${saved.id}${saved.name ? ` "${saved.name}"` : ""}: ${saved.code}`)}>
            {copied === "claude" ? "Copied" : "Copy message for Claude"}
          </button>
          <p className="hint">
            {copied === "failed" ? "Copying was blocked. The code is selected, so copy it by hand."
              : "The code opens this design on any device. To make the ID work everywhere, send Claude the message."}
          </p>
        </div>
      )}

      {open === "load" && (
        <div className="settings-box">
          <form onSubmit={load}>
            <label>Settings ID or code
              <input autoFocus value={text} placeholder={`${tool.code}-2612-001`} onChange={(e) => setText(e.target.value)} />
            </label>
            <button className="primary" disabled={!text.trim()}>Load</button>
          </form>
          {msg && <p role="status" className="bad">{msg.text}</p>}
          {rows.length > 0
            ? <SavedList rows={rows} onOpen={(r) => apply(r.settings, r.id)} onRemove={(id) => { removeLocal(id); refresh((n) => n + 1); }} />
            : <p className="hint">Nothing saved for this tool yet.</p>}
        </div>
      )}
    </div>
  );
}
