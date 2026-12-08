// Router choice depends on hosting (see HUB_PLAN.md):
//   GitHub Pages -> HashRouter   |   Vercel -> BrowserRouter (+ vercel.json rewrite)
// HashRouter works everywhere, so it's the default until hosting is decided.
export { HashRouter as Router } from "react-router-dom";
