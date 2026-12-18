import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="swiss-footer">
      <div className="swiss-container">
        <div className="swiss-footer-grid">
          <div>
            <div className="swiss-brand" style={{ marginBottom: "10px" }}>
              Campus<span>Connect</span>
            </div>
            <p style={{ fontSize: "0.88rem", color: "var(--sw-muted)", maxWidth: "280px" }}>
              A modern campus event discovery and participation platform built
              for students and student organizations.
            </p>
          </div>

          <div>
            <h4>Navigation</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/events">Explore Events</Link></li>
              <li><Link to="/calendar">Calendar</Link></li>
              <li><Link to="/login">Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h4>Categories</h4>
            <ul>
              <li><Link to="/events">Technical</Link></li>
              <li><Link to="/events">Cultural</Link></li>
              <li><Link to="/events">Sports</Link></li>
              <li><Link to="/events">Hackathon</Link></li>
            </ul>
          </div>

          <div>
            <h4>Contact</h4>
            <ul>
              <li>campusconnect@campus.edu</li>
              <li>Student Activities Center</li>
              <li>Mon–Fri · 9:00 AM – 6:00 PM</li>
            </ul>
          </div>
        </div>

        <div className="swiss-footer-bottom">
          <span>© 2026 CampusConnect. All rights reserved.</span>
          <span>Warm Swiss Modernist Edition</span>
        </div>
      </div>
    </footer>
  );
}
