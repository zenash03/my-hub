import { useMemo, useState } from "react";
import { tools } from "../registry.js";
import ToolCard from "../components/ToolCard.jsx";

export default function Home() {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const allTags = useMemo(() => [...new Set(tools.flatMap((t) => t.tags || []))].sort(), []);

  const shown = tools.filter((t) => {
    const hay = `${t.name} ${t.code} ${t.description || ""} ${(t.tags || []).join(" ")}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (!tag || t.tags?.includes(tag));
  });

  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder="Search tools…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">All tags</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      {tools.length === 0 ? (
        <p className="empty">No tools yet. Say "add this HTML to my hub" to add the first one.</p>
      ) : shown.length === 0 ? (
        <p className="empty">No tools match.</p>
      ) : (
        <div className="grid">{shown.map((t) => <ToolCard key={t.code} tool={t} />)}</div>
      )}
    </>
  );
}
