import { Link } from "react-router-dom";

export default function ToolCard({ tool }) {
  return (
    <Link to={`/tool/${tool.slug}`} className="card">
      <div className="card-head">
        <span className="code">{tool.code}</span>
        <span className="type">{tool.type}</span>
      </div>
      <h3>{tool.name}</h3>
      {tool.description && <p>{tool.description}</p>}
      <div className="tags">
        {tool.tags?.map((t) => <span key={t} className="tag">{t}</span>)}
      </div>
    </Link>
  );
}
