import { useState } from "react";
import {
  readFromLocalStorage,
  saveToLocalStorage,
  updateUserPassword,
} from "../content/storage.js";
import { showToast } from "../content/ToastContent.jsx";

export default function StudentAccount({ activeUser, onLogout }) {
  const [prefs, setPrefs] = useState(() =>
    readFromLocalStorage(`stuPrefs_${activeUser.email}`, {
      eventReminders: true,
      enquiryUpdates: true,
    })
  );

  function togglePref(key) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveToLocalStorage(`stuPrefs_${activeUser.email}`, next);
    showToast("Preferences updated.");
  }

  function handlePasswordChange(e) {
    e.preventDefault();
    const form = e.target;
    const currentPassword = form.currentPassword.value;
    const newPassword = form.newPassword.value;
    const confirmPassword = form.confirmPassword.value;

    if (newPassword.length < 6) {
      showToast("New password must be at least 6 characters.", true);
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Passwords do not match.", true);
      return;
    }

    const res = updateUserPassword(activeUser.email, currentPassword, newPassword);
    if (!res.ok) {
      showToast(res.error, true);
      return;
    }
    form.reset();
    showToast("Password updated!");
  }

  function handleDeleteAccount() {
    if (
      !window.confirm(
        "Are you sure you want to delete your student account? This cannot be undone."
      )
    ) {
      return;
    }
    const users = readFromLocalStorage("users", []);
    const filtered = users.filter((u) => u.email !== activeUser.email);
    saveToLocalStorage("users", filtered);
    showToast("Account deleted.");
    onLogout();
  }

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Security
          </p>
          <h1>Account Settings</h1>
        </div>
      </div>

      <div className="org-two-col">
        <div className="org-panel">
          <h3>Session & Preferences</h3>
          <div className="org-pref-row">
            <div>
              <strong>Event Reminders</strong>
              <p>Get notified before your registered events start.</p>
            </div>
            <button
              type="button"
              className={`org-toggle ${prefs.eventReminders ? "on" : ""}`}
              onClick={() => togglePref("eventReminders")}
            >
              {prefs.eventReminders ? "On" : "Off"}
            </button>
          </div>
          <div className="org-pref-row">
            <div>
              <strong>Enquiry Updates</strong>
              <p>Receive alerts when an organizer replies to your enquiry.</p>
            </div>
            <button
              type="button"
              className={`org-toggle ${prefs.enquiryUpdates ? "on" : ""}`}
              onClick={() => togglePref("enquiryUpdates")}
            >
              {prefs.enquiryUpdates ? "On" : "Off"}
            </button>
          </div>

          <div className="org-danger-zone">
            <h4>Account Actions</h4>
            <p>Signed in as {activeUser.email}</p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button type="button" className="org-btn-sm" onClick={onLogout}>
                Log out
              </button>
              <button
                type="button"
                className="org-btn-sm danger"
                onClick={handleDeleteAccount}
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>

        <form className="org-panel org-form" onSubmit={handlePasswordChange}>
          <h3>Change Password</h3>
          <div className="org-field">
            <label htmlFor="stu-cur-pw">Current Password</label>
            <input id="stu-cur-pw" name="currentPassword" type="password" required />
          </div>
          <div className="org-field">
            <label htmlFor="stu-new-pw">New Password</label>
            <input
              id="stu-new-pw"
              name="newPassword"
              type="password"
              placeholder="At least 6 characters"
              required
            />
          </div>
          <div className="org-field">
            <label htmlFor="stu-conf-pw">Confirm New Password</label>
            <input id="stu-conf-pw" name="confirmPassword" type="password" required />
          </div>
          <div className="org-form-actions">
            <button type="submit" className="btn">
              Update Password
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
