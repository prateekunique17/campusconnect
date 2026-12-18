import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  formatDate,
  getCategoryTag,
  readFromLocalStorage,
  saveToLocalStorage,
} from "../content/storage.js";
import {
  saveEventForStudent,
  unsaveEventForStudent,
  fetchRegistrationCounts,
} from "../content/supabaseApi.js";
import { showToast } from "../content/ToastContent.jsx";

// Reusable card component to show summary information for an event
export default function EventCard({ ev, onDelete }) {
  const category = getCategoryTag(ev.category);
  const activeUser = readFromLocalStorage("activeUser", null);
  const storageKey = activeUser?.email ? `savedEvents_${activeUser.email}` : null;
  const [saved, setSaved] = useState(() =>
    storageKey ? readFromLocalStorage(storageKey, []).includes(ev.id) : false
  );
  const [seatsLeft, setSeatsLeft] = useState(ev.seats);

  useEffect(() => {
    setSeatsLeft(ev.seats);
    fetchRegistrationCounts([ev.id])
      .then((counts) => {
        setSeatsLeft(Math.max(0, ev.seats - (counts[ev.id] || 0)));
      })
      .catch(() => {});
  }, [ev.id, ev.seats]);

  async function handleToggleSave() {
    if (!storageKey) return;
    const current = readFromLocalStorage(storageKey, []);
    const willSave = !saved;
    try {
      if (willSave) {
        await saveEventForStudent(ev.id, activeUser.email);
      } else {
        await unsaveEventForStudent(ev.id, activeUser.email);
      }
      const next = willSave
        ? [...new Set([...current, ev.id])]
        : current.filter((id) => id !== ev.id);
      saveToLocalStorage(storageKey, next);
      setSaved(willSave);
      showToast(willSave ? "Event saved!" : "Removed from saved events.");
    } catch (err) {
      showToast(err.message || "Could not update saved event.", true);
    }
  }

  return (
    <div className="card" data-id={ev.id}>
      <div className="card-img">
        {ev.image ? (
          <img src={ev.image} alt={ev.title} />
        ) : (
          <span>{category}</span>
        )}
      </div>
      <div className="card-body">
        <span className="tag">{category}</span>
        <h3>{ev.title}</h3>
        <p className="meta">Date: {formatDate(ev.date)}</p>
        <p className="meta">Venue: {ev.venue}</p>
        <div className="card-foot">
          <span className="seats">{seatsLeft} seats left</span>
          <Link className="link-btn" to={`/events/${ev.id}`}>
            View details
          </Link>
          {storageKey && (
            <button
              type="button"
              className="org-btn-sm"
              onClick={handleToggleSave}
            >
              {saved ? "Saved ★" : "Save"}
            </button>
          )}
          {onDelete && (
            <button className="delete-btn" onClick={() => onDelete(ev.id)}>
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
