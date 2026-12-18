import { useState, useEffect } from "react";
import {
  fetchStudentRegistrations,
  fetchStudentFeedback,
  submitEventFeedback,
} from "../content/supabaseApi.js";
import { formatDate } from "../content/storage.js";
import { showToast } from "../content/ToastContent.jsx";

export default function StudentFeedback({ activeUser }) {
  const [completedEvents, setCompletedEvents] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [rating, setRating] = useState(5);

  useEffect(() => {
    const now = new Date();
    fetchStudentRegistrations(activeUser.email)
      .then((regs) => {
        const attended = regs
          .filter((r) => r.events && new Date(r.events.date) < now)
          .map((r) => r.events);
        setCompletedEvents(attended);
      })
      .catch(() => {});

    fetchStudentFeedback(activeUser.email)
      .then(setFeedbackList)
      .catch(() => {});
  }, [activeUser.email]);

  const submittedEventIds = new Set(feedbackList.map((f) => f.event_id));
  const eligibleEvents = completedEvents.filter(
    (ev) => !submittedEventIds.has(ev.id)
  );

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const eventId = Number(form.eventId.value);
    const ev = eligibleEvents.find((item) => item.id === eventId);
    const comment = form.comment.value.trim();

    if (!ev) {
      showToast("Please select an attended event.", true);
      return;
    }
    if (!comment) {
      showToast("Please write your feedback comment.", true);
      return;
    }

    try {
      const created = await submitEventFeedback({
        eventId: ev.id,
        eventTitle: ev.title,
        studentEmail: activeUser.email,
        studentName: activeUser.name,
        rating,
        comment,
      });
      setFeedbackList((prev) => [created, ...prev]);
      form.reset();
      setRating(5);
      showToast("Thank you for your feedback!");
    } catch (err) {
      showToast(err.message || "Could not submit feedback.", true);
    }
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Reviews
          </p>
          <h1>Event Feedback</h1>
        </div>
      </div>

      <div className="org-two-col">
        <form className="org-panel org-form" onSubmit={handleSubmit}>
          <h3>Submit Feedback</h3>
          {eligibleEvents.length === 0 ? (
            <p className="org-empty">
              You have no attended events awaiting feedback. Feedback is enabled
              after an event you registered for is completed.
            </p>
          ) : (
            <>
              <div className="org-field">
                <label htmlFor="fb-event">Attended Event</label>
                <select id="fb-event" name="eventId" defaultValue={eligibleEvents[0]?.id}>
                  {eligibleEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({formatDate(ev.date)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="org-field">
                <label>Rating (1–5 Stars)</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`org-filter-btn ${rating >= star ? "active" : ""}`}
                      onClick={() => setRating(star)}
                    >
                      ★ {star}
                    </button>
                  ))}
                </div>
              </div>

              <div className="org-field">
                <label htmlFor="fb-comment">Comments</label>
                <textarea
                  id="fb-comment"
                  name="comment"
                  rows="4"
                  placeholder="Share your experience with the organizer..."
                  required
                />
              </div>

              <div className="org-form-actions">
                <button type="submit" className="btn">
                  Submit Feedback ↗
                </button>
              </div>
            </>
          )}
        </form>

        <div className="org-panel">
          <h3>My Submitted Feedback</h3>
          {feedbackList.length === 0 ? (
            <p className="org-empty">No feedback submitted yet.</p>
          ) : (
            <ul className="org-list">
              {feedbackList.map((fb) => (
                <li
                  key={fb.id}
                  className="org-list-item"
                  style={{ flexDirection: "column", alignItems: "stretch" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>{fb.event_title}</strong>
                    <span className="org-pill">{"★".repeat(fb.rating)}</span>
                  </div>
                  <span>{formatDate(fb.created_at)}</span>
                  <p style={{ fontSize: "0.88rem", marginTop: "6px" }}>
                    {fb.comment}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
