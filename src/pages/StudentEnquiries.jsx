import { useState, useEffect } from "react";
import {
  fetchAllPublishedEvents,
  fetchStudentEnquiries,
  submitStudentEnquiry,
} from "../content/supabaseApi.js";
import { formatDate, getAllEvents, readFromLocalStorage } from "../content/storage.js";
import { showToast } from "../content/ToastContent.jsx";

export default function StudentEnquiries({ activeUser }) {
  const [events, setEvents] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    const now = new Date();
    fetchAllPublishedEvents()
      .then((evs) => {
        const list = evs.length ? evs : getAllEvents();
        setEvents(list.filter((ev) => new Date(ev.date) >= now));
      })
      .catch(() =>
        setEvents(getAllEvents().filter((ev) => new Date(ev.date) >= now))
      );

    fetchStudentEnquiries(activeUser.email)
      .then(setEnquiries)
      .catch(() => {});
  }, [activeUser.email]);

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const eventId = Number(form.eventId.value);
    const selectedEvent = events.find((ev) => ev.id === eventId);
    const subject = form.subject.value.trim();
    const message = form.message.value.trim();

    if (!subject || !message) {
      showToast("Please fill in subject and message.", true);
      return;
    }

    const profile = readFromLocalStorage(`studentProfile_${activeUser.email}`, {});

    try {
      const created = await submitStudentEnquiry({
        eventId: selectedEvent?.id || null,
        eventTitle: selectedEvent?.title || "General Campus Enquiry",
        studentName: activeUser.name,
        studentEmail: activeUser.email,
        studentPhone: profile.phone || "",
        subject,
        message,
      });
      setEnquiries((prev) => [created, ...prev]);
      form.reset();
      showToast("Enquiry sent to the organizer!");
    } catch (err) {
      showToast(err.message || "Failed to submit enquiry.", true);
    }
  }

  const filtered = enquiries.filter((enq) => {
    if (filter === "All") return true;
    if (filter === "Responded") return enq.status === "Replied" || enq.status === "Responded";
    return enq.status === filter;
  });

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Support
          </p>
          <h1>My Enquiries</h1>
        </div>
      </div>

      <div className="org-two-col">
        <form className="org-panel org-form" onSubmit={handleSubmit}>
          <h3>Submit an Enquiry</h3>
          <div className="org-field">
            <label htmlFor="enq-event">Select Event</label>
            <select id="enq-event" name="eventId" defaultValue={events[0]?.id || ""}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div className="org-field">
            <label htmlFor="enq-subject">Subject</label>
            <input
              id="enq-subject"
              name="subject"
              type="text"
              placeholder="e.g. Team size or prerequisites"
              required
            />
          </div>
          <div className="org-field">
            <label htmlFor="enq-message">Message</label>
            <textarea
              id="enq-message"
              name="message"
              rows="4"
              placeholder="Ask the organizer your question..."
              required
            />
          </div>
          <div className="org-form-actions">
            <button type="submit" className="btn">
              Send Enquiry ↗
            </button>
          </div>
        </form>

        <div className="org-panel">
          <div className="org-panel-head">
            <h3>Submitted Enquiries</h3>
            <div className="org-filter-bar">
              {["All", "Pending", "Responded", "Closed"].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`org-filter-btn ${filter === s ? "active" : ""}`}
                  onClick={() => setFilter(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="org-empty">No enquiries found.</p>
          ) : (
            <ul className="org-list">
              {filtered.map((enq) => (
                <li key={enq.id} className="org-list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{enq.subject}</strong>
                    <span className={`org-status-badge ${enq.status === "Pending" ? "upcoming" : "completed"}`}>
                      {enq.status === "Replied" ? "Responded" : enq.status}
                    </span>
                  </div>
                  <span>
                    {enq.event_title} · {formatDate(enq.created_at)}
                  </span>
                  <p style={{ fontSize: "0.88rem", marginTop: "6px" }}>{enq.message}</p>
                  {enq.reply && (
                    <div className="org-enquiry-msg" style={{ marginTop: "8px", marginBottom: 0 }}>
                      <strong>Organizer Reply:</strong> {enq.reply}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
