import { NavLink, Outlet } from "react-router-dom";

export default function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">HTML Tools Hub</NavLink>
        <nav>
          <NavLink to="/" end>Tools</NavLink>
          <NavLink to="/settings">Load settings</NavLink>
        </nav>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
