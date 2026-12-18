import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import EventCard from "../components/EventCard.jsx";
import {
  getAllEvents,
  readFromLocalStorage,
  formatDate,
} from "../content/storage.js";
import {
  fetchAllPublishedEvents,
  fetchStudentRegistrations,
  fetchStudentEnquiries,
  fetchSavedEventIds,
} from "../content/supabaseApi.js";

const benefits = [
  {
    number: "01",
    title: "One clear calendar",
    text: "Find every fest, workshop, match and meet-up without chasing scattered announcements.",
  },
  {
    number: "02",
    title: "Built for student life",
    text: "Save the events that matter, register in seconds and keep your plans in one place.",
  },
  {
    number: "03",
    title: "Always in the loop",
    text: "Get the details you need at a glance: when, where, who is hosting and how many seats remain.",
  },
];

const CATEGORIES = [
  "Technical",
  "Cultural",
  "Sports",
  "Workshop",
  "Seminar",
  "Hackathon",
];

export default function Home({ activeUser }) {
  const [supabaseEvents, setSupabaseEvents] = useState([]);
  const [loadedFromDb, setLoadedFromDb] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [dbSavedIds, setDbSavedIds] = useState(null);
  const [selectedCalDate, setSelectedCalDate] = useState(null);
  const [calMonthDate, setCalMonthDate] = useState(() => new Date());

  useEffect(() => {
    fetchAllPublishedEvents()
      .then((evs) => {
        setSupabaseEvents(evs);
        setLoadedFromDb(true);
      })
      .catch(() => {});

    if (!activeUser) return;
    fetchStudentRegistrations(activeUser.email)
      .then(setRegistrations)
      .catch(() => {});
    fetchStudentEnquiries(activeUser.email)
      .then(setEnquiries)
      .catch(() => {});
    fetchSavedEventIds(activeUser.email)
      .then(setDbSavedIds)
      .catch(() => {});
  }, [activeUser?.email]);

  useEffect(() => {
    if (activeUser) return;
    const els = document.querySelectorAll(".swiss-reveal");
    if (!els.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeUser]);

  if (activeUser) {
    const savedIds =
      dbSavedIds !== null
        ? dbSavedIds
        : readFromLocalStorage(`savedEvents_${activeUser.email}`, []);
    const stuProfile = readFromLocalStorage(`studentProfile_${activeUser.email}`, {});
    const allEvents = loadedFromDb ? supabaseEvents : [];
    const registeredIds = new Set(registrations.map((r) => r.event_id));
    const now = new Date();
    const recentUnregisteredEvents = allEvents.filter(
      (ev) => !registeredIds.has(ev.id) && new Date(ev.date) >= now
    );

    // Build preferred categories from profile interests, past registrations, and saved events
    const preferredCategories = new Set(stuProfile.interests || []);
    registrations.forEach((r) => {
      if (r.events?.category) preferredCategories.add(r.events.category);
    });
    allEvents
      .filter((ev) => savedIds.includes(ev.id))
      .forEach((ev) => {
        if (ev.category) preferredCategories.add(ev.category);
      });

    const upcomingAvailable = recentUnregisteredEvents.filter(
      (ev) => new Date(ev.date) >= now && (ev.seats || 0) > 0
    );
    const matched = upcomingAvailable.filter((ev) =>
      preferredCategories.has(ev.category)
    );
    const recommendedEvents = (
      matched.length > 0 ? matched : upcomingAvailable
    ).slice(0, 3);
    const upcomingRegs = registrations.filter(
      (r) => r.events && new Date(r.events.date) >= now
    );
    const attendedRegs = registrations.filter(
      (r) => r.events && new Date(r.events.date) < now
    );

    return (
      <main className="container stu-page">
        <div className="org-welcome-banner">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> Student Overview
            </p>
            <h1>Welcome back, {activeUser.name}</h1>
            <p>
              Track your registered events, explore upcoming campus activities, and
              manage your enquiries.
            </p>
          </div>
          <Link to="/events" className="btn">
            Explore Events ↗
          </Link>
        </div>

        <div className="org-stats-grid" style={{ marginTop: "22px" }}>
          <div className="org-stat-card">
            <span className="org-stat-label">Registered Events</span>
            <strong className="org-stat-value">{registrations.length}</strong>
          </div>
          <div className="org-stat-card">
            <span className="org-stat-label">Upcoming Events</span>
            <strong className="org-stat-value accent-text">
              {upcomingRegs.length}
            </strong>
          </div>
          <div className="org-stat-card">
            <span className="org-stat-label">Attended Events</span>
            <strong className="org-stat-value">{attendedRegs.length}</strong>
          </div>
          <div className="org-stat-card">
            <span className="org-stat-label">Saved Events</span>
            <strong className="org-stat-value accent-text">
              {savedIds.length}
            </strong>
          </div>
        </div>

        <div className="org-two-col" style={{ marginTop: "22px" }}>
          <section className="org-panel">
            <div className="org-panel-head">
              <h3>Upcoming Registered Events</h3>
              <Link to="/registrations" className="text-link">
                View all →
              </Link>
            </div>
            {upcomingRegs.length === 0 ? (
              <p className="org-empty">
                No upcoming registrations yet. Explore events to register!
              </p>
            ) : (
              <ul className="org-list">
                {upcomingRegs.slice(0, 4).map((reg) => (
                  <li key={reg.id} className="org-list-item">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {reg.events?.image && (
                        <img
                          src={reg.events.image}
                          alt={reg.events.title}
                          style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "8px",
                            objectFit: "cover",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div>
                        <strong>{reg.events?.title}</strong>
                        <span>
                          {formatDate(reg.events?.date)} ·{" "}
                          {new Date(reg.events?.date).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          · {reg.events?.venue}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span className="org-pill">Registered</span>
                      <Link
                        to={`/events/${reg.event_id}`}
                        className="org-btn-sm"
                      >
                        View
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="org-panel">
            <div className="org-panel-head">
              <h3>Recently Published Events</h3>
              <Link to="/events" className="text-link">
                Explore →
              </Link>
            </div>
            {recentUnregisteredEvents.length === 0 ? (
              <p className="org-empty">No new unregistered events right now.</p>
            ) : (
              <ul className="org-list">
                {recentUnregisteredEvents.slice(0, 4).map((ev) => (
                  <li key={ev.id} className="org-list-item">
                    <div>
                      <strong>{ev.title}</strong>
                      <span>
                        {formatDate(ev.date)} · {ev.venue}
                      </span>
                    </div>
                    <Link to={`/events/${ev.id}`} className="org-btn-sm">
                      View
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section style={{ marginTop: "28px" }}>
          <div className="org-panel-head">
            <h3>Recommended Events For You</h3>
            <Link to="/events" className="text-link">
              View All →
            </Link>
          </div>
          {recommendedEvents.length === 0 ? (
            <div className="org-panel">
              <p className="org-empty">
                No upcoming recommendations right now. Check back soon!
              </p>
            </div>
          ) : (
            <div className="org-events-grid">
              {recommendedEvents.map((ev) => (
                <EventCard key={ev.id} ev={ev} />
              ))}
            </div>
          )}
        </section>

        {/* 6. Recent Activity + 7. My Enquiries Summary */}
        <div className="org-two-col" style={{ marginTop: "28px" }}>
          <section className="org-panel">
            <div className="org-panel-head">
              <h3>Recent Activity</h3>
            </div>
            {(() => {
              const activities = [
                ...registrations.map((r) => ({
                  id: `reg-${r.id}`,
                  text: `Registered for "${r.events?.title || "Event"}"`,
                  date: r.created_at,
                  tag: "Registration",
                })),
                ...enquiries.map((e) => ({
                  id: `enq-${e.id}`,
                  text:
                    e.status === "Replied" || e.status === "Responded"
                      ? `Organizer replied to "${e.subject}"`
                      : `Submitted enquiry "${e.subject}"`,
                  date: e.replied_at || e.created_at,
                  tag: "Enquiry",
                })),
              ]
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .slice(0, 3);

              if (activities.length === 0) {
                return (
                  <p className="org-empty">
                    Your recent registrations and enquiries will appear here.
                  </p>
                );
              }
              return (
                <ul className="org-list">
                  {activities.map((act) => (
                    <li key={act.id} className="org-list-item">
                      <div>
                        <strong>{act.text}</strong>
                        <span>{formatDate(act.date)}</span>
                      </div>
                      <span className="org-pill">{act.tag}</span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </section>

          <section className="org-panel">
            <div className="org-panel-head">
              <h3>My Enquiries Summary</h3>
              <Link to="/enquiries" className="text-link">
                View All Enquiries →
              </Link>
            </div>
            <div className="org-stats-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: "14px" }}>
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
                  {
                    enquiries.filter(
                      (e) => e.status === "Replied" || e.status === "Responded"
                    ).length
                  }
                </strong>
              </div>
            </div>
            {enquiries.length === 0 ? (
              <p className="org-empty">No enquiries submitted yet.</p>
            ) : (
              <div className="org-list-item">
                <div>
                  <strong>Latest: {enquiries[0].subject}</strong>
                  <span>
                    {enquiries[0].event_title} ·{" "}
                    {formatDate(enquiries[0].created_at)}
                  </span>
                </div>
                <span className="org-pill">
                  {enquiries[0].status === "Replied"
                    ? "Responded"
                    : enquiries[0].status}
                </span>
              </div>
            )}
          </section>
        </div>

        {/* 8. Upcoming Campus Calendar Widget */}
        <section className="org-panel" style={{ marginTop: "28px" }}>
          <div className="org-panel-head">
            <h3>
              Upcoming Campus Calendar (
              {calMonthDate.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
              )
            </h3>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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
              <Link to="/calendar" className="text-link">
                View Full Calendar →
              </Link>
            </div>
          </div>
          {(() => {
            const year = calMonthDate.getFullYear();
            const month = calMonthDate.getMonth();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const monthEvents = allEvents.filter((ev) => {
              const d = new Date(ev.date);
              return d.getFullYear() === year && d.getMonth() === month;
            });
            const eventsByDay = {};
            monthEvents.forEach((ev) => {
              const day = new Date(ev.date).getDate();
              if (!eventsByDay[day]) eventsByDay[day] = [];
              eventsByDay[day].push(ev);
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
                          className={`org-btn-sm ${isSelected ? "active" : ""}`}
                          style={{
                            padding: "8px 4px",
                            borderColor: hasEvents
                              ? "var(--accent)"
                              : "var(--border)",
                            color: hasEvents ? "var(--accent)" : "var(--muted)",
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
                  <div style={{ marginTop: "14px" }}>
                    <p className="org-empty" style={{ marginBottom: "8px" }}>
                      Events on {selectedCalDate}{" "}
                      {now.toLocaleDateString("en-US", { month: "short" })}:
                    </p>
                    {(eventsByDay[selectedCalDate] || []).length === 0 ? (
                      <p className="org-empty">No events scheduled on this date.</p>
                    ) : (
                      <ul className="org-list">
                        {eventsByDay[selectedCalDate].map((ev) => (
                          <li key={ev.id} className="org-list-item">
                            <div>
                              <strong>{ev.title}</strong>
                              <span>
                                {ev.category} · {ev.venue}
                              </span>
                            </div>
                            <Link to={`/events/${ev.id}`} className="org-btn-sm">
                              View
                            </Link>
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
      </main>
    );
  }
  // ----------------------------------------------------
  // 1. useState: Stores list of all events
  // ----------------------------------------------------
  const [eventsList] = useState(() => getAllEvents());

  // ----------------------------------------------------
  // 2. useEffect: Smooth scroll or initial greeting side-effect
  // ----------------------------------------------------
  useEffect(() => {
    // Subtle initial check or scroll top
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // ----------------------------------------------------
  // 3. useRef: References the featured section for quick link scrolling
  // ----------------------------------------------------
  const featuredRef = useRef(null);

  // ----------------------------------------------------
  // 4. useMemo: Derives the top 3 featured events and categories
  // ----------------------------------------------------
  const liveEvents = loadedFromDb ? supabaseEvents : [];
  const featuredEvents = useMemo(
    () =>
      liveEvents
        .filter((ev) => new Date(ev.date) >= new Date())
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 3),
    [liveEvents]
  );
  const upcomingTimeline = useMemo(
    () =>
      liveEvents
        .filter((ev) => new Date(ev.date) >= new Date())
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 3),
    [liveEvents]
  );

  const swissCategories = [
    {
      name: "Technical",
      tag: "01 · Code & Build",
      img: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=800&q=80",
    },
    {
      name: "Cultural",
      tag: "02 · Arts & Stage",
      img: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80",
    },
    {
      name: "Sports",
      tag: "03 · Athletics",
      img: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=80",
    },
    {
      name: "Entrepreneurship",
      tag: "04 · Ventures",
      img: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=800&q=80",
    },
  ];

  const experienceItems = [
    { num: "01", title: "Discover campus events", text: "Every fest, hackathon, seminar, and match curated in one place." },
    { num: "02", title: "Register with one click", text: "Use your student profile to join events instantly without repetitive forms." },
    { num: "03", title: "Connect with organizers", text: "Ask questions directly and get timely responses from event hosts." },
    { num: "04", title: "Manage participation", text: "Track registrations, saved events, and download PDF certificates." },
    { num: "05", title: "Explore opportunities", text: "Stay ahead with the interactive campus calendar and recommendations." },
  ];

  return (
    <main className="swiss-landing">
      {/* 3. Hero Section */}
      <section className="swiss-hero">
        <div className="swiss-container swiss-hero-grid">
          <div className="swiss-reveal visible">
            <span className="swiss-eyebrow">CampusConnect · Editorial Edition</span>
            <h1 className="swiss-hero-title">
              Your Campus. <span>Your People.</span> Your Moments.
            </h1>
            <p className="swiss-hero-desc">
              Discover workshops, hackathons, cultural nights, and tournaments
              across your university—curated with clarity and built for
              effortless participation.
            </p>
            <div className="swiss-hero-actions">
              <Link to="/events" className="swiss-btn-primary">
                Explore Events ↗
              </Link>
              <a href="#featured" className="swiss-btn-ghost">
                Discover More ↓
              </a>
            </div>
          </div>

          <div className="swiss-hero-visual swiss-reveal visible">
            <div className="swiss-geo-circle" aria-hidden="true" />
            <img
              src="https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1000&q=80"
              alt="Students gathered at a campus event"
              className="swiss-diag-main"
            />
            <img
              src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=600&q=80"
              alt="Campus auditorium session"
              className="swiss-diag-overlap"
            />
          </div>
        </div>
      </section>

      {/* 4. Event Categories */}
      <section className="swiss-section">
        <div className="swiss-container swiss-reveal">
          <div className="swiss-section-head">
            <div>
              <span className="swiss-eyebrow">Curated Tracks</span>
              <h2>Event Categories</h2>
            </div>
            <Link to="/events" className="swiss-btn-ghost">
              All Categories →
            </Link>
          </div>

          <div className="swiss-cat-grid">
            {swissCategories.map((cat) => (
              <Link key={cat.name} to="/events" className="swiss-cat-card">
                <img src={cat.img} alt={cat.name} loading="lazy" />
                <div className="swiss-cat-overlay" />
                <div className="swiss-cat-content">
                  <span>{cat.tag}</span>
                  <h3>{cat.name}</h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Featured Upcoming Events */}
      <section id="featured" className="swiss-section">
        <div className="swiss-container swiss-reveal">
          <div className="swiss-section-head">
            <div>
              <span className="swiss-eyebrow">Live From Campus</span>
              <h2>Featured Upcoming Events</h2>
            </div>
            <Link to="/events" className="swiss-btn-primary">
              Explore All Events ↗
            </Link>
          </div>

          {featuredEvents.length > 0 && (
            <div className="swiss-feat-grid">
              <article className="swiss-event-card">
                <div className="swiss-event-img-wrap">
                  <img src={featuredEvents[0].image} alt={featuredEvents[0].title} />
                </div>
                <div className="swiss-event-body">
                  <span className="swiss-eyebrow" style={{ marginBottom: 0 }}>
                    {featuredEvents[0].category}
                  </span>
                  <h3 style={{ fontSize: "1.6rem" }}>{featuredEvents[0].title}</h3>
                  <p className="swiss-event-meta">
                    {formatDate(featuredEvents[0].date)} · {featuredEvents[0].venue} ·{" "}
                    {featuredEvents[0].seats} seats
                  </p>
                  <div style={{ marginTop: "auto", paddingTop: "12px" }}>
                    <Link
                      to={`/events/${featuredEvents[0].id}`}
                      className="swiss-btn-primary"
                    >
                      View Details ↗
                    </Link>
                  </div>
                </div>
              </article>

              <div className="swiss-feat-stack">
                {featuredEvents.slice(1, 3).map((ev) => (
                  <article key={ev.id} className="swiss-event-card">
                    <div className="swiss-event-img-wrap">
                      <img src={ev.image} alt={ev.title} />
                    </div>
                    <div className="swiss-event-body">
                      <span className="swiss-eyebrow" style={{ marginBottom: 0 }}>
                        {ev.category}
                      </span>
                      <h3>{ev.title}</h3>
                      <p className="swiss-event-meta">
                        {formatDate(ev.date)} · {ev.venue} · {ev.seats} seats
                      </p>
                      <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                        <Link to={`/events/${ev.id}`} className="swiss-btn-ghost">
                          View Details →
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. Campus Experience Section */}
      <section id="experience" className="swiss-section">
        <div className="swiss-container swiss-reveal">
          <div className="swiss-section-head">
            <div>
              <span className="swiss-eyebrow">Why CampusConnect</span>
              <h2>Designed for modern campus life.</h2>
            </div>
          </div>

          <div className="swiss-exp-grid">
            {experienceItems.map((item) => (
              <div key={item.num} className="swiss-exp-card">
                <div className="swiss-exp-num">{item.num}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Upcoming Events Timeline Preview */}
      <section className="swiss-section">
        <div className="swiss-container swiss-reveal">
          <div className="swiss-section-head">
            <div>
              <span className="swiss-eyebrow">Schedule</span>
              <h2>Upcoming Events Preview</h2>
            </div>
            <Link to="/calendar" className="swiss-btn-ghost">
              Open Event Calendar →
            </Link>
          </div>

          <div className="swiss-timeline">
            {upcomingTimeline.map((ev) => (
              <div key={ev.id} className="swiss-time-card">
                <span className="swiss-eyebrow" style={{ marginBottom: "6px" }}>
                  {formatDate(ev.date)}
                </span>
                <h3 style={{ marginBottom: "6px" }}>{ev.title}</h3>
                <p className="swiss-event-meta" style={{ marginBottom: "14px" }}>
                  {ev.category} · {ev.venue}
                </p>
                <Link to={`/events/${ev.id}`} className="swiss-btn-ghost">
                  View Details →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Final Call to Action */}
      <section className="swiss-cta">
        <div className="swiss-container swiss-reveal">
          <span
            className="swiss-eyebrow"
            style={{ color: "#E8DFD0" }}
          >
            Join CampusConnect
          </span>
          <h2>Make your next campus moment count.</h2>
          <Link
            to="/events"
            className="swiss-btn-primary"
            style={{ background: "#F5F1E8", color: "#26231F", padding: "14px 28px" }}
          >
            Explore Events ↗
          </Link>
        </div>
      </section>
    </main>
  );
}
