import { useEffect, useState } from "react";
import { api, type UserInfo } from "./api";
import AuthScreen from "./components/AuthScreen";
import Dashboard from "./components/Dashboard";
import WeeklySummary from "./components/WeeklySummary";
import WorkoutLog from "./components/WorkoutLog";

type Tab = "dashboard" | "workouts" | "summary";

const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "workouts", label: "Workouts" },
  { id: "summary", label: "7-day summary" },
];

export default function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<Tab>("dashboard");

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Clear local state even if the request fails.
    }
    setUser(null);
    setTab("dashboard");
  }

  if (checking) {
    return (
      <div className="app-shell">
        <p className="muted">Loading FitTrack...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-shell">
        <AuthScreen
          onAuthed={(u) => {
            setUser(u);
            setTab("dashboard");
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="FitTrack logo" className="brand-logo" />
          <div>
            <h1 className="brand-name">
              Fit<span>Track</span>
            </h1>
            <p className="tagline">Move. Track. Achieve.</p>
          </div>
        </div>
        <div className="header-actions">
          <span className="user-email">{user.email}</span>
          <button type="button" className="secondary small" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab${tab === t.id ? " active" : ""}`}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === "dashboard" && <Dashboard />}
        {tab === "workouts" && <WorkoutLog />}
        {tab === "summary" && <WeeklySummary />}
      </main>

      <footer className="runner-line" aria-hidden="true" style={{ marginTop: "2.5rem" }} />
      <p className="muted" style={{ textAlign: "center", fontSize: "0.85rem" }}>
        FitTrack · Move. Track. Achieve.
      </p>
    </div>
  );
}
