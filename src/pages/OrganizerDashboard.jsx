import { useState, useMemo, useEffect } from "react";
import {
  updateUserPassword,
  formatDate,
  getCategoryTag,
  readFromLocalStorage,
  saveToLocalStorage,
} from "../content/storage.js";
import {
  fetchOrganizerEvents,
  insertOrganizerEvent,
  patchOrganizerEvent,
  removeOrganizerEvent,
  fetchRegistrationCounts,
  fetchEventRegistrations,
  fetchOrganizerEnquiries,
  sendEnquiryReply,
  fetchOrganizerProfile,
  upsertOrganizerProfile,
  fetchEventFeedback,
  fetchEventCertificates,
  upsertCertificate,
} from "../content/supabaseApi.js";
import { downloadCSV, downloadExcel } from "../content/reportUtils.js";
import { showToast } from "../content/ToastContent.jsx";

const SECTIONS = [
  { id: "overview", label: "Overview", icon: "◈" },
  { id: "create", label: "Create Event", icon: "＋" },
  { id: "events", label: "My Events", icon: "◷" },
  { id: "certificates", label: "Certificates", icon: "⚑" },
  { id: "enquiries", label: "Enquiries", icon: "✉" },
  { id: "profile", label: "Organizer Info", icon: "◎" },
  { id: "account", label: "Account", icon: "⚙" },
];

const CATEGORIES = [
  "Technical",
  "Cultural",
  "Sports",
  "Workshop",
  "Seminar",
  "Hackathon",
];

export default function OrganizerDashboard({
  activeUser,
  theme,
  onToggleTheme,
  onLogout,
  onUserUpdate,
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [selectedCalDate, setSelectedCalDate] = useState(null);
  const [calMonthDate, setCalMonthDate] = useState(() => new Date());

  // Reports, Feedback & Certificates state
  const [reportEventId, setReportEventId] = useState("");
  const [reportRegs, setReportRegs] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [fbEventFilter, setFbEventFilter] = useState("all");
  const [fbRatingFilter, setFbRatingFilter] = useState("all");
  const [certEventId, setCertEventId] = useState("");
  const [certRegs, setCertRegs] = useState([]);
  const [certificates, setCertificates] = useState([]);

  // Events state
  const [events, setEvents] = useState([]);
  const [regCounts, setRegCounts] = useState({});
  const [viewingEvent, setViewingEvent] = useState(null);
  const [viewingRegistrations, setViewingRegistrations] = useState([]);
  const [editingEvent, setEditingEvent] = useState(null);

  async function handleViewEvent(ev) {
    setViewingEvent(ev);
    setViewingRegistrations([]);
    try {
      const regs = await fetchEventRegistrations(ev.id);
      setViewingRegistrations(regs);
    } catch {
      setViewingRegistrations([]);
    }
  }

  // Create Event form state
  const [posterPreview, setPosterPreview] = useState("");
  const [posterUrl, setPosterUrl] = useState("");

  // Enquiries state
  const [enquiries, setEnquiries] = useState([]);
  const [enquiryFilter, setEnquiryFilter] = useState("All");
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [replyText, setReplyText] = useState("");

  // Profile state
  const [profile, setProfile] = useState({
    name: activeUser.name,
    email: activeUser.email,
    organization: "Student Activities Council",
    department: "Computer Science & Engineering",
    phone: "+91 98765 43210",
    bio: "Organizing impactful campus workshops, hackathons, and cultural events.",
    avatar: "",
  });

  // Account settings state
  const [accountPrefs, setAccountPrefs] = useState(() =>
    readFromLocalStorage(`orgPrefs_${activeUser.email}`, {
      emailAlerts: true,
      registrationDigest: true,
    })
  );

  async function refreshDashboardData() {
    try {
      const evs = await fetchOrganizerEvents(activeUser.email);
      setEvents(evs);
      const ids = evs.map((ev) => ev.id);
      const [counts, enqs, prof, fbs, certs] = await Promise.all([
        fetchRegistrationCounts(ids),
        fetchOrganizerEnquiries(ids),
        fetchOrganizerProfile(activeUser.email, activeUser.name),
        fetchEventFeedback(ids),
        fetchEventCertificates(ids),
      ]);
      setRegCounts(counts);
      setEnquiries(enqs);
      setProfile(prof);
      setFeedbackList(fbs);
      setCertificates(certs);
      if (evs.length > 0 && !reportEventId) {
        setReportEventId(String(evs[0].id));
        setCertEventId(String(evs[0].id));
      }
    } catch (err) {
      showToast(err.message || "Failed to load organizer data.", true);
    }
  }

  useEffect(() => {
    refreshDashboardData();
  }, [activeUser.email]);

  useEffect(() => {
    if (!reportEventId) return;
    fetchEventRegistrations(Number(reportEventId))
      .then(setReportRegs)
      .catch(() => setReportRegs([]));
  }, [reportEventId]);

  useEffect(() => {
    if (!certEventId) return;
    fetchEventRegistrations(Number(certEventId))
      .then(setCertRegs)
      .catch(() => setCertRegs([]));
  }, [certEventId]);

  function getEventRegistrationCount(eventId) {
    return regCounts[eventId] || 0;
  }

  // Computed metrics for Overview
  const stats = useMemo(() => {
    const now = new Date();
    let upcoming = 0;
    let completed = 0;
    let totalRegistrations = 0;

    events.forEach((ev) => {
      const evDate = new Date(ev.date);
      if (evDate >= now) upcoming += 1;
      else completed += 1;
      totalRegistrations += getEventRegistrationCount(ev.id);
    });

    return {
      total: events.length,
      upcoming,
      completed,
      totalRegistrations,
    };
  }, [events]);

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return events
      .filter((ev) => new Date(ev.date) >= now)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [events]);

  const recentActivity = useMemo(() => {
    const items = [];
    events.slice(0, 3).forEach((ev) => {
      const rawDate = ev.created_at || ev.createdAt || ev.date;
      items.push({
        id: `ev-${ev.id}`,
        text: `Published "${ev.title || "Untitled Event"}"`,
        time: rawDate ? formatDate(rawDate) : "Recently",
        type: "event",
      });
    });
    enquiries.slice(0, 2).forEach((enq) => {
      const sender = enq.student_name || enq.studentName || "A student";
      const evTitle = enq.event_title || enq.eventTitle || "an event";
      const rawDate = enq.created_at || enq.createdAt;
      items.push({
        id: `enq-${enq.id}`,
        text: `Enquiry from ${sender} on "${evTitle}"`,
        time: rawDate ? formatDate(rawDate) : "Recently",
        type: "enquiry",
      });
    });
    return items.slice(0, 3);
  }, [events, enquiries]);

  // Poster file upload handler (compresses image to avoid DB payload timeouts)
  function handlePosterUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPosterPreview(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  // Create Event handler
  async function handleCreateEvent(e) {
    e.preventDefault();
    const form = e.target;
    const title = form.title.value.trim();
    const category = form.category.value;
    const description = form.description.value.trim();
    const date = form.date.value;
    const time = form.time.value;
    const venue = form.venue.value.trim();
    const organizer = form.organizer.value.trim();
    const seats = Number(form.seats.value);
    const image =
      posterPreview ||
      posterUrl.trim() ||
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80";

    if (!title || !description || !date || !time || !venue || !organizer) {
      showToast("Please fill in all required event fields.", true);
      return;
    }
    if (!seats || seats < 1) {
      showToast("Maximum seats must be at least 1.", true);
      return;
    }

    try {
      await insertOrganizerEvent({
        title,
        category,
        description,
        date: `${date}T${time}:00`,
        venue,
        organizer,
        seats,
        image,
        createdBy: activeUser.email,
      });

      await refreshDashboardData();
      form.reset();
      setPosterPreview("");
      setPosterUrl("");
      showToast("Event published!");
      setActiveSection("events");
    } catch (err) {
      showToast(err.message || "Failed to publish event.", true);
    }
  }

  // Edit Event handler
  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingEvent) return;
    const form = e.target;
    const title = form.title.value.trim();
    const category = form.category.value;
    const description = form.description.value.trim();
    const date = form.date.value;
    const time = form.time.value;
    const venue = form.venue.value.trim();
    const seats = Number(form.seats.value);

    if (!title || !description || !date || !time || !venue || seats < 1) {
      showToast("Please complete all fields with valid values.", true);
      return;
    }

    try {
      await patchOrganizerEvent(editingEvent.id, activeUser.email, {
        title,
        category,
        description,
        date: `${date}T${time}:00`,
        venue,
        seats,
      });

      await refreshDashboardData();
      setEditingEvent(null);
      showToast("Event updated!");
    } catch (err) {
      showToast(err.message || "Failed to update event.", true);
    }
  }

  // Delete Event handler
  async function handleDeleteEvent(eventId) {
    if (!window.confirm("Are you sure you want to delete this event?")) return;
    try {
      await removeOrganizerEvent(eventId, activeUser.email);
      await refreshDashboardData();
      if (viewingEvent?.id === eventId) setViewingEvent(null);
      showToast("Event deleted.");
    } catch (err) {
      showToast(err.message || "Failed to delete event.", true);
    }
  }

  // Enquiry Reply handler
  async function handleSendReply(e) {
    e.preventDefault();
    if (!selectedEnquiry || !replyText.trim()) {
      showToast("Please enter a reply message.", true);
      return;
    }
    try {
      const updated = await sendEnquiryReply(selectedEnquiry.id, replyText.trim());
      setEnquiries((prev) =>
        prev.map((enq) => (enq.id === updated.id ? updated : enq))
      );
      setSelectedEnquiry(updated);
      setReplyText("");
      showToast("Reply sent to student!");
    } catch (err) {
      showToast(err.message || "Failed to send reply.", true);
    }
  }

  // Profile Avatar upload
  function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProfile((prev) => ({ ...prev, avatar: reader.result }));
    };
    reader.readAsDataURL(file);
  }

  // Save Organizer Profile
  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!profile.name.trim() || !profile.organization.trim()) {
      showToast("Name and Organization are required.", true);
      return;
    }
    try {
      const saved = await upsertOrganizerProfile(activeUser.email, profile);
      setProfile(saved);
      if (onUserUpdate && saved.name !== activeUser.name) {
        const nextUser = { ...activeUser, name: saved.name };
        saveToLocalStorage("activeUser", nextUser);
        onUserUpdate(nextUser);
      }
      showToast("Organizer profile updated!");
    } catch (err) {
      showToast(err.message || "Failed to save profile.", true);
    }
  }

  // Update Password
  function handlePasswordChange(e) {
    e.preventDefault();
    const form = e.target;
    const currentPassword = form.currentPassword.value;
    const newPassword = form.newPassword.value;
    const confirmPassword = form.confirmPassword.value;

    if (newPassword.length < 6) {
      showToast("New password must be at least 6 characters.", true);
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("New passwords do not match.", true);
      return;
    }

    const res = updateUserPassword(activeUser.email, currentPassword, newPassword);
    if (!res.ok) {
      showToast(res.error, true);
      return;
    }
    form.reset();
    showToast("Password updated successfully!");
  }

  function handlePrefToggle(key) {
    const next = { ...accountPrefs, [key]: !accountPrefs[key] };
    setAccountPrefs(next);
    saveToLocalStorage(`orgPrefs_${activeUser.email}`, next);
    showToast("Account preferences saved.");
  }

  const filteredEnquiries = enquiries.filter((enq) =>
    enquiryFilter === "All" ? true : enq.status === enquiryFilter
  );

  return (
    <div className="org-shell swiss-admin-portal">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="org-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dedicated Organizer Sidebar */}
      <aside className={`org-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="org-brand-box">
          <div className="brand">
            Campus<span>Connect</span>
          </div>
        </div>

        <nav className="org-nav" aria-label="Organizer sections">
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className={`org-nav-item ${activeSection === sec.id ? "active" : ""}`}
              onClick={() => {
                setActiveSection(sec.id);
                setSidebarOpen(false);
              }}
            >
              <span className="org-nav-icon" aria-hidden="true">
                {sec.icon}
              </span>
              <span>{sec.label}</span>
              {sec.id === "enquiries" &&
                enquiries.filter((e) => e.status === "Pending").length > 0 && (
                  <span className="org-badge-count">
                    {enquiries.filter((e) => e.status === "Pending").length}
                  </span>
                )}
            </button>
          ))}
        </nav>

        <div className="org-sidebar-footer">
          <button
            type="button"
            className="theme-toggle org-theme-btn"
            onClick={onToggleTheme}
          >
            {theme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode"}
          </button>
          <button type="button" className="org-logout-btn" onClick={onLogout}>
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="org-main">
        <header className="org-topbar">
          <button
            type="button"
            className="org-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            ☰
          </button>
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> Organizer Portal
            </p>
            <h1 className="org-page-title">
              {SECTIONS.find((s) => s.id === activeSection)?.label}
            </h1>
          </div>
          <div className="org-user-pill">
            <span className="org-user-avatar">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.name} />
              ) : (
                (activeUser.name || "O").charAt(0).toUpperCase()
              )}
            </span>
            <div className="org-user-meta">
              <strong>{activeUser.name}</strong>
              <span>{profile.organization}</span>
            </div>
          </div>
        </header>

        <main className="org-content">
          {/* 1. OVERVIEW */}
          {activeSection === "overview" && (
            <div className="org-section">
              <div className="org-welcome-banner">
                <div>
                  <h2>Welcome back, {activeUser.name}</h2>
                  <p>
                    Manage your campus events, track student registrations, and
                    respond to enquiries from one place.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setActiveSection("create")}
                >
                  + Create Event
                </button>
              </div>

              <div className="org-stats-grid">
                <div className="org-stat-card">
                  <span className="org-stat-label">Total Events Created</span>
                  <strong className="org-stat-value">{stats.total}</strong>
                </div>
                <div className="org-stat-card">
                  <span className="org-stat-label">Upcoming Events</span>
                  <strong className="org-stat-value accent-text">
                    {stats.upcoming}
                  </strong>
                </div>
                <div className="org-stat-card">
                  <span className="org-stat-label">Completed Events</span>
                  <strong className="org-stat-value">{stats.completed}</strong>
                </div>
                <div className="org-stat-card">
                  <span className="org-stat-label">Total Student Registrations</span>
                  <strong className="org-stat-value accent-text">
                    {stats.totalRegistrations}
                  </strong>
                </div>
              </div>

              <div className="org-two-col">
                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>Upcoming Events</h3>
                  </div>
                  {upcomingEvents.length === 0 ? (
                    <p className="org-empty">
                      No upcoming events yet. Create your first event to get
                      started.
                    </p>
                  ) : (
                    <ul className="org-list">
                      {upcomingEvents.slice(0, 4).map((ev) => (
                        <li key={ev.id} className="org-list-item">
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {ev.image && (
                              <img
                                src={ev.image}
                                alt={ev.title}
                                style={{
                                  width: "42px",
                                  height: "42px",
                                  borderRadius: "8px",
                                  objectFit: "cover",
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <div>
                              <strong>{ev.title}</strong>
                              <span>
                                {formatDate(ev.date)} ·{" "}
                                {new Date(ev.date).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                · {ev.venue}
                              </span>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span className="org-pill">
                              {getEventRegistrationCount(ev.id)} / {ev.seats}
                            </span>
                            <button
                              type="button"
                              className="org-btn-sm"
                              onClick={() => {
                                setActiveSection("events");
                                handleViewEvent(ev);
                              }}
                            >
                              View
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>Recent Activity</h3>
                  </div>
                  {recentActivity.length === 0 ? (
                    <p className="org-empty">
                      Activity will appear here once you publish events or receive
                      enquiries.
                    </p>
                  ) : (
                    <ul className="org-list">
                      {recentActivity.map((act) => (
                        <li key={act.id} className="org-list-item">
                          <div>
                            <strong>{act.text}</strong>
                            <span>{act.time}</span>
                          </div>
                          <span className="org-pill">{act.type}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* 4. Recently Created Events & 5. Event Performance Overview */}
              <div className="org-two-col">
                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>Recently Created Events</h3>
                    <button
                      type="button"
                      className="org-btn-sm"
                      onClick={() => setActiveSection("events")}
                    >
                      View All
                    </button>
                  </div>
                  {events.length === 0 ? (
                    <p className="org-empty">No events created yet.</p>
                  ) : (
                    <ul className="org-list">
                      {events.slice(0, 4).map((ev) => {
                        const isUp = new Date(ev.date) >= new Date();
                        return (
                          <li key={ev.id} className="org-list-item">
                            <div>
                              <strong>{ev.title}</strong>
                              <span>
                                {ev.category} · Event: {formatDate(ev.date)}
                              </span>
                            </div>
                            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                              <span
                                className={`org-status-badge ${
                                  isUp ? "upcoming" : "completed"
                                }`}
                                style={{ position: "static" }}
                              >
                                {isUp ? "Upcoming" : "Completed"}
                              </span>
                              <button
                                type="button"
                                className="org-btn-sm"
                                onClick={() => {
                                  setActiveSection("events");
                                  setEditingEvent(ev);
                                }}
                              >
                                Edit
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>Event Performance Overview</h3>
                  </div>
                  {events.length === 0 ? (
                    <p className="org-empty">
                      Publish events to track registration progress.
                    </p>
                  ) : (
                    <div className="org-list">
                      {events.slice(0, 4).map((ev) => {
                        const count = getEventRegistrationCount(ev.id);
                        const pct = Math.min(
                          100,
                          Math.round((count / Math.max(1, ev.seats)) * 100)
                        );
                        return (
                          <div key={ev.id} className="org-list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: "6px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                              <strong>{ev.title}</strong>
                              <span>
                                {count} / {ev.seats} ({pct}%)
                              </span>
                            </div>
                            <div
                              style={{
                                height: "6px",
                                borderRadius: "999px",
                                background: "var(--surface)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  background: "var(--accent)",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* 7. Enquiries Summary & 8. Upcoming Events Calendar Widget */}
              <div className="org-two-col">
                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>Enquiries Summary</h3>
                    <button
                      type="button"
                      className="org-btn-sm"
                      onClick={() => setActiveSection("enquiries")}
                    >
                      View All Enquiries
                    </button>
                  </div>
                  <div
                    className="org-stats-grid"
                    style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: "14px" }}
                  >
                    <div className="org-stat-card">
                      <span className="org-stat-label">Total</span>
                      <strong className="org-stat-value">{enquiries.length}</strong>
                    </div>
                    <div className="org-stat-card">
                      <span className="org-stat-label">Pending</span>
                      <strong className="org-stat-value">
                        {enquiries.filter((e) => e.status === "Pending").length}
                      </strong>
                    </div>
                    <div className="org-stat-card">
                      <span className="org-stat-label">Responded</span>
                      <strong className="org-stat-value accent-text">
                        {enquiries.filter((e) => e.status === "Replied").length}
                      </strong>
                    </div>
                  </div>
                  {enquiries.length === 0 ? (
                    <p className="org-empty">No student enquiries yet.</p>
                  ) : (
                    <ul className="org-list">
                      {enquiries.slice(0, 3).map((enq) => (
                        <li key={enq.id} className="org-list-item">
                          <div>
                            <strong>{enq.subject}</strong>
                            <span>
                              {enq.student_name} · {enq.event_title} ·{" "}
                              {formatDate(enq.created_at)}
                            </span>
                          </div>
                          <span className="org-pill">{enq.status}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="org-panel">
                  <div className="org-panel-head">
                    <h3>
                      Upcoming Events Calendar (
                      {calMonthDate.toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      })}
                      )
                    </h3>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        className="org-btn-sm"
                        onClick={() => {
                          const next = new Date(calMonthDate);
                          next.setMonth(next.getMonth() - 1);
                          setCalMonthDate(next);
                          setSelectedCalDate(null);
                        }}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="org-btn-sm"
                        onClick={() => {
                          const next = new Date(calMonthDate);
                          next.setMonth(next.getMonth() + 1);
                          setCalMonthDate(next);
                          setSelectedCalDate(null);
                        }}
                      >
                        →
                      </button>
                    </div>
                  </div>
                  {(() => {
                    const year = calMonthDate.getFullYear();
                    const month = calMonthDate.getMonth();
                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                    const eventsByDay = {};
                    events.forEach((ev) => {
                      const d = new Date(ev.date);
                      if (d.getFullYear() === year && d.getMonth() === month) {
                        const day = d.getDate();
                        if (!eventsByDay[day]) eventsByDay[day] = [];
                        eventsByDay[day].push(ev);
                      }
                    });
                    return (
                      <div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                            gap: "6px",
                          }}
                        >
                          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(
                            (day) => {
                              const hasEvents = Boolean(eventsByDay[day]);
                              const isSelected = selectedCalDate === day;
                              return (
                                <button
                                  key={day}
                                  type="button"
                                  onClick={() => setSelectedCalDate(day)}
                                  className="org-btn-sm"
                                  style={{
                                    padding: "7px 4px",
                                    borderColor: hasEvents
                                      ? "var(--accent)"
                                      : "var(--border)",
                                    color: hasEvents
                                      ? "var(--accent)"
                                      : "var(--muted)",
                                    background: isSelected
                                      ? "rgba(57, 255, 20, 0.14)"
                                      : "var(--surface-2)",
                                  }}
                                >
                                  {day}
                                  {hasEvents ? " •" : ""}
                                </button>
                              );
                            }
                          )}
                        </div>
                        {selectedCalDate && (
                          <div style={{ marginTop: "12px" }}>
                            {(eventsByDay[selectedCalDate] || []).length === 0 ? (
                              <p className="org-empty">
                                No events on {selectedCalDate}{" "}
                                {now.toLocaleDateString("en-US", { month: "short" })}.
                              </p>
                            ) : (
                              <ul className="org-list">
                                {eventsByDay[selectedCalDate].map((ev) => (
                                  <li key={ev.id} className="org-list-item">
                                    <div>
                                      <strong>{ev.title}</strong>
                                      <span>{ev.venue}</span>
                                    </div>
                                    <button
                                      type="button"
                                      className="org-btn-sm"
                                      onClick={() => {
                                        setActiveSection("events");
                                        handleViewEvent(ev);
                                      }}
                                    >
                                      View
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </section>
              </div>
            </div>
          )}

          {/* 2. CREATE EVENT */}
          {activeSection === "create" && (
            <div className="org-section">
              <form className="org-panel org-form" onSubmit={handleCreateEvent}>
                <div className="org-form-grid">
                  <div className="org-field">
                    <label htmlFor="ev-title">Event Title *</label>
                    <input
                      id="ev-title"
                      name="title"
                      type="text"
                      placeholder="e.g. AI Builders Hackathon"
                      required
                    />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-category">Category *</label>
                    <select id="ev-category" name="category" defaultValue="Hackathon">
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="org-field org-field-full">
                    <label htmlFor="ev-desc">Description *</label>
                    <textarea
                      id="ev-desc"
                      name="description"
                      rows="4"
                      placeholder="Describe the event agenda, eligibility, and highlights..."
                      required
                    />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-date">Date *</label>
                    <input id="ev-date" name="date" type="date" required />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-time">Time *</label>
                    <input id="ev-time" name="time" type="time" required />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-venue">Venue *</label>
                    <input
                      id="ev-venue"
                      name="venue"
                      type="text"
                      placeholder="e.g. CS Block Auditorium"
                      required
                    />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-organizer">Organizer Name *</label>
                    <input
                      id="ev-organizer"
                      name="organizer"
                      type="text"
                      value={
                        activeUser.organization ||
                        profile.organization ||
                        activeUser.name
                      }
                      readOnly
                      required
                    />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-seats">Maximum Seats *</label>
                    <input
                      id="ev-seats"
                      name="seats"
                      type="number"
                      min="1"
                      defaultValue="50"
                      required
                    />
                  </div>

                  <div className="org-field">
                    <label htmlFor="ev-poster-file">Event Poster Upload</label>
                    <input
                      id="ev-poster-file"
                      type="file"
                      accept="image/*"
                      onChange={handlePosterUpload}
                    />
                  </div>

                  <div className="org-field org-field-full">
                    <label htmlFor="ev-poster-url">Or Poster Image URL</label>
                    <input
                      id="ev-poster-url"
                      type="url"
                      placeholder="https://example.com/poster.jpg"
                      value={posterUrl}
                      onChange={(e) => setPosterUrl(e.target.value)}
                    />
                  </div>
                </div>

                {(posterPreview || posterUrl) && (
                  <div className="org-poster-preview">
                    <p>Poster Preview</p>
                    <img src={posterPreview || posterUrl} alt="Event poster preview" />
                  </div>
                )}

                <div className="org-form-actions">
                  <button type="submit" className="btn">
                    Publish Event ↗
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 3. MY EVENTS */}
          {activeSection === "events" && (
            <div className="org-section">
              {events.length === 0 ? (
                <div className="org-panel org-empty-box">
                  <h3>No events created yet</h3>
                  <p>
                    Events you publish will appear here. Only you can edit or delete
                    your own events.
                  </p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setActiveSection("create")}
                  >
                    + Create Your First Event
                  </button>
                </div>
              ) : (
                <div className="org-events-grid">
                  {events.map((ev) => {
                    const regCount = getEventRegistrationCount(ev.id);
                    const isUpcoming = new Date(ev.date) >= new Date();
                    return (
                      <article key={ev.id} className="org-event-card">
                        <div className="org-event-thumb">
                          <img src={ev.image} alt={ev.title} />
                          <span
                            className={`org-status-badge ${
                              isUpcoming ? "upcoming" : "completed"
                            }`}
                          >
                            {isUpcoming ? "Upcoming" : "Completed"}
                          </span>
                        </div>
                        <div className="org-event-body">
                          <span className="tag">{getCategoryTag(ev.category)}</span>
                          <h3>{ev.title}</h3>
                          <p className="org-event-meta">
                            {formatDate(ev.date)} · {ev.venue}
                          </p>
                          <p className="org-event-regs">
                            Registrations: <strong>{regCount}</strong> / {ev.seats}
                          </p>
                          <div className="org-card-actions">
                            <button
                              type="button"
                              className="org-btn-sm"
                              onClick={() => handleViewEvent(ev)}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              className="org-btn-sm"
                              onClick={() => setEditingEvent(ev)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="org-btn-sm danger"
                              onClick={() => handleDeleteEvent(ev.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* View Event Modal */}
              {viewingEvent && (
                <div className="org-modal-backdrop" onClick={() => setViewingEvent(null)}>
                  <div
                    className="org-modal"
                    style={{
                      width: "92vw",
                      maxWidth: "1100px",
                      maxHeight: "88vh",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="org-modal-head">
                      <div>
                        <span className="tag">
                          {getCategoryTag(viewingEvent.category)}
                        </span>
                        <h3 style={{ marginTop: "6px" }}>{viewingEvent.title}</h3>
                      </div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <button
                          type="button"
                          className="org-btn-sm"
                          onClick={() => {
                            const headers = [
                              "Name",
                              "Student ID",
                              "Email",
                              "Phone",
                              "Department",
                              "Course",
                              "Semester",
                              "Batch",
                            ];
                            const rows = viewingRegistrations.map((r) => [
                              r.student_name,
                              r.student_id,
                              r.student_email,
                              r.phone,
                              r.department,
                              r.course,
                              r.semester,
                              r.batch,
                            ]);
                            downloadCSV(`${viewingEvent.title}_Report`, headers, rows);
                            showToast("CSV report downloaded!");
                          }}
                        >
                          Download CSV
                        </button>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: "6px 12px", fontSize: "0.82rem" }}
                          onClick={() => {
                            const headers = [
                              "Name",
                              "Student ID",
                              "Email",
                              "Phone",
                              "Department",
                              "Course",
                              "Semester",
                              "Batch",
                            ];
                            const rows = viewingRegistrations.map((r) => [
                              r.student_name,
                              r.student_id,
                              r.student_email,
                              r.phone,
                              r.department,
                              r.course,
                              r.semester,
                              r.batch,
                            ]);
                            downloadExcel(`${viewingEvent.title}_Report`, headers, rows);
                            showToast("Excel report downloaded!");
                          }}
                        >
                          Download Excel ↗
                        </button>
                        <button
                          type="button"
                          className="org-close-btn"
                          onClick={() => setViewingEvent(null)}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <img
                      src={viewingEvent.image}
                      alt={viewingEvent.title}
                      className="org-modal-img"
                    />
                    <p className="org-modal-desc">
                      {viewingEvent.description || "No description provided."}
                    </p>
                    <div
                      className="org-stats-grid"
                      style={{
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: "10px",
                        marginBottom: "18px",
                      }}
                    >
                      <div className="org-stat-card" style={{ padding: "12px" }}>
                        <span className="org-stat-label">Date</span>
                        <strong style={{ fontSize: "0.95rem" }}>
                          {formatDate(viewingEvent.date)}
                        </strong>
                      </div>
                      <div className="org-stat-card" style={{ padding: "12px" }}>
                        <span className="org-stat-label">Venue</span>
                        <strong style={{ fontSize: "0.95rem" }}>
                          {viewingEvent.venue}
                        </strong>
                      </div>
                      <div className="org-stat-card" style={{ padding: "12px" }}>
                        <span className="org-stat-label">Registrations</span>
                        <strong className="accent-text" style={{ fontSize: "0.95rem" }}>
                          {viewingRegistrations.length} / {viewingEvent.seats}
                        </strong>
                      </div>
                    </div>

                    <div>
                      <h4 style={{ marginBottom: "10px" }}>
                        Registered Students ({viewingRegistrations.length})
                      </h4>
                      {viewingRegistrations.length === 0 ? (
                        <p className="org-empty">No students registered yet.</p>
                      ) : (
                        <div style={{ overflowX: "auto" }}>
                          <table
                            style={{
                              width: "100%",
                              borderCollapse: "collapse",
                              fontSize: "0.86rem",
                            }}
                          >
                            <thead>
                              <tr
                                style={{
                                  textAlign: "left",
                                  borderBottom: "1px solid var(--border)",
                                  color: "var(--muted)",
                                }}
                              >
                                <th style={{ padding: "10px 8px" }}>Name</th>
                                <th style={{ padding: "10px 8px" }}>Roll / ID</th>
                                <th style={{ padding: "10px 8px" }}>Email</th>
                                <th style={{ padding: "10px 8px" }}>Phone</th>
                                <th style={{ padding: "10px 8px" }}>Department</th>
                                <th style={{ padding: "10px 8px" }}>Course / Sem</th>
                              </tr>
                            </thead>
                            <tbody>
                              {viewingRegistrations.map((reg) => (
                                <tr
                                  key={reg.id}
                                  style={{
                                    borderBottom: "1px solid var(--border)",
                                  }}
                                >
                                  <td style={{ padding: "10px 8px", fontWeight: 600 }}>
                                    {reg.student_name || "Student"}
                                  </td>
                                  <td style={{ padding: "10px 8px" }}>
                                    {reg.student_id || "N/A"}
                                  </td>
                                  <td style={{ padding: "10px 8px" }}>
                                    {reg.student_email}
                                  </td>
                                  <td style={{ padding: "10px 8px" }}>
                                    {reg.phone || "N/A"}
                                  </td>
                                  <td style={{ padding: "10px 8px" }}>
                                    {reg.department || "N/A"}
                                  </td>
                                  <td style={{ padding: "10px 8px" }}>
                                    {[reg.course, reg.semester, reg.batch]
                                      .filter(Boolean)
                                      .join(" · ") || "N/A"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div style={{ marginTop: "22px" }}>
                      {(() => {
                        const evFeedback = feedbackList.filter(
                          (f) => f.event_id === viewingEvent.id
                        );
                        return (
                          <>
                            <h4 style={{ marginBottom: "10px" }}>
                              Student Feedback ({evFeedback.length})
                            </h4>
                            {evFeedback.length === 0 ? (
                              <p className="org-empty">
                                No feedback submitted for this event yet.
                              </p>
                            ) : (
                              <ul className="org-list">
                                {evFeedback.map((fb) => (
                                  <li
                                    key={fb.id}
                                    className="org-list-item"
                                    style={{
                                      flexDirection: "column",
                                      alignItems: "stretch",
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                      }}
                                    >
                                      <strong>{fb.student_name}</strong>
                                      <span className="org-pill">
                                        {"★".repeat(fb.rating)}
                                      </span>
                                    </div>
                                    <span>{formatDate(fb.created_at)}</span>
                                    <p style={{ fontSize: "0.86rem", marginTop: "4px" }}>
                                      {fb.comment}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {/* Edit Event Modal */}
              {editingEvent && (
                <div className="org-modal-backdrop" onClick={() => setEditingEvent(null)}>
                  <div className="org-modal" onClick={(e) => e.stopPropagation()}>
                    <div className="org-modal-head">
                      <h3>Edit Event</h3>
                      <button
                        type="button"
                        className="org-close-btn"
                        onClick={() => setEditingEvent(null)}
                      >
                        ✕
                      </button>
                    </div>
                    <form className="org-form" onSubmit={handleSaveEdit}>
                      <div className="org-field">
                        <label>Title</label>
                        <input
                          name="title"
                          type="text"
                          defaultValue={editingEvent.title}
                          required
                        />
                      </div>
                      <div className="org-field">
                        <label>Category</label>
                        <select name="category" defaultValue={editingEvent.category}>
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="org-field">
                        <label>Description</label>
                        <textarea
                          name="description"
                          rows="3"
                          defaultValue={editingEvent.description || ""}
                          required
                        />
                      </div>
                      <div className="org-form-grid">
                        <div className="org-field">
                          <label>Date</label>
                          <input
                            name="date"
                            type="date"
                            defaultValue={editingEvent.date.slice(0, 10)}
                            required
                          />
                        </div>
                        <div className="org-field">
                          <label>Time</label>
                          <input
                            name="time"
                            type="time"
                            defaultValue={editingEvent.date.slice(11, 16) || "10:00"}
                            required
                          />
                        </div>
                      </div>
                      <div className="org-form-grid">
                        <div className="org-field">
                          <label>Venue</label>
                          <input
                            name="venue"
                            type="text"
                            defaultValue={editingEvent.venue}
                            required
                          />
                        </div>
                        <div className="org-field">
                          <label>Max Seats</label>
                          <input
                            name="seats"
                            type="number"
                            min="1"
                            defaultValue={editingEvent.seats}
                            required
                          />
                        </div>
                      </div>
                      <div className="org-form-actions">
                        <button type="submit" className="btn">
                          Save Changes
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EVENT REPORTS */}
          {activeSection === "reports" && (
            <div className="org-section">
              <div className="org-panel">
                <div className="org-panel-head">
                  <h3>Select Event for Report</h3>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="org-btn-sm"
                      onClick={() => {
                        const ev = events.find((e) => String(e.id) === reportEventId);
                        if (!ev) return;
                        const headers = [
                          "Name",
                          "Student ID",
                          "Email",
                          "Phone",
                          "Department",
                          "Course",
                          "Semester",
                          "Batch",
                        ];
                        const rows = reportRegs.map((r) => [
                          r.student_name,
                          r.student_id,
                          r.student_email,
                          r.phone,
                          r.department,
                          r.course,
                          r.semester,
                          r.batch,
                        ]);
                        downloadCSV(`${ev.title}_Report`, headers, rows);
                        showToast("CSV report downloaded!");
                      }}
                    >
                      Download CSV
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        const ev = events.find((e) => String(e.id) === reportEventId);
                        if (!ev) return;
                        const headers = [
                          "Name",
                          "Student ID",
                          "Email",
                          "Phone",
                          "Department",
                          "Course",
                          "Semester",
                          "Batch",
                        ];
                        const rows = reportRegs.map((r) => [
                          r.student_name,
                          r.student_id,
                          r.student_email,
                          r.phone,
                          r.department,
                          r.course,
                          r.semester,
                          r.batch,
                        ]);
                        downloadExcel(`${ev.title}_Report`, headers, rows);
                        showToast("Excel report downloaded!");
                      }}
                    >
                      Download Excel ↗
                    </button>
                  </div>
                </div>

                <div className="org-field" style={{ maxWidth: "420px", marginBottom: "18px" }}>
                  <label htmlFor="rep-event">Event</label>
                  <select
                    id="rep-event"
                    value={reportEventId}
                    onChange={(e) => setReportEventId(e.target.value)}
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({formatDate(ev.date)})
                      </option>
                    ))}
                  </select>
                </div>

                {(() => {
                  const deptCounts = {};
                  const courseCounts = {};
                  reportRegs.forEach((r) => {
                    const dept = r.department || "Unspecified";
                    const course = r.course || "Unspecified";
                    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
                    courseCounts[course] = (courseCounts[course] || 0) + 1;
                  });
                  return (
                    <div className="org-two-col" style={{ marginBottom: "18px" }}>
                      <div className="org-stat-card">
                        <span className="org-stat-label">Department-wise</span>
                        {Object.keys(deptCounts).length === 0 ? (
                          <p className="org-empty">No registrations yet.</p>
                        ) : (
                          Object.entries(deptCounts).map(([k, v]) => (
                            <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                              <span>{k}</span>
                              <strong>{v}</strong>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="org-stat-card">
                        <span className="org-stat-label">Course-wise</span>
                        {Object.keys(courseCounts).length === 0 ? (
                          <p className="org-empty">No registrations yet.</p>
                        ) : (
                          Object.entries(courseCounts).map(([k, v]) => (
                            <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                              <span>{k}</span>
                              <strong>{v}</strong>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })()}

                <h4 style={{ marginBottom: "10px" }}>
                  Registered Students ({reportRegs.length})
                </h4>
                {reportRegs.length === 0 ? (
                  <p className="org-empty">No students registered for this event.</p>
                ) : (
                  <ul className="org-list">
                    {reportRegs.map((r) => (
                      <li key={r.id} className="org-list-item">
                        <div>
                          <strong>{r.student_name}</strong>
                          <span>
                            {r.student_id || "N/A"} · {r.student_email} ·{" "}
                            {r.phone || "N/A"} · {r.department} ({r.course},{" "}
                            {r.semester}, {r.batch})
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* FEEDBACK MANAGEMENT */}
          {activeSection === "feedback" && (
            <div className="org-section">
              <div className="org-stats-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
                <div className="org-stat-card">
                  <span className="org-stat-label">Total Reviews</span>
                  <strong className="org-stat-value">{feedbackList.length}</strong>
                </div>
                <div className="org-stat-card">
                  <span className="org-stat-label">Average Rating</span>
                  <strong className="org-stat-value accent-text">
                    {feedbackList.length > 0
                      ? (
                          feedbackList.reduce((acc, f) => acc + f.rating, 0) /
                          feedbackList.length
                        ).toFixed(1)
                      : "0.0"}{" "}
                    ★
                  </strong>
                </div>
              </div>

              <div className="org-panel">
                <div className="org-panel-head" style={{ flexWrap: "wrap", gap: "10px" }}>
                  <h3>Student Feedback</h3>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <select
                      className="org-btn-sm"
                      value={fbEventFilter}
                      onChange={(e) => setFbEventFilter(e.target.value)}
                    >
                      <option value="all">All Events</option>
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                        </option>
                      ))}
                    </select>
                    <select
                      className="org-btn-sm"
                      value={fbRatingFilter}
                      onChange={(e) => setFbRatingFilter(e.target.value)}
                    >
                      <option value="all">All Ratings</option>
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(() => {
                  const filteredFb = feedbackList.filter((f) => {
                    const matchEv =
                      fbEventFilter === "all" ||
                      String(f.event_id) === fbEventFilter;
                    const matchRating =
                      fbRatingFilter === "all" ||
                      String(f.rating) === fbRatingFilter;
                    return matchEv && matchRating;
                  });
                  if (filteredFb.length === 0) {
                    return <p className="org-empty">No feedback matches your filter.</p>;
                  }
                  return (
                    <ul className="org-list">
                      {filteredFb.map((fb) => (
                        <li
                          key={fb.id}
                          className="org-list-item"
                          style={{ flexDirection: "column", alignItems: "stretch" }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <strong>
                              {fb.student_name} · {fb.event_title}
                            </strong>
                            <span className="org-pill">{"★".repeat(fb.rating)}</span>
                          </div>
                          <span>{formatDate(fb.created_at)}</span>
                          <p style={{ fontSize: "0.88rem", marginTop: "6px" }}>
                            {fb.comment}
                          </p>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>
            </div>
          )}

          {/* CERTIFICATE MANAGEMENT */}
          {activeSection === "certificates" && (
            <div className="org-section">
              <div className="org-panel">
                <div className="org-panel-head">
                  <h3>Issue & Manage Certificates</h3>
                </div>
                <div className="org-field" style={{ maxWidth: "420px", marginBottom: "18px" }}>
                  <label htmlFor="cert-event">Select Event</label>
                  <select
                    id="cert-event"
                    value={certEventId}
                    onChange={(e) => setCertEventId(e.target.value)}
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({formatDate(ev.date)})
                      </option>
                    ))}
                  </select>
                </div>

                {certRegs.length === 0 ? (
                  <p className="org-empty">
                    No registered students found for this event.
                  </p>
                ) : (
                  (() => {
                    const ev = events.find((e) => String(e.id) === certEventId);
                    const pendingRegs = certRegs.filter(
                      (reg) =>
                        !certificates.some(
                          (c) =>
                            c.event_id === Number(certEventId) &&
                            c.student_email === reg.student_email
                        )
                    );
                    const givenRegs = certRegs.filter((reg) =>
                      certificates.some(
                        (c) =>
                          c.event_id === Number(certEventId) &&
                          c.student_email === reg.student_email
                      )
                    );

                    const renderCertRow = (reg, existingCert) => (
                      <li key={reg.id} className="org-list-item">
                        <div>
                          <strong>{reg.student_name}</strong>
                          <span>
                            {reg.student_email} ·{" "}
                            {existingCert
                              ? `Issued (${existingCert.file_name})`
                              : "Pending"}
                          </span>
                        </div>
                        <label className="org-btn-sm" style={{ cursor: "pointer" }}>
                          {existingCert ? "Replace PDF" : "Upload PDF"}
                          <input
                            type="file"
                            accept="application/pdf"
                            hidden
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (file.type !== "application/pdf") {
                                showToast("Only PDF files are allowed.", true);
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = async () => {
                                try {
                                  const saved = await upsertCertificate({
                                    eventId: Number(certEventId),
                                    eventTitle: ev?.title || "Campus Event",
                                    studentEmail: reg.student_email,
                                    studentName: reg.student_name,
                                    fileUrl: reader.result,
                                    fileName: file.name,
                                  });
                                  setCertificates((prev) => [
                                    saved,
                                    ...prev.filter((c) => c.id !== saved.id),
                                  ]);
                                  showToast(
                                    `Certificate issued to ${reg.student_name}!`
                                  );
                                } catch (err) {
                                  showToast(
                                    err.message || "Failed to upload certificate.",
                                    true
                                  );
                                }
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </li>
                    );

                    return (
                      <div className="org-two-col">
                        <div>
                          <h4 style={{ marginBottom: "10px" }}>
                            Pending ({pendingRegs.length})
                          </h4>
                          {pendingRegs.length === 0 ? (
                            <p className="org-empty">All students have received certificates.</p>
                          ) : (
                            <ul className="org-list">
                              {pendingRegs.map((reg) => renderCertRow(reg, null))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <h4 style={{ marginBottom: "10px" }}>
                            Given ({givenRegs.length})
                          </h4>
                          {givenRegs.length === 0 ? (
                            <p className="org-empty">No certificates issued yet.</p>
                          ) : (
                            <ul className="org-list">
                              {givenRegs.map((reg) => {
                                const cert = certificates.find(
                                  (c) =>
                                    c.event_id === Number(certEventId) &&
                                    c.student_email === reg.student_email
                                );
                                return renderCertRow(reg, cert);
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          )}

          {/* 4. ENQUIRIES */}
          {activeSection === "enquiries" && (
            <div className="org-section">
              <div className="org-filter-bar">
                {["All", "Pending", "Replied"].map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`org-filter-btn ${
                      enquiryFilter === status ? "active" : ""
                    }`}
                    onClick={() => setEnquiryFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="org-two-col">
                <div className="org-panel">
                  <h3>Student Enquiries</h3>
                  {filteredEnquiries.length === 0 ? (
                    <p className="org-empty">No enquiries in this category.</p>
                  ) : (
                    <ul className="org-list">
                      {filteredEnquiries.map((enq) => (
                        <li
                          key={enq.id}
                          className={`org-list-item clickable ${
                            selectedEnquiry?.id === enq.id ? "selected" : ""
                          }`}
                          onClick={() => {
                            setSelectedEnquiry(enq);
                            setReplyText(enq.reply || "");
                          }}
                        >
                          <div>
                            <strong>{enq.subject}</strong>
                            <span>
                              {enq.student_name} · {enq.event_title}
                            </span>
                          </div>
                          <span
                            className={`org-status-badge ${
                              enq.status === "Pending" ? "upcoming" : "completed"
                            }`}
                          >
                            {enq.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="org-panel">
                  {selectedEnquiry ? (
                    <div className="org-enquiry-detail">
                      <h3>{selectedEnquiry.subject}</h3>
                      <p className="org-enquiry-meta">
                        From <strong>{selectedEnquiry.student_name}</strong> (
                        {selectedEnquiry.student_email} · Phone:{" "}
                        {selectedEnquiry.student_phone || "N/A"}) ·{" "}
                        {formatDate(selectedEnquiry.created_at)}
                      </p>
                      <div className="org-enquiry-msg">{selectedEnquiry.message}</div>

                      <form className="org-form" onSubmit={handleSendReply}>
                        <div className="org-field">
                          <label htmlFor="enq-reply">Your Response</label>
                          <textarea
                            id="enq-reply"
                            rows="4"
                            placeholder="Write your reply to the student..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            required
                          />
                        </div>
                        <button type="submit" className="btn">
                          {selectedEnquiry.status === "Replied"
                            ? "Update Reply"
                            : "Send Reply"}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <p className="org-empty">
                      Select an enquiry from the list to view details and respond.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5. ORGANIZER INFORMATION */}
          {activeSection === "profile" && (
            <div className="org-section">
              <form className="org-panel org-form" onSubmit={handleSaveProfile}>
                <div className="org-profile-header">
                  <div className="org-profile-avatar-lg">
                    {profile.avatar ? (
                      <img src={profile.avatar} alt={profile.name} />
                    ) : (
                      (profile.name || "O").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h3>{profile.name}</h3>
                    <p>{profile.organization}</p>
                    <label className="org-upload-label">
                      Change Profile Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        hidden
                      />
                    </label>
                  </div>
                </div>

                <div className="org-form-grid">
                  <div className="org-field">
                    <label htmlFor="prof-name">Organizer Name</label>
                    <input
                      id="prof-name"
                      type="text"
                      value={profile.name}
                      onChange={(e) =>
                        setProfile({ ...profile, name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="org-field">
                    <label htmlFor="prof-email">Email</label>
                    <input id="prof-email" type="email" value={profile.email} disabled />
                  </div>
                  <div className="org-field">
                    <label htmlFor="prof-org">Organization / Club</label>
                    <input
                      id="prof-org"
                      type="text"
                      value={profile.organization}
                      onChange={(e) =>
                        setProfile({ ...profile, organization: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="org-field">
                    <label htmlFor="prof-dept">Department</label>
                    <input
                      id="prof-dept"
                      type="text"
                      value={profile.department}
                      onChange={(e) =>
                        setProfile({ ...profile, department: e.target.value })
                      }
                    />
                  </div>
                  <div className="org-field">
                    <label htmlFor="prof-phone">Contact Phone</label>
                    <input
                      id="prof-phone"
                      type="tel"
                      value={profile.phone}
                      onChange={(e) =>
                        setProfile({ ...profile, phone: e.target.value })
                      }
                    />
                  </div>
                  <div className="org-field org-field-full">
                    <label htmlFor="prof-bio">About / Bio</label>
                    <textarea
                      id="prof-bio"
                      rows="3"
                      value={profile.bio}
                      onChange={(e) =>
                        setProfile({ ...profile, bio: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="org-form-actions">
                  <button type="submit" className="btn">
                    Save Profile
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 6. ACCOUNT */}
          {activeSection === "account" && (
            <div className="org-section org-two-col">
              <div className="org-panel">
                <h3>Account Settings</h3>
                <div className="org-pref-row">
                  <div>
                    <strong>Email Alerts for New Enquiries</strong>
                    <p>Receive notifications when students ask about your events.</p>
                  </div>
                  <button
                    type="button"
                    className={`org-toggle ${accountPrefs.emailAlerts ? "on" : ""}`}
                    onClick={() => handlePrefToggle("emailAlerts")}
                  >
                    {accountPrefs.emailAlerts ? "On" : "Off"}
                  </button>
                </div>
                <div className="org-pref-row">
                  <div>
                    <strong>Daily Registration Digest</strong>
                    <p>Summary of student sign-ups across your active events.</p>
                  </div>
                  <button
                    type="button"
                    className={`org-toggle ${
                      accountPrefs.registrationDigest ? "on" : ""
                    }`}
                    onClick={() => handlePrefToggle("registrationDigest")}
                  >
                    {accountPrefs.registrationDigest ? "On" : "Off"}
                  </button>
                </div>
                <div className="org-danger-zone">
                  <h4>Session</h4>
                  <p>Signed in as {activeUser.email}</p>
                  <button type="button" className="org-btn-sm danger" onClick={onLogout}>
                    Log out of Organizer Portal
                  </button>
                </div>
              </div>

              <form className="org-panel org-form" onSubmit={handlePasswordChange}>
                <h3>Password Management</h3>
                <div className="org-field">
                  <label htmlFor="acc-cur-pw">Current Password</label>
                  <input
                    id="acc-cur-pw"
                    name="currentPassword"
                    type="password"
                    required
                  />
                </div>
                <div className="org-field">
                  <label htmlFor="acc-new-pw">New Password</label>
                  <input
                    id="acc-new-pw"
                    name="newPassword"
                    type="password"
                    placeholder="At least 6 characters"
                    required
                  />
                </div>
                <div className="org-field">
                  <label htmlFor="acc-conf-pw">Confirm New Password</label>
                  <input
                    id="acc-conf-pw"
                    name="confirmPassword"
                    type="password"
                    required
                  />
                </div>
                <div className="org-form-actions">
                  <button type="submit" className="btn">
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
