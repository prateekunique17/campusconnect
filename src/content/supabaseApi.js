import { supabase } from "../lib/supabase.js";

// ----------------------------------------------------
// Events
// ----------------------------------------------------
export async function fetchOrganizerEvents(organizerEmail) {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("created_by", organizerEmail)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function insertOrganizerEvent(eventData) {
  const { data, error } = await supabase
    .from("events")
    .insert([
      {
        title: eventData.title,
        category: eventData.category,
        description: eventData.description,
        date: eventData.date,
        venue: eventData.venue,
        organizer: eventData.organizer,
        seats: eventData.seats,
        image: eventData.image,
        created_by: eventData.createdBy,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function patchOrganizerEvent(eventId, organizerEmail, updates) {
  const { data, error } = await supabase
    .from("events")
    .update(updates)
    .eq("id", eventId)
    .eq("created_by", organizerEmail)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function removeOrganizerEvent(eventId, organizerEmail) {
  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", eventId)
    .eq("created_by", organizerEmail);

  if (error) throw error;
}

// ----------------------------------------------------
// Registrations
// ----------------------------------------------------
export async function fetchRegistrationCounts(eventIds) {
  if (!eventIds.length) return {};
  const { data, error } = await supabase
    .from("registrations")
    .select("event_id")
    .in("event_id", eventIds);

  if (error) throw error;
  const counts = {};
  (data || []).forEach((row) => {
    counts[row.event_id] = (counts[row.event_id] || 0) + 1;
  });
  return counts;
}

// ----------------------------------------------------
// Enquiries
// ----------------------------------------------------
export async function fetchOrganizerEnquiries(eventIds) {
  if (!eventIds.length) return [];
  const { data, error } = await supabase
    .from("enquiries")
    .select("*")
    .in("event_id", eventIds)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function sendEnquiryReply(enquiryId, replyText) {
  const { data, error } = await supabase
    .from("enquiries")
    .update({
      status: "Replied",
      reply: replyText,
      replied_at: new Date().toISOString(),
    })
    .eq("id", enquiryId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ----------------------------------------------------
// Organizer Profile
// ----------------------------------------------------
export async function fetchOrganizerProfile(email, fallbackName = "Organizer") {
  const { data, error } = await supabase
    .from("organizer_profiles")
    .select("*")
    .eq("email", email)
    .maybeSingle();

  if (error) throw error;
  return (
    data || {
      email,
      name: fallbackName,
      organization: "Student Activities Council",
      department: "Computer Science & Engineering",
      phone: "+91 98765 43210",
      bio: "Organizing impactful campus workshops, hackathons, and cultural events.",
      avatar: "",
    }
  );
}

export async function upsertOrganizerProfile(email, profileData) {
  const { data, error } = await supabase
    .from("organizer_profiles")
    .upsert({ ...profileData, email }, { onConflict: "email" })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ----------------------------------------------------
// Student Dashboard Helpers (Supabase)
// ----------------------------------------------------
export async function fetchAllPublishedEvents() {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("date", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchStudentRegistrations(studentEmail) {
  const { data, error } = await supabase
    .from("registrations")
    .select("*, events(*)")
    .eq("student_email", studentEmail)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function registerStudentForEvent(event, studentProfile) {
  // 1. Check if expired
  if (new Date(event.date) < new Date()) {
    throw new Error("This event has already expired.");
  }

  // 2. Check duplicate registration
  const { data: existing, error: dupErr } = await supabase
    .from("registrations")
    .select("id")
    .eq("event_id", event.id)
    .eq("student_email", studentProfile.email)
    .maybeSingle();

  if (dupErr) throw dupErr;
  if (existing) {
    throw new Error("You are already registered for this event.");
  }

  // 3. Check available seats
  const { count, error: countErr } = await supabase
    .from("registrations")
    .select("*", { count: "exact", head: true })
    .eq("event_id", event.id);

  if (countErr) throw countErr;
  if ((count || 0) >= event.seats) {
    throw new Error("Sorry, this event is already full.");
  }

  // 4. Insert registration with full student details
  const { data, error } = await supabase
    .from("registrations")
    .insert([
      {
        event_id: event.id,
        student_email: studentProfile.email,
        student_name: studentProfile.name,
        student_id: studentProfile.studentId || "",
        department: studentProfile.department || "",
        course: studentProfile.course || "",
        semester: studentProfile.semester || "",
        batch: studentProfile.batch || "",
        phone: studentProfile.phone || "",
      },
    ])
    .select("*, events(*)")
    .single();

  if (error) throw error;
  return data;
}

export async function fetchEventRegistrations(eventId) {
  const { data, error } = await supabase
    .from("registrations")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function cancelStudentRegistration(registrationId, studentEmail) {
  const { error } = await supabase
    .from("registrations")
    .delete()
    .eq("id", registrationId)
    .eq("student_email", studentEmail);

  if (error) throw error;
}

export async function fetchStudentEnquiries(studentEmail) {
  const { data, error } = await supabase
    .from("enquiries")
    .select("*")
    .eq("student_email", studentEmail)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function submitStudentEnquiry(enquiry) {
  const { data, error } = await supabase
    .from("enquiries")
    .insert([
      {
        event_id: enquiry.eventId || null,
        event_title: enquiry.eventTitle,
        student_name: enquiry.studentName,
        student_email: enquiry.studentEmail,
        student_phone: enquiry.studentPhone || "",
        subject: enquiry.subject,
        message: enquiry.message,
        status: "Pending",
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ----------------------------------------------------
// Saved Events (Supabase)
// ----------------------------------------------------
export async function fetchSavedEventIds(studentEmail) {
  const { data, error } = await supabase
    .from("saved_events")
    .select("event_id")
    .eq("student_email", studentEmail);

  if (error) throw error;
  return (data || []).map((row) => row.event_id);
}

export async function saveEventForStudent(eventId, studentEmail) {
  const { error } = await supabase
    .from("saved_events")
    .insert([{ event_id: eventId, student_email: studentEmail }]);

  if (error) throw error;
}

export async function unsaveEventForStudent(eventId, studentEmail) {
  const { error } = await supabase
    .from("saved_events")
    .delete()
    .eq("event_id", eventId)
    .eq("student_email", studentEmail);

  if (error) throw error;
}

// ----------------------------------------------------
// Feedback Management (Supabase)
// ----------------------------------------------------
export async function fetchEventFeedback(eventIds) {
  if (!eventIds.length) return [];
  const { data, error } = await supabase
    .from("feedback")
    .select("*")
    .in("event_id", eventIds)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function fetchStudentFeedback(studentEmail) {
  const { data, error } = await supabase
    .from("feedback")
    .select("*")
    .eq("student_email", studentEmail)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function submitEventFeedback(feedbackData) {
  const { data: existing, error: dupErr } = await supabase
    .from("feedback")
    .select("id")
    .eq("event_id", feedbackData.eventId)
    .eq("student_email", feedbackData.studentEmail)
    .maybeSingle();

  if (dupErr) throw dupErr;
  if (existing) {
    throw new Error("You have already submitted feedback for this event.");
  }

  const { data, error } = await supabase
    .from("feedback")
    .insert([
      {
        event_id: feedbackData.eventId,
        event_title: feedbackData.eventTitle,
        student_email: feedbackData.studentEmail,
        student_name: feedbackData.studentName,
        rating: feedbackData.rating,
        comment: feedbackData.comment,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ----------------------------------------------------
// Certificate Management (Supabase)
// ----------------------------------------------------
export async function fetchEventCertificates(eventIds) {
  if (!eventIds.length) return [];
  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .in("event_id", eventIds)
    .order("issued_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function fetchStudentCertificates(studentEmail) {
  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .eq("student_email", studentEmail)
    .order("issued_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function upsertCertificate(certData) {
  const { data: existing } = await supabase
    .from("certificates")
    .select("id")
    .eq("event_id", certData.eventId)
    .eq("student_email", certData.studentEmail)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from("certificates")
      .update({
        file_url: certData.fileUrl,
        file_name: certData.fileName,
        issued_at: new Date().toISOString(),
        status: "Issued",
      })
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("certificates")
    .insert([
      {
        event_id: certData.eventId,
        event_title: certData.eventTitle,
        student_email: certData.studentEmail,
        student_name: certData.studentName,
        file_url: certData.fileUrl,
        file_name: certData.fileName,
        status: "Issued",
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}
