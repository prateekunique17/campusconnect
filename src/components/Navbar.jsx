import { NavLink } from "react-router-dom";

export default function Navbar({ theme, activeUser, onToggleTheme, onLogout }) {
  if (!activeUser) {
    return (
      <header className="swiss-navbar">
        <div className="swiss-navbar-inner">
          <NavLink to="/" className="swiss-brand">
            Campus<span>Connect</span>
          </NavLink>

          <nav className="swiss-nav-links" aria-label="Primary">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/events">Explore Events</NavLink>
            <NavLink to="/calendar">Calendar</NavLink>
            <a href="#experience">About</a>
          </nav>

          <div className="swiss-nav-actions">
            <button
              type="button"
              className="swiss-theme-btn"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
            >
              {theme === "light" ? "🌙 Dark" : "☀️ Light"}
            </button>
            <NavLink to="/login?role=organizer" className="swiss-btn-ghost">
              Organizer 
            </NavLink>
            <NavLink to="/login" className="swiss-btn-ghost">
              Student
            </NavLink>
            <NavLink to="/login" className="swiss-btn-primary">
              Get Started ↗
            </NavLink>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="navbar">
      <div className="container">
        <div className="brand">
          Campus<span>Connect</span>
        </div>
        <nav className="nav-links">
          <NavLink to="/" end>
            Overview
          </NavLink>
          <NavLink to="/events">Explore Events</NavLink>
          <NavLink to="/registrations">My Registrations</NavLink>
        </nav>
        <div className="nav-actions">
          <button
            id="theme-toggle"
            className="theme-toggle"
            onClick={onToggleTheme}
          >
            {theme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode"}
          </button>
          <button className="nav-login" onClick={onLogout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
