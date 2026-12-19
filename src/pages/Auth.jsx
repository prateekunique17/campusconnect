import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { saveToLocalStorage } from "../content/storage.js";
import { supabase } from "../lib/supabase.js";
import { showToast } from "../content/ToastContent.jsx";

export default function Auth({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAdminMode = searchParams.get("role") === "organizer";

  const [tab, setTab] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const emailInputRef = useRef(null);

  useEffect(() => {
    if (isAdminMode) setTab("login");
  }, [isAdminMode]);

  useEffect(() => {
    if (tab === "login" && emailInputRef.current) {
      emailInputRef.current.focus();
    }
  }, [tab]);

  const isLogin = useMemo(() => tab === "login", [tab]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    const email = e.target.email.value.trim().toLowerCase();
    const password = e.target.password.value;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error || !data?.user) {
      showToast(error?.message || "Email or password is not correct.", true);
      return;
    }

    const userRole = data.user.user_metadata?.role || "student";
    const userName = data.user.user_metadata?.name || email.split("@")[0];
    const userOrg = data.user.user_metadata?.organization || "";

    if (!isAdminMode && userRole === "organizer") {
      await supabase.auth.signOut();
      showToast("Organizer accounts must use Organizer Login.", true);
      return;
    }

    if (isAdminMode && userRole !== "organizer") {
      await supabase.auth.signOut();
      showToast("Student accounts cannot sign in via Organizer Login.", true);
      return;
    }

    const userData = {
      id: data.user.id,
      name: userName,
      email: data.user.email,
      role: userRole,
      organization: userOrg,
    };
    saveToLocalStorage("activeUser", userData);
    showToast("Welcome back!");

    if (onLoginSuccess) {
      onLoginSuccess(userData);
    }
    navigate(userData.role === "organizer" ? "/organizer" : "/");
  }

  async function handleSignup(e) {
    e.preventDefault();
    setLoading(true);
    const form = e.target;
    const name = form.name.value.trim();
    const email = form.email.value.trim().toLowerCase();
    const password = form.password.value;
    const role = isAdminMode ? "organizer" : "student";
    const organization = isAdminMode
      ? form.organization?.value.trim() || ""
      : "";

    const studentDetails = !isAdminMode
      ? {
          studentId: form.studentId?.value.trim() || "",
          department: form.department?.value.trim() || "",
          course: form.course?.value.trim() || "",
          semester: form.semester?.value.trim() || "",
          batch: form.batch?.value.trim() || "",
          phone: form.phone?.value.trim() || "",
        }
      : {};

    if (!name || !email || password.length < 6) {
      setLoading(false);
      showToast("Please complete all fields and use 6+ password characters.", true);
      return;
    }

    if (isAdminMode && !organization) {
      setLoading(false);
      showToast("Please enter your Organization Name.", true);
      return;
    }

    if (
      !isAdminMode &&
      (!studentDetails.studentId ||
        !studentDetails.department ||
        !studentDetails.course ||
        !studentDetails.semester ||
        !studentDetails.batch ||
        !studentDetails.phone)
    ) {
      setLoading(false);
      showToast("Please complete all student information fields.", true);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          role,
          ...(isAdminMode ? { organization } : studentDetails),
        },
      },
    });

    setLoading(false);

    if (error) {
      showToast(error.message || "Could not create account.", true);
      return;
    }

    if (isAdminMode) {
      await supabase
        .from("organizer_profiles")
        .upsert({ email, name, organization }, { onConflict: "email" });
    } else {
      saveToLocalStorage(`studentProfile_${email}`, {
        name,
        email,
        avatar: "",
        ...studentDetails,
      });
    }

    const userData = {
      id: data.user?.id,
      name,
      email,
      role,
      organization,
    };
    saveToLocalStorage("activeUser", userData);
    showToast("Account created!");

    if (onLoginSuccess) {
      onLoginSuccess(userData);
    }
    navigate(isAdminMode ? "/organizer" : "/");
  }

  async function handleForgotPassword() {
    const email = emailInputRef.current?.value.trim().toLowerCase();
    if (!email) {
      showToast("Enter your email address first to reset your password.", true);
      emailInputRef.current?.focus();
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      showToast(error.message || "Could not send reset email.", true);
      return;
    }
    showToast("Password reset link sent to your email!");
  }

  return (
    <main className="swiss-auth-page">
      <section className="swiss-auth-grid">
        <div className="swiss-auth-intro">
          <Link
            to="/"
            className="swiss-btn-ghost"
            style={{ display: "inline-block", marginBottom: "18px" }}
          >
            ← Back to Home
          </Link>
          <span className="swiss-eyebrow" style={{ display: "block" }}>
            {isAdminMode ? "CampusConnect · Organizer Portal" : "CampusConnect · Student Portal"}
          </span>
          <h1>
            {isAdminMode ? (
              <>
                Manage the <span>campus.</span>
              </>
            ) : (
              <>
                Your campus <span>journey</span> starts here.
              </>
            )}
          </h1>
          <p>
            {isAdminMode
              ? "Sign in with your authorized organizer credentials to publish events, manage registrations, and respond to student enquiries."
              : "Discover workshops, hackathons, cultural nights, and campus moments—all in one place."}
          </p>
          {!isAdminMode && (
            <img
              src="https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80"
              alt="CampusConnect student community"
              className="swiss-auth-photo"
            />
          )}
        </div>

        <div className="swiss-auth-card">
          {!isAdminMode && (
            <div className="swiss-auth-tabs">
              <button
                className={`swiss-auth-tab ${isLogin ? "active" : ""}`}
                type="button"
                onClick={() => setTab("login")}
              >
                Sign In
              </button>
              <button
                className={`swiss-auth-tab ${!isLogin ? "active" : ""}`}
                type="button"
                onClick={() => setTab("signup")}
              >
                Create Account
              </button>
            </div>
          )}

          <div style={{ marginBottom: "20px" }}>
            <span className="swiss-eyebrow" style={{ marginBottom: "6px" }}>
              {isAdminMode
                ? "Administrator Access"
                : isLogin
                ? "Welcome Back"
                : "New Student Account"}
            </span>
            <h2 style={{ fontSize: "1.6rem" }}>
              {isAdminMode
                ? "Organizer Login"
                : isLogin
                ? "Sign in to CampusConnect"
                : "Join CampusConnect"}
            </h2>
          </div>

          {isLogin ? (
            <form className="swiss-auth-form" onSubmit={handleLogin}>
              <label htmlFor="login-email">
                {isAdminMode ? "Organizer Email" : "Campus Email"}
              </label>
              <input
                ref={emailInputRef}
                id="login-email"
                name="email"
                type="email"
                placeholder={isAdminMode ? "admin@campus.edu" : "you@campus.edu"}
                required
              />

              <label htmlFor="login-password">Password</label>
              <div className="swiss-pw-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Your password"
                  required
                />
                <button
                  type="button"
                  className="swiss-pw-toggle"
                  onClick={() => setShowPassword((p) => !p)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div className="swiss-auth-row">
                {!isAdminMode ? (
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      style={{ width: "auto" }}
                    />
                    Remember me
                  </label>
                ) : (
                  <span>Authorized personnel only</span>
                )}
                <button
                  type="button"
                  className="swiss-link-btn"
                  onClick={handleForgotPassword}
                >
                  Forgot password?
                </button>
              </div>

              <button
                className="swiss-btn-primary"
                style={{ width: "100%", justifyContent: "center", padding: "12px" }}
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Signing in..."
                  : isAdminMode
                  ? "Organizer Login ↗"
                  : "Sign In ↗"}
              </button>
            </form>
          ) : (
            <form className="swiss-auth-form" onSubmit={handleSignup}>
              <label htmlFor="signup-name">Full Name</label>
              <input id="signup-name" name="name" type="text" placeholder="Your name" required />

              <label htmlFor="signup-email">Campus Email</label>
              <input id="signup-email" name="email" type="email" placeholder="you@campus.edu" required />

              <label htmlFor="signup-password">Password</label>
              <div className="swiss-pw-wrap">
                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 6 characters"
                  required
                />
                <button
                  type="button"
                  className="swiss-pw-toggle"
                  onClick={() => setShowPassword((p) => !p)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {isAdminMode ? (
                <>
                  <label htmlFor="signup-org">Organization Name</label>
                  <input
                    id="signup-org"
                    name="organization"
                    type="text"
                    placeholder="e.g. Evolve AI Society"
                    required
                  />
                </>
              ) : (
                <>
                  <label htmlFor="signup-studentId">Student ID</label>
                  <input id="signup-studentId" name="studentId" type="text" placeholder="e.g. CC-2026-0142" required />

                  <label htmlFor="signup-department">Department</label>
                  <input id="signup-department" name="department" type="text" placeholder="e.g. Computer Science" required />

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label htmlFor="signup-course">Course</label>
                      <input id="signup-course" name="course" type="text" placeholder="e.g. B.Tech" required />
                    </div>
                    <div>
                      <label htmlFor="signup-semester">Semester</label>
                      <input id="signup-semester" name="semester" type="text" placeholder="e.g. 6th Sem" required />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label htmlFor="signup-batch">Batch</label>
                      <input id="signup-batch" name="batch" type="text" placeholder="e.g. 2024-2028" required />
                    </div>
                    <div>
                      <label htmlFor="signup-phone">Phone Number</label>
                      <input id="signup-phone" name="phone" type="tel" placeholder="+91 98765 43210" required />
                    </div>
                  </div>
                </>
              )}

              <button
                className="swiss-btn-primary"
                style={{ width: "100%", justifyContent: "center", padding: "12px", marginTop: "6px" }}
                type="submit"
                disabled={loading}
              >
                {loading ? "Creating account..." : "Create Account ↗"}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
