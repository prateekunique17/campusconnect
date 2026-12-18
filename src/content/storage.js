import { EVENTS } from "../data/events.js";

// Helper function to save any data to the browser's localStorage
export function saveToLocalStorage(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

// Helper function to read data from localStorage (or return fallback if empty)
export function readFromLocalStorage(key, fallback) {
  const raw = window.localStorage.getItem(key);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  return fallback;
}

// Get all events combining the initial seed list with any user-added events
export function getAllEvents() {
  const customEvents = readFromLocalStorage("customEvents", []);
  return [...EVENTS, ...customEvents];
}

// Find a single event by its numeric ID
export function findEventById(id) {
  const numberId = Number(id);
  const events = getAllEvents();
  return events.find((event) => event.id === numberId);
}

// Format a date string into readable text (e.g., "5 Sep 2026")
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Convert category string to uppercase tag
export function getCategoryTag(category) {
  return (category || "").toUpperCase();
}

// ----------------------------------------------------
// Organizer Dashboard Helpers
// ----------------------------------------------------

export function getOrganizerEvents(organizerEmail) {
  if (!organizerEmail) return [];
  const customEvents = readFromLocalStorage("customEvents", []);
  return customEvents.filter((ev) => ev.createdBy === organizerEmail);
}

export function createOrganizerEvent(eventData) {
  const customEvents = readFromLocalStorage("customEvents", []);
  const newEvent = {
    ...eventData,
    id: Date.now(),
    createdAt: new Date().toISOString(),
  };
  customEvents.unshift(newEvent);
  saveToLocalStorage("customEvents", customEvents);
  return newEvent;
}

export function updateOrganizerEvent(eventId, organizerEmail, updates) {
  const customEvents = readFromLocalStorage("customEvents", []);
  const idx = customEvents.findIndex(
    (ev) => ev.id === eventId && ev.createdBy === organizerEmail
  );
  if (idx === -1) return null;
  customEvents[idx] = { ...customEvents[idx], ...updates };
  saveToLocalStorage("customEvents", customEvents);
  return customEvents[idx];
}

export function deleteOrganizerEvent(eventId, organizerEmail) {
  const customEvents = readFromLocalStorage("customEvents", []);
  const filtered = customEvents.filter(
    (ev) => !(ev.id === eventId && ev.createdBy === organizerEmail)
  );
  saveToLocalStorage("customEvents", filtered);
  return filtered;
}

export function getEventRegistrationCount(eventId) {
  const registrations = readFromLocalStorage("registrations", []);
  return registrations.filter((reg) => Number(reg.eventId) === Number(eventId)).length;
}

export function getOrganizerEnquiries(organizerEmail) {
  const myEvents = getOrganizerEvents(organizerEmail);
  const myEventIds = new Set(myEvents.map((ev) => ev.id));
  const stored = readFromLocalStorage("enquiries", null);

  if (!stored) {
    const seed = [
      {
        id: 101,
        eventId: myEvents[0]?.id || 0,
        eventTitle: myEvents[0]?.title || "Campus Hackathon",
        studentName: "Aarav Sharma",
        studentEmail: "aarav.sharma@campus.edu",
        subject: "Team size & prerequisites",
        message: "Hi! Can we participate in a team of 3, and are laptops provided?",
        status: "Pending",
        reply: "",
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 102,
        eventId: myEvents[0]?.id || 0,
        eventTitle: myEvents[0]?.title || "Campus Hackathon",
        studentName: "Priya Nair",
        studentEmail: "priya.nair@campus.edu",
        subject: "Certificate of participation",
        message: "Will all attendees receive a digital certificate after the event?",
        status: "Replied",
        reply: "Yes, all registered participants who check in will receive a verified digital certificate.",
        createdAt: new Date(Date.now() - 172800000).toISOString(),
        repliedAt: new Date(Date.now() - 82800000).toISOString(),
      },
    ];
    saveToLocalStorage("enquiries", seed);
    return myEvents.length > 0 ? seed : [];
  }

  return stored.filter((enq) => myEventIds.has(enq.eventId) || enq.organizerEmail === organizerEmail);
}

export function replyToEnquiry(enquiryId, replyText) {
  const stored = readFromLocalStorage("enquiries", []);
  const updated = stored.map((enq) =>
    enq.id === enquiryId
      ? {
          ...enq,
          status: "Replied",
          reply: replyText,
          repliedAt: new Date().toISOString(),
        }
      : enq
  );
  saveToLocalStorage("enquiries", updated);
  return updated;
}

export function getOrganizerProfile(email, fallbackName = "Organizer") {
  const profiles = readFromLocalStorage("organizerProfiles", {});
  return (
    profiles[email] || {
      name: fallbackName,
      email,
      organization: "Student Activities Council",
      department: "Computer Science & Engineering",
      phone: "+91 98765 43210",
      bio: "Organizing impactful campus workshops, hackathons, and cultural events.",
      avatar: "",
    }
  );
}

export function saveOrganizerProfile(email, profileData) {
  const profiles = readFromLocalStorage("organizerProfiles", {});
  profiles[email] = { ...profileData, email };
  saveToLocalStorage("organizerProfiles", profiles);
  return profiles[email];
}

export function updateUserPassword(email, currentPassword, newPassword) {
  const users = readFromLocalStorage("users", []);
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) return { ok: false, error: "User account not found." };
  if (users[idx].password !== currentPassword) {
    return { ok: false, error: "Current password is incorrect." };
  }
  users[idx].password = newPassword;
  saveToLocalStorage("users", users);
  return { ok: true };
}
