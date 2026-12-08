import { useState } from "react";

// Global "Load by ID" page. Lookup + jump-to-tool is built in Phase 3 (Settings).
const ID_RE = /^[A-Z]{3,4}-\d{4}-\d{3}$/;

export default function Settings() {
  const [value, setValue] = useState("");
  const v = value.trim().toUpperCase();
  const valid = ID_RE.test(v);

  return (
    <div className="settings-page">
      <h2>Load settings</h2>
      <p>Enter a Settings ID like <code>MGT-2612-001</code> or an export code like <code>MGT:…</code>.</p>
      <input placeholder="MGT-2612-001" value={value} onChange={(e) => setValue(e.target.value)} />
      {v && <p className="hint">{valid ? "Valid ID format. Loading arrives in Phase 3." : "Not a valid Settings ID yet."}</p>}
    </div>
  );
}
