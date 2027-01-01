import { useState } from "react";
import { useNavigate } from "react-router-dom";
import SavedList from "../components/SavedList.jsx";
import { findToolByCode } from "../registry.js";
import { listSaved, removeLocal, resolve } from "../settings/store.js";

// Global "Load by ID" page: opens the right tool with the settings applied.
export default function Settings() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [, refresh] = useState(0);
  const navigate = useNavigate();
  const rows = listSaved();

  const go = (tool, settings, label) => navigate(`/tool/${tool.slug}`, { state: { load: { settings, label } } });
  const load = (e) => {
    e.preventDefault();
    const r = resolve(text);
    if (r.error) setError(r.error); else go(r.tool, r.settings, r.label);
  };

  return (
    <div className="settings-page">
      <h2>Load settings</h2>
      <form onSubmit={load}>
        <label>Settings ID or code
          <input placeholder="RAIL-2612-001" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} />
        </label>
        <button className="primary" disabled={!text.trim()}>Open</button>
      </form>
      {error && <p role="status" className="bad">{error}</p>}
      <h3>Saved designs</h3>
      {rows.length > 0
        ? <SavedList rows={rows} onOpen={(r) => go(findToolByCode(r.id.split("-")[0]), r.settings, r.id)}
            onRemove={(id) => { removeLocal(id); refresh((n) => n + 1); }} />
        : <p className="hint">Nothing saved yet. Open a tool and press Save settings.</p>}
    </div>
  );
}
