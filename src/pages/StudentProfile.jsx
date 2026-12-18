import { useState } from "react";
import { readFromLocalStorage, saveToLocalStorage } from "../content/storage.js";
import { showToast } from "../content/ToastContent.jsx";

export default function StudentProfile({ activeUser, onUserUpdate }) {
  const storageKey = `studentProfile_${activeUser.email}`;
  const [profile, setProfile] = useState(() =>
    readFromLocalStorage(storageKey, {
      name: activeUser.name,
      studentId: "CC-2026-0142",
      email: activeUser.email,
      department: "Computer Science & Engineering",
      course: "B.Tech",
      semester: "6th Semester",
      batch: "2024 - 2028",
      phone: "",
      interests: [],
      avatar: "",
    })
  );

  function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProfile((prev) => ({ ...prev, avatar: reader.result }));
    };
    reader.readAsDataURL(file);
  }

  function handleSave(e) {
    e.preventDefault();
    if (!profile.name.trim()) {
      showToast("Name is required.", true);
      return;
    }
    saveToLocalStorage(storageKey, profile);
    if (onUserUpdate && profile.name !== activeUser.name) {
      const nextUser = { ...activeUser, name: profile.name };
      saveToLocalStorage("activeUser", nextUser);
      onUserUpdate(nextUser);
    }
    showToast("Student profile updated!");
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Profile
          </p>
          <h1>Student Information</h1>
        </div>
      </div>

      <form className="org-panel org-form" onSubmit={handleSave}>
        <div className="org-profile-header">
          <div className="org-profile-avatar-lg">
            {profile.avatar ? (
              <img src={profile.avatar} alt={profile.name} />
            ) : (
              (profile.name || "S").charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <h3>{profile.name}</h3>
            <p>
              {profile.studentId} · {profile.department}
            </p>
            <label className="org-upload-label">
              Change Profile Picture
              <input type="file" accept="image/*" onChange={handleAvatarUpload} hidden />
            </label>
          </div>
        </div>

        <div className="org-form-grid">
          <div className="org-field">
            <label htmlFor="stu-name">Full Name</label>
            <input
              id="stu-name"
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              required
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-id">Student ID</label>
            <input id="stu-id" type="text" value={profile.studentId} disabled />
          </div>
          <div className="org-field">
            <label htmlFor="stu-email">Email</label>
            <input id="stu-email" type="email" value={profile.email} disabled />
          </div>
          <div className="org-field">
            <label htmlFor="stu-dept">Department</label>
            <input
              id="stu-dept"
              type="text"
              value={profile.department}
              onChange={(e) => setProfile({ ...profile, department: e.target.value })}
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-course">Course</label>
            <input
              id="stu-course"
              type="text"
              value={profile.course}
              onChange={(e) => setProfile({ ...profile, course: e.target.value })}
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-sem">Semester</label>
            <input
              id="stu-sem"
              type="text"
              value={profile.semester}
              onChange={(e) => setProfile({ ...profile, semester: e.target.value })}
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-batch">Batch</label>
            <input
              id="stu-batch"
              type="text"
              value={profile.batch}
              onChange={(e) => setProfile({ ...profile, batch: e.target.value })}
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-phone">Phone Number</label>
            <input
              id="stu-phone"
              type="tel"
              placeholder="e.g. +91 98765 43210"
              value={profile.phone || ""}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </div>
          <div className="org-field org-field-full">
            <label>Preferred Event Categories (for Recommendations)</label>
            <div className="org-filter-bar" style={{ flexWrap: "wrap", marginTop: "4px" }}>
              {["Hackathon", "Workshop", "Seminar", "Cultural", "Sports", "Technical"].map(
                (cat) => {
                  const selected = (profile.interests || []).includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`org-filter-btn ${selected ? "active" : ""}`}
                      onClick={() => {
                        const current = profile.interests || [];
                        const next = selected
                          ? current.filter((c) => c !== cat)
                          : [...current, cat];
                        setProfile({ ...profile, interests: next });
                      }}
                    >
                      {cat}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>

        <div className="org-form-actions">
          <button type="submit" className="btn">
            Save Information
          </button>
        </div>
      </form>
    </main>
  );
}
