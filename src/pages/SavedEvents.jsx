import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  getAllEvents,
  readFromLocalStorage,
  saveToLocalStorage,
  formatDate,
  getCategoryTag,
} from "../content/storage.js";
import {
  fetchAllPublishedEvents,
  fetchSavedEventIds,
  unsaveEventForStudent,
} from "../content/supabaseApi.js";
import { showToast } from "../content/ToastContent.jsx";

export default function SavedEvents({ activeUser }) {
  const storageKey = `savedEvents_${activeUser.email}`;
  const [savedIds, setSavedIds] = useState(() =>
    readFromLocalStorage(storageKey, [])
  );
  const [allEvents, setAllEvents] = useState([]);

  useEffect(() => {
    fetchAllPublishedEvents()
      .then((evs) => setAllEvents(evs.length ? evs : getAllEvents()))
      .catch(() => setAllEvents(getAllEvents()));

    fetchSavedEventIds(activeUser.email)
      .then((ids) => {
        setSavedIds(ids);
        saveToLocalStorage(storageKey, ids);
      })
      .catch(() => {});
  }, [activeUser.email]);

  const savedEvents = allEvents.filter((ev) => savedIds.includes(ev.id));

  async function handleRemove(eventId) {
    try {
      await unsaveEventForStudent(eventId, activeUser.email);
      const next = savedIds.filter((id) => id !== eventId);
      setSavedIds(next);
      saveToLocalStorage(storageKey, next);
      showToast("Removed from saved events.");
    } catch (err) {
      showToast(err.message || "Failed to remove saved event.", true);
    }
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Bookmarks
          </p>
          <h1>Saved Events</h1>
        </div>
        <Link to="/events" className="btn">
          Explore Events ↗
        </Link>
      </div>

      {savedEvents.length === 0 ? (
        <div className="org-panel org-empty-box">
          <h3>No saved events yet</h3>
          <p>Bookmark events you are interested in to find them quickly here.</p>
          <Link to="/events" className="btn">
            Browse Campus Events
          </Link>
        </div>
      ) : (
        <div className="org-events-grid">
          {savedEvents.map((ev) => (
            <article key={ev.id} className="org-event-card">
              <div className="org-event-thumb">
                <img src={ev.image} alt={ev.title} />
              </div>
              <div className="org-event-body">
                <span className="tag">{getCategoryTag(ev.category)}</span>
                <h3>{ev.title}</h3>
                <p className="org-event-meta">
                  {formatDate(ev.date)} · {ev.venue}
                </p>
                <div className="org-card-actions">
                  <Link to={`/events/${ev.id}`} className="org-btn-sm">
                    View & Register
                  </Link>
                  <button
                    type="button"
                    className="org-btn-sm danger"
                    onClick={() => handleRemove(ev.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
