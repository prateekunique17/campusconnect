import { useState, useEffect } from "react";
import { Navigate, Routes, Route, useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import StudentSidebar from "./components/StudentSidebar.jsx";
import { ToastProvider } from "./content/ToastContent.jsx";
import { readFromLocalStorage, saveToLocalStorage } from "./content/storage.js";
import { supabase } from "./lib/supabase.js";
import Home from "./pages/Home.jsx";
import Events from "./pages/Events.jsx";
import AddEvent from "./pages/AddEvent.jsx";
import EventDetails from "./pages/EventDetails.jsx";
import Registrations from "./pages/Registrations.jsx";
import Auth from "./pages/Auth.jsx";
import OrganizerDashboard from "./pages/OrganizerDashboard.jsx";
import SavedEvents from "./pages/SavedEvents.jsx";
import StudentEnquiries from "./pages/StudentEnquiries.jsx";
import StudentProfile from "./pages/StudentProfile.jsx";
import StudentAccount from "./pages/StudentAccount.jsx";
import EventCalendar from "./pages/EventCalendar.jsx";
import StudentCertificates from "./pages/StudentCertificates.jsx";

export default function App() {
  const navigate = useNavigate();

  // ----------------------------------------------------
  // 1. useState: Reactive application state for theme & activeUser
  // ----------------------------------------------------
  const [theme, setTheme] = useState(() => readFromLocalStorage("theme", "dark"));
  const [activeUser, setActiveUser] = useState(() => readFromLocalStorage("activeUser", null));

  // ----------------------------------------------------
  // 2. useEffect: Sync theme class on document.body smoothly without page reload
  // ----------------------------------------------------
  useEffect(() => {
    document.body.classList.toggle("light-mode", theme === "light");
  }, [theme]);

  // Toggle theme between dark and light smoothly
  function handleToggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    saveToLocalStorage("theme", nextTheme);
  }

  // Log out user cleanly
  async function handleLogout() {
    await supabase.auth.signOut();
    window.localStorage.removeItem("activeUser");
    setActiveUser(null);
    navigate("/");
  }

  // Route protection helper for students
  function protect(page) {
    if (!activeUser) {
      return <Navigate to="/login" replace />;
    }
    if (activeUser.role === "organizer") {
      return <Navigate to="/organizer" replace />;
    }
    return page;
  }

  // Route protection helper for organizers
  function protectOrganizer(page) {
    if (!activeUser) {
      return <Navigate to="/login" replace />;
    }
    if (activeUser.role !== "organizer") {
      return <Navigate to="/" replace />;
    }
    return page;
  }

  const isOrganizer = activeUser?.role === "organizer";
  const isStudent = Boolean(activeUser && !isOrganizer);

  const routesContent = (
    <Routes>
      <Route
        path="/"
        element={
          isOrganizer ? (
            <Navigate to="/organizer" replace />
          ) : (
            <Home activeUser={activeUser} />
          )
        }
      />
      <Route path="/events" element={protect(<Events />)} />
      <Route
        path="/calendar"
        element={protect(<EventCalendar activeUser={activeUser} />)}
      />
      <Route path="/add-event" element={protect(<AddEvent />)} />
      <Route path="/events/:id" element={protect(<EventDetails />)} />
      <Route path="/registrations" element={protect(<Registrations />)} />
      <Route
        path="/saved"
        element={protect(<SavedEvents activeUser={activeUser} />)}
      />
      <Route
        path="/certificates"
        element={protect(<StudentCertificates activeUser={activeUser} />)}
      />
      <Route
        path="/enquiries"
        element={protect(<StudentEnquiries activeUser={activeUser} />)}
      />
      <Route
        path="/profile"
        element={protect(
          <StudentProfile
            activeUser={activeUser}
            onUserUpdate={(user) => setActiveUser(user)}
          />
        )}
      />
      <Route
        path="/account"
        element={protect(
          <StudentAccount activeUser={activeUser} onLogout={handleLogout} />
        )}
      />
      <Route
        path="/organizer"
        element={protectOrganizer(
          <OrganizerDashboard
            activeUser={activeUser}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onLogout={handleLogout}
            onUserUpdate={(user) => setActiveUser(user)}
          />
        )}
      />
      <Route
        path="/login"
        element={
          activeUser ? (
            <Navigate to={isOrganizer ? "/organizer" : "/"} replace />
          ) : (
            <Auth onLoginSuccess={(user) => setActiveUser(user)} />
          )
        }
      />
    </Routes>
  );

  return (
    <ToastProvider>
      {isStudent ? (
        <StudentSidebar
          activeUser={activeUser}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onLogout={handleLogout}
        >
          {routesContent}
        </StudentSidebar>
      ) : (
        <>
          {!isOrganizer && (
            <Navbar
              theme={theme}
              activeUser={activeUser}
              onToggleTheme={handleToggleTheme}
              onLogout={handleLogout}
            />
          )}
          {routesContent}
          {!isOrganizer && <Footer />}
        </>
      )}
    </ToastProvider>
  );
}
