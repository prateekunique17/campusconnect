import { useState, useEffect } from "react";
import { fetchStudentRegistrations } from "../content/supabaseApi.js";
import { formatDate } from "../content/storage.js";
import { downloadCSV, downloadExcel } from "../content/reportUtils.js";
import { showToast } from "../content/ToastContent.jsx";

export default function StudentReports({ activeUser }) {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStudentRegistrations(activeUser.email)
      .then(setRegistrations)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeUser.email]);

  const now = new Date();
  const completedCount = registrations.filter(
    (r) => r.events && new Date(r.events.date) < now
  ).length;

  function buildReportRows() {
    return registrations.map((r) => {
      const isCompleted = r.events && new Date(r.events.date) < now;
      return [
        `#${r.id}`,
        r.events?.title || "Campus Event",
        r.events?.category || "",
        formatDate(r.events?.date),
        r.events?.venue || "",
        isCompleted ? "Attended / Completed" : "Registered (Upcoming)",
        formatDate(r.created_at),
      ];
    });
  }

  function handleDownload(type) {
    if (!registrations.length) {
      showToast("No participation records to download.", true);
      return;
    }
    const headers = [
      "Reg ID",
      "Event Title",
      "Category",
      "Event Date",
      "Venue",
      "Attendance Status",
      "Registered On",
    ];
    const rows = buildReportRows();
    const filename = `CampusConnect_Participation_${activeUser.name.replace(/\s+/g, "_")}`;
    if (type === "csv") downloadCSV(filename, headers, rows);
    else downloadExcel(filename, headers, rows);
    showToast(`Downloaded ${type.toUpperCase()} participation report!`);
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Participation History
          </p>
          <h1>My Reports</h1>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className="org-btn-sm"
            onClick={() => handleDownload("csv")}
          >
            Download CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => handleDownload("excel")}
          >
            Download Excel ↗
          </button>
        </div>
      </div>

      <div className="org-stats-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: "22px" }}>
        <div className="org-stat-card">
          <span className="org-stat-label">Total Registered</span>
          <strong className="org-stat-value">{registrations.length}</strong>
        </div>
        <div className="org-stat-card">
          <span className="org-stat-label">Completed / Attended</span>
          <strong className="org-stat-value accent-text">{completedCount}</strong>
        </div>
        <div className="org-stat-card">
          <span className="org-stat-label">Upcoming</span>
          <strong className="org-stat-value">
            {registrations.length - completedCount}
          </strong>
        </div>
      </div>

      {loading ? (
        <div className="org-panel">
          <p className="org-empty">Loading participation history...</p>
        </div>
      ) : registrations.length === 0 ? (
        <div className="org-panel org-empty-box">
          <h3>No participation records yet</h3>
          <p>Register for campus events to build your participation report.</p>
        </div>
      ) : (
        <ul className="org-list">
          {registrations.map((r) => {
            const isCompleted = r.events && new Date(r.events.date) < now;
            return (
              <li key={r.id} className="org-list-item">
                <div>
                  <strong>{r.events?.title || "Campus Event"}</strong>
                  <span>
                    Reg #{r.id} · {r.events?.category} ·{" "}
                    {formatDate(r.events?.date)} · {r.events?.venue}
                  </span>
                </div>
                <span
                  className={`org-status-badge ${
                    isCompleted ? "completed" : "upcoming"
                  }`}
                  style={{ position: "static" }}
                >
                  {isCompleted ? "Attended" : "Upcoming"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
