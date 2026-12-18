import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import {
  findEventById,
  formatDate,
  getCategoryTag,
  readFromLocalStorage,
  saveToLocalStorage,
} from "../content/storage.js";
import {
  registerStudentForEvent,
  cancelStudentRegistration,
  fetchRegistrationCounts,
  fetchAllPublishedEvents,
  saveEventForStudent,
  unsaveEventForStudent,
  submitEventFeedback,
} from "../content/supabaseApi.js";
import { supabase } from "../lib/supabase.js";
import { showToast } from "../content/ToastContent.jsx";
import EventCard from "../components/EventCard.jsx";

function getCountdown(date) {
  const timeLeft = Math.max(0, new Date(date).getTime() - Date.now());
  return {
    days: Math.floor(timeLeft / 86400000),
    hours: Math.floor((timeLeft % 86400000) / 3600000),
    minutes: Math.floor((timeLeft % 3600000) / 60000),
    seconds: Math.floor((timeLeft % 60000) / 1000),
  };
}

export default function EventDetails() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registration, setRegistration] = useState(null);
  const [regCount, setRegCount] = useState(0);
  const [relatedEvents, setRelatedEvents] = useState([]);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [existingFeedback, setExistingFeedback] = useState(null);
  const [fbRating, setFbRating] = useState(5);

  const activeUser = readFromLocalStorage("activeUser", { email: "" });
  const savedKey = activeUser?.email ? `savedEvents_${activeUser.email}` : null;
  const [isSaved, setIsSaved] = useState(() =>
    savedKey ? readFromLocalStorage(savedKey, []).includes(Number(id)) : false
  );

  useEffect(() => {
    setLoading(true);
    supabase
      .from("events")
      .select("*")
      .eq("id", Number(id))
      .maybeSingle()
      .then(({ data }) => {
        if (data) setEvent(data);
        setLoading(false);
      });

    fetchRegistrationCounts([Number(id)])
      .then((counts) => {
        setRegCount(counts[Number(id)] || 0);
      })
      .catch(() => {});

    fetchAllPublishedEvents()
      .then((evs) => {
        const now = new Date();
        setRelatedEvents(
          evs
            .filter((e) => e.id !== Number(id) && new Date(e.date) >= now)
            .slice(0, 3)
        );
      })
      .catch(() => {});

    if (activeUser?.email) {
      supabase
        .from("registrations")
        .select("*")
        .eq("event_id", Number(id))
        .eq("student_email", activeUser.email)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setRegistration(data);
        });

      supabase
        .from("feedback")
        .select("*")
        .eq("event_id", Number(id))
        .eq("student_email", activeUser.email)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setExistingFeedback(data);
        });
    }
  }, [id, activeUser?.email]);

  useEffect(() => {
    if (!event?.date) return;
    setCountdown(getCountdown(event.date));
    const timer = setInterval(() => {
      setCountdown(getCountdown(event.date));
    }, 1000);
    return () => clearInterval(timer);
  }, [event?.date]);

  if (loading) {
    return (
      <main className="container stu-page">
        <div className="org-panel">
          <p className="org-empty">Loading event details...</p>
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="container stu-page">
        <div className="org-panel org-empty-box">
          <h3>Event not found</h3>
          <Link to="/events" className="btn">
            Back to Explore Events
          </Link>
        </div>
      </main>
    );
  }

  const isExpired = new Date(event.date) < new Date();
  const displaySeats = Math.max(0, event.seats - regCount);
  const fallbackPoster =
    "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80";

  async function handleRegister() {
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
      const created = await registerStudentForEvent(event, profile);
      setRegistration(created);
      const counts = await fetchRegistrationCounts([event.id]);
      setRegCount(counts[event.id] || 0);
      showToast(`Registered for ${event.title}!`);
    } catch (err) {
      showToast(err.message || "Registration failed.", true);
    }
  }

  async function handleCancel() {
    if (!registration || !window.confirm("Cancel your registration?")) return;
    try {
      await cancelStudentRegistration(registration.id, activeUser.email);
      setRegistration(null);
      const counts = await fetchRegistrationCounts([event.id]);
      setRegCount(counts[event.id] || 0);
      showToast("Registration cancelled.");
    } catch (err) {
      showToast(err.message || "Could not cancel registration.", true);
    }
  }

  async function handleToggleSave() {
    if (!savedKey) return;
    const current = readFromLocalStorage(savedKey, []);
    const willSave = !isSaved;
    try {
      if (willSave) await saveEventForStudent(event.id, activeUser.email);
      else await unsaveEventForStudent(event.id, activeUser.email);
      const next = willSave
        ? [...new Set([...current, event.id])]
        : current.filter((eid) => eid !== event.id);
      saveToLocalStorage(savedKey, next);
      setIsSaved(willSave);
      showToast(willSave ? "Event saved!" : "Removed from saved events.");
    } catch (err) {
      showToast(err.message || "Could not update saved event.", true);
    }
  }

  return (
    <main className="container mag-page">
      <div className="mag-topbar">
        <Link to="/events" className="org-btn-sm">
          ← Back to Explore Events
        </Link>
        <span className="tag">{getCategoryTag(event.category)}</span>
      </div>

      {/* 3. Immersive Hero */}
      <section className="mag-hero">
        <img
          src={event.image || fallbackPoster}
          alt={event.title}
          className="mag-hero-img"
        />
        <div className="mag-hero-overlay" />
        <div className="mag-hero-content">
          <span className="tag">{getCategoryTag(event.category)}</span>
          <h1 className="mag-hero-title">{event.title}</h1>
          <p className="mag-hero-meta">
            {formatDate(event.date)} ·{" "}
            {new Date(event.date).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {event.venue}
          </p>
        </div>
      </section>

      {/* 4. Event Information Strip */}
      <section className="mag-info-strip">
        <div className="mag-info-cell">
          <span>Date & Time</span>
          <strong>
            {formatDate(event.date)} ·{" "}
            {new Date(event.date).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </strong>
        </div>
        <div className="mag-info-cell">
          <span>Venue</span>
          <strong>{event.venue}</strong>
        </div>
        <div className="mag-info-cell">
          <span>Organizer</span>
          <strong>{event.organizer}</strong>
        </div>
        <div className="mag-info-cell">
          <span>Available Seats</span>
          <strong>{displaySeats} remaining</strong>
        </div>
        <div className="mag-info-cell">
          <span>Category</span>
          <strong>{event.category}</strong>
        </div>
      </section>

      {/* 5. About + 6. Registration + 7. Countdown */}
      <section className="mag-editorial-grid">
        <div className="mag-story">
          <h2>The Experience</h2>
          <p>
            {event.description ||
              "Join fellow students for an engaging campus experience hosted by " +
                event.organizer +
                "."}
          </p>

          {/* 8. Organizer Info */}
          <div className="org-panel" style={{ marginTop: "32px" }}>
            <div className="org-panel-head" style={{ marginBottom: "8px" }}>
              <div>
                <span className="eyebrow">Hosted By</span>
                <h3>{event.organizer}</h3>
              </div>
              <Link to="/enquiries" className="org-btn-sm">
                Ask Organizer ↗
              </Link>
            </div>
            <p className="org-empty">
              Have questions about eligibility, schedule, or prerequisites? Send
              an enquiry directly to the organizer.
            </p>
          </div>
        </div>

        <aside className="mag-action-box">
          {!isExpired ? (
            <div className="mag-countdown">
              <div className="mag-cd-box">
                <strong>{countdown.days}</strong>
                <span>Days</span>
              </div>
              <div className="mag-cd-box">
                <strong>{countdown.hours}</strong>
                <span>Hrs</span>
              </div>
              <div className="mag-cd-box">
                <strong>{countdown.minutes}</strong>
                <span>Min</span>
              </div>
              <div className="mag-cd-box">
                <strong>{countdown.seconds}</strong>
                <span>Sec</span>
              </div>
            </div>
          ) : (
            <span className="org-pill" style={{ alignSelf: "flex-start" }}>
              Event Completed
            </span>
          )}

          {registration ? (
            <>
              <p className="registered-message" style={{ display: "block" }}>
                Registered for this event (Reg #{registration.id})
              </p>
              {!isExpired && (
                <button
                  type="button"
                  className="org-btn-sm danger"
                  onClick={handleCancel}
                >
                  Cancel Registration
                </button>
              )}
            </>
          ) : isExpired ? (
            <p className="org-empty">This event has already ended.</p>
          ) : displaySeats <= 0 ? (
            <p className="org-empty">This event is currently full.</p>
          ) : (
            <button
              type="button"
              className="btn"
              style={{ width: "100%" }}
              onClick={handleRegister}
            >
              Register Now ↗
            </button>
          )}

          {savedKey && (
            <button
              type="button"
              className="org-btn-sm"
              style={{ width: "100%", padding: "10px" }}
              onClick={handleToggleSave}
            >
              {isSaved ? "Saved ★" : "Save Event"}
            </button>
          )}

          {/* 9. Feedback for Verified Attendees */}
          {registration && isExpired && (
            <div style={{ marginTop: "10px", paddingTop: "14px", borderTop: "1px solid var(--border)" }}>
              <h4 style={{ marginBottom: "10px" }}>Event Feedback</h4>
              {existingFeedback ? (
                <div className="org-list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>Your Rating</strong>
                    <span className="org-pill">{"★".repeat(existingFeedback.rating)}</span>
                  </div>
                  <p style={{ fontSize: "0.86rem", marginTop: "6px" }}>
                    {existingFeedback.comment}
                  </p>
                </div>
              ) : (
                <form
                  className="org-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const comment = e.target.comment.value.trim();
                    if (!comment) return;
                    try {
                      const saved = await submitEventFeedback({
                        eventId: event.id,
                        eventTitle: event.title,
                        studentEmail: activeUser.email,
                        studentName: activeUser.name || "Student",
                        rating: fbRating,
                        comment,
                      });
                      setExistingFeedback(saved);
                      showToast("Feedback submitted!");
                    } catch (err) {
                      showToast(err.message || "Could not submit feedback.", true);
                    }
                  }}
                >
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`org-filter-btn ${fbRating >= star ? "active" : ""}`}
                        onClick={() => setFbRating(star)}
                      >
                        ★ {star}
                      </button>
                    ))}
                  </div>
                  <div className="org-field">
                    <textarea
                      name="comment"
                      rows="3"
                      placeholder="Share your feedback..."
                      required
                    />
                  </div>
                  <button type="submit" className="btn" style={{ width: "100%" }}>
                    Submit Feedback ↗
                  </button>
                </form>
              )}
            </div>
          )}
        </aside>
      </section>

      {/* 10. Related Events */}
      {relatedEvents.length > 0 && (
        <section style={{ marginTop: "48px" }}>
          <div className="org-panel-head">
            <h3>Related Upcoming Events</h3>
            <Link to="/events" className="text-link">
              Explore All →
            </Link>
          </div>
          <div className="org-events-grid">
            {relatedEvents.map((ev) => (
              <EventCard key={ev.id} ev={ev} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
