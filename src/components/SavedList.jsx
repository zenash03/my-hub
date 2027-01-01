import { useState } from "react";

export default function SavedList({ rows, onOpen, onRemove }) {
  const [confirm, setConfirm] = useState(null);
  return (
    <ul className="saved-list">
      {rows.map((r) => {
        const key = r.where + r.id;
        return (
          <li key={key}>
            <span className="code">{r.id}</span>
            <span className="saved-name">{r.name || "Untitled"}</span>
            <span className="hint">{r.where === "hub" ? "Stored in the Hub" : "This browser only"}</span>
            <span className="saved-actions">
              {r.where === "browser" && (
                <button onClick={() => { if (confirm === key) { setConfirm(null); onRemove(r.id); } else setConfirm(key); }}>
                  {confirm === key ? "Remove for good?" : "Remove"}
                </button>
              )}
              <button onClick={() => onOpen(r)}>Load</button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
