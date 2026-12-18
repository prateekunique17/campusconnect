import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatDate, readFromLocalStorage } from "../content/storage.js";
import {
  fetchStudentRegistrations,
  cancelStudentRegistration,
} from "../content/supabaseApi.js";
import { showToast } from "../content/ToastContent.jsx";

export default function Registrations() {
  const activeUser = readFromLocalStorage("activeUser", { email: "" });
  const [activeTab, setActiveTab] = useState("upcoming");
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeUser?.email) {
      setLoading(false);
      return;
    }
    fetchStudentRegistrations(activeUser.email)
      .then((data) => setRegistrations(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeUser?.email]);

  const now = new Date();
  const upcomingRegs = useMemo(
    () =>
      registrations.filter(
        (r) => r.events && new Date(r.events.date) >= now
      ),
    [registrations]
  );
  const completedRegs = useMemo(
    () =>
      registrations.filter(
        (r) => r.events && new Date(r.events.date) < now
      ),
    [registrations]
  );

  const displayed = activeTab === "upcoming" ? upcomingRegs : completedRegs;

  async function handleCancel(regId) {
    if (!window.confirm("Cancel this event registration?")) return;
    try {
      await cancelStudentRegistration(regId, activeUser.email);
      setRegistrations((prev) => prev.filter((r) => r.id !== regId));
      showToast("Registration cancelled.");
    } catch (err) {
      showToast(err.message || "Could not cancel registration.", true);
    }
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Registrations
          </p>
          <h1>My Registrations</h1>
        </div>
        <Link to="/events" className="btn">
          Explore Events ↗
        </Link>
      </div>

      <div className="org-filter-bar" style={{ marginBottom: "20px" }}>
        <button
          type="button"
          className={`org-filter-btn ${activeTab === "upcoming" ? "active" : ""}`}
          onClick={() => setActiveTab("upcoming")}
        >
          Upcoming ({upcomingRegs.length})
        </button>
        <button
          type="button"
          className={`org-filter-btn ${activeTab === "completed" ? "active" : ""}`}
          onClick={() => setActiveTab("completed")}
        >
          Completed ({completedRegs.length})
        </button>
      </div>

      {loading ? (
        <div className="org-panel">
          <p className="org-empty">Loading your registrations...</p>
        </div>
      ) : displayed.length === 0 ? (
        <div className="org-panel org-empty-box">
          <h3>No {activeTab} registrations</h3>
          <p>Events you register for will appear here.</p>
          <Link to="/events" className="btn">
            Browse Campus Events
          </Link>
        </div>
      ) : (
        <ul className="org-list">
          {displayed.map((reg) => (
            <li key={reg.id} className="org-list-item">
              <div>
                <strong>{reg.events?.title || "Campus Event"}</strong>
                <span>
                  Reg ID: #{reg.id} · {formatDate(reg.events?.date)} ·{" "}
                  {reg.events?.venue} · Registered on{" "}
                  {formatDate(reg.created_at)}
                </span>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <Link to={`/events/${reg.event_id}`} className="org-btn-sm">
                  View Details
                </Link>
                {activeTab === "upcoming" && (
                  <button
                    type="button"
                    className="org-btn-sm danger"
                    onClick={() => handleCancel(reg.id)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
