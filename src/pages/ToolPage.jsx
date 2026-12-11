import { Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { findTool } from "../registry.js";

export default function ToolPage() {
  const { slug } = useParams();
  const tool = findTool(slug);
  if (!tool) return <p className="empty">Tool not found. <Link to="/">Back to tools</Link></p>;

  const Component = tool.component;
  return (
    <div className="tool-page">
      <div className="tool-head">
        <h2>{tool.name} <span className="code">{tool.code}</span></h2>
        {tool.original && (
          <a className="hint original-link" href={`${import.meta.env.BASE_URL}${tool.original}`} target="_blank" rel="noreferrer">Original HTML</a>
        )}
        {/* SettingsPanel goes here in Phase 3 */}
      </div>
      {tool.type === "embed" ? (
        <iframe className="tool-frame" title={tool.name} allow="clipboard-write" src={`${import.meta.env.BASE_URL}${tool.file.replace(/^\//, "")}`} />
      ) : (
        <Suspense fallback={<p className="empty">Loading…</p>}><Component /></Suspense>
      )}
    </div>
  );
}
