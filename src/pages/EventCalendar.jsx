import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  fetchAllPublishedEvents,
  fetchRegistrationCounts,
  registerStudentForEvent,
} from "../content/supabaseApi.js";
import {
  formatDate,
  getCategoryTag,
  readFromLocalStorage,
} from "../content/storage.js";
import { showToast } from "../content/ToastContent.jsx";

const CATEGORIES = [
  "All",
  "Hackathon",
  "Workshop",
  "Seminar",
  "Cultural",
  "Sports",
  "Technical",
];

const CATEGORY_COLORS = {
  Hackathon: "#39FF14",
  Technical: "#38bdf8",
  Workshop: "#facc15",
  Seminar: "#c084fc",
  Cultural: "#fb7185",
  Sports: "#fb923c",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function EventCalendar({ activeUser }) {
  const [events, setEvents] = useState([]);
  const [regCounts, setRegCounts] = useState({});
  const [viewMode, setViewMode] = useState("month"); // "month" | "week"
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);

  async function loadCalendarData() {
    try {
      const evs = await fetchAllPublishedEvents();
      setEvents(evs);
      const ids = evs.map((e) => e.id);
      const counts = await fetchRegistrationCounts(ids);
      setRegCounts(counts);
    } catch {
      setEvents([]);
    }
  }

  useEffect(() => {
    loadCalendarData();
  }, []);

  const filteredEvents = useMemo(() => {
    if (selectedCategory === "All") return events;
    return events.filter(
      (ev) => (ev.category || "").toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [events, selectedCategory]);

  const eventsByDate = useMemo(() => {
    const map = {};
    filteredEvents.forEach((ev) => {
      const key = toDateKey(new Date(ev.date));
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [filteredEvents]);

  // Build Month grid (42 days)
  const monthDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      days.push({
        date: d,
        key: toDateKey(d),
        inMonth: d.getMonth() === month,
      });
    }
    return days;
  }, [currentDate]);

  // Build Week grid (7 days)
  const weekDays = useMemo(() => {
    const start = new Date(currentDate);
    start.setDate(currentDate.getDate() - currentDate.getDay());
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push({
        date: d,
        key: toDateKey(d),
        inMonth: true,
      });
    }
    return days;
  }, [currentDate]);

  function handlePrev() {
    const next = new Date(currentDate);
    if (viewMode === "month") next.setMonth(next.getMonth() - 1);
    else next.setDate(next.getDate() - 7);
    setCurrentDate(next);
  }

  function handleNext() {
    const next = new Date(currentDate);
    if (viewMode === "month") next.setMonth(next.getMonth() + 1);
    else next.setDate(next.getDate() + 7);
    setCurrentDate(next);
  }

  function handleToday() {
    setCurrentDate(new Date());
  }

  async function handleQuickRegister(ev) {
    const profile = readFromLocalStorage(`studentProfile_${activeUser.email}`, {
      name: activeUser.name || "Student",
      studentId: "CC-2026-0142",
      email: activeUser.email,
      department: "Computer Science & Engineering",
      course: "B.Tech",
      semester: "6th Semester",
      batch: "2024 - 2028",
      phone: "",
    });
    try {
      await registerStudentForEvent(ev, profile);
      const counts = await fetchRegistrationCounts([ev.id]);
      setRegCounts((prev) => ({ ...prev, ...counts }));
      showToast(`Registered for ${ev.title}!`);
    } catch (err) {
      showToast(err.message || "Registration failed.", true);
    }
  }

  const todayKey = toDateKey(new Date());
  const headerLabel =
    viewMode === "month"
      ? currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : `Week of ${formatDate(weekDays[0].date.toISOString())}`;

  const gridDays = viewMode === "month" ? monthDays : weekDays;

  return (
    <main className="container stu-page">
      <div className="cal-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Schedule
          </p>
          <h1>Campus Event Calendar</h1>
        </div>

        <div className="cal-controls">
          <div className="cal-view-switch">
            <button
              type="button"
              className={`org-filter-btn ${viewMode === "month" ? "active" : ""}`}
              onClick={() => setViewMode("month")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={`org-filter-btn ${viewMode === "week" ? "active" : ""}`}
              onClick={() => setViewMode("week")}
            >
              Weekly
            </button>
          </div>

          <div className="cal-nav-group">
            <button type="button" className="org-btn-sm" onClick={handlePrev}>
              ←
            </button>
            <button type="button" className="org-btn-sm" onClick={handleToday}>
              Today
            </button>
            <button type="button" className="org-btn-sm" onClick={handleNext}>
              →
            </button>
          </div>
        </div>
      </div>

      <div className="cal-toolbar">
        <h2 className="cal-month-label">{headerLabel}</h2>
        <div className="org-filter-bar cal-cats">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`org-filter-btn ${
                selectedCategory === cat ? "active" : ""
              }`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat !== "All" && (
                <span
                  className="cal-cat-dot"
                  style={{ background: CATEGORY_COLORS[cat] || "#39FF14" }}
                />
              )}
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="cal-grid-wrap">
        <div className="cal-weekdays">
          {WEEKDAYS.map((day) => (
            <div key={day} className="cal-weekday">
              {day}
            </div>
          ))}
        </div>

        <div className={`cal-grid ${viewMode === "week" ? "week" : ""}`}>
          {gridDays.map((cell) => {
            const dayEvents = eventsByDate[cell.key] || [];
            const isToday = cell.key === todayKey;
            return (
              <div
                key={cell.key}
                className={`cal-cell ${cell.inMonth ? "" : "muted"} ${
                  isToday ? "today" : ""
                }`}
              >
                <div className="cal-day-num">{cell.date.getDate()}</div>
                <div className="cal-day-events">
                  {dayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="cal-event-pill"
                      style={{
                        borderLeftColor:
                          CATEGORY_COLORS[ev.category] || "#39FF14",
                      }}
                      onClick={() => setSelectedEvent(ev)}
                      title={ev.title}
                    >
                      <span>{ev.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="org-modal-backdrop"
          onClick={() => setSelectedEvent(null)}
        >
          <div className="org-modal" onClick={(e) => e.stopPropagation()}>
            <div className="org-modal-head">
              <div>
                <span className="tag">
                  {getCategoryTag(selectedEvent.category)}
                </span>
                <h3 style={{ marginTop: "6px" }}>{selectedEvent.title}</h3>
              </div>
              <button
                type="button"
                className="org-close-btn"
                onClick={() => setSelectedEvent(null)}
              >
                ✕
              </button>
            </div>

            {selectedEvent.image && (
              <img
                src={selectedEvent.image}
                alt={selectedEvent.title}
                className="org-modal-img"
              />
            )}

            <p className="org-modal-desc">
              {selectedEvent.description || "No description provided."}
            </p>

            <div className="org-modal-meta">
              <span>Date: {formatDate(selectedEvent.date)}</span>
              <span>
                Time:{" "}
                {new Date(selectedEvent.date).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span>Venue: {selectedEvent.venue}</span>
              <span>Organizer: {selectedEvent.organizer}</span>
              <span>
                Available Seats:{" "}
                {Math.max(
                  0,
                  selectedEvent.seats - (regCounts[selectedEvent.id] || 0)
                )}{" "}
                / {selectedEvent.seats}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                marginTop: "18px",
                justifyContent: "flex-end",
              }}
            >
              <Link
                to={`/events/${selectedEvent.id}`}
                className="org-btn-sm"
              >
                Full Page
              </Link>
              <button
                type="button"
                className="btn"
                onClick={() => handleQuickRegister(selectedEvent)}
              >
                Register Now ↗
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
