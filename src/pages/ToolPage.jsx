import { Suspense, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import SettingsPanel from "../components/SettingsPanel.jsx";
import { findTool } from "../registry.js";
import { connectFrame } from "../settings/bridge.js";

function EmbedFrame({ tool, onHandle }) {
  const ref = useRef(null);
  useEffect(() => connectFrame(ref.current, onHandle), [onHandle]);
  return <iframe ref={ref} className="tool-frame" title={tool.name} allow="clipboard-write" src={`${import.meta.env.BASE_URL}${tool.file.replace(/^\//, "")}`} />;
}

function ToolView({ tool }) {
  const [handle, setHandle] = useState(null);
  const Component = tool.component;
  return (
    <div className="tool-page">
      <div className="tool-head">
        <h2>{tool.name} <span className="code">{tool.code}</span></h2>
        {tool.original && (
          <a className="hint original-link" href={`${import.meta.env.BASE_URL}${tool.original}`} target="_blank" rel="noreferrer">Original HTML</a>
        )}
      </div>
      <SettingsPanel tool={tool} handle={handle} />
      {tool.type === "embed" ? (
        <EmbedFrame tool={tool} onHandle={setHandle} />
      ) : (
        <Suspense fallback={<p className="empty">Loading…</p>}><Component onHandle={setHandle} /></Suspense>
      )}
    </div>
  );
}

export default function ToolPage() {
  const { slug } = useParams();
  const tool = findTool(slug);
  if (!tool) return <p className="empty">Tool not found. <Link to="/">Back to tools</Link></p>;
  return <ToolView key={tool.code} tool={tool} />;
}
