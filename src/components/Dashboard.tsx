import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";

type Feedback = { kind: "error" | "success"; text: string } | null;

function toNumberOrNaN(value: string): number {
  return value.trim() === "" ? NaN : Number(value);
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [today, setToday] = useState<string>("");

  const [steps, setSteps] = useState("");
  const [calories, setCalories] = useState("");
  const [distance, setDistance] = useState("");
  const [savingActivity, setSavingActivity] = useState(false);
  const [activityFeedback, setActivityFeedback] = useState<Feedback>(null);
  const [savedSteps, setSavedSteps] = useState<number>(0);

  const [goal, setGoal] = useState<number>(10000);
  const [goalInput, setGoalInput] = useState("10000");
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalFeedback, setGoalFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [activityRes, goalRes] = await Promise.all([api.getTodayActivity(), api.getStepGoal()]);
        if (cancelled) return;
        setToday(activityRes.date);
        const a = activityRes.activity;
        setSteps(a ? String(a.steps) : "");
        setCalories(a ? String(a.calories) : "");
        setDistance(a ? String(a.distance) : "");
        setSavedSteps(a ? a.steps : 0);
        setGoal(goalRes.dailySteps);
        setGoalInput(String(goalRes.dailySteps));
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : "Could not load your dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleActivitySubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActivityFeedback(null);
    const stepsN = toNumberOrNaN(steps);
    const caloriesN = toNumberOrNaN(calories);
    const distanceN = toNumberOrNaN(distance);
    if (!Number.isFinite(stepsN) || stepsN < 0 || !Number.isFinite(caloriesN) || caloriesN < 0 || !Number.isFinite(distanceN) || distanceN < 0) {
      setActivityFeedback({ kind: "error", text: "Enter zero or a positive number for steps, calories and distance." });
      return;
    }
    setSavingActivity(true);
    try {
      const res = await api.saveTodayActivity({
        steps: Math.round(stepsN),
        calories: Math.round(caloriesN),
        distance: distanceN,
      });
      setToday(res.date);
      setSteps(String(res.activity.steps));
      setCalories(String(res.activity.calories));
      setDistance(String(res.activity.distance));
      setSavedSteps(res.activity.steps);
      setActivityFeedback({ kind: "success", text: "Today's activity saved." });
    } catch (err) {
      setActivityFeedback({ kind: "error", text: err instanceof ApiError ? err.message : "Could not save activity." });
    } finally {
      setSavingActivity(false);
    }
  }

  async function handleGoalSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGoalFeedback(null);
    const n = toNumberOrNaN(goalInput);
    if (!Number.isInteger(n) || n < 1 || n > 200000) {
      setGoalFeedback({ kind: "error", text: "Daily goal must be a whole number between 1 and 200,000." });
      return;
    }
    setSavingGoal(true);
    try {
      const res = await api.saveStepGoal(n);
      setGoal(res.dailySteps);
      setGoalInput(String(res.dailySteps));
      setGoalFeedback({ kind: "success", text: "Step goal updated." });
    } catch (err) {
      setGoalFeedback({ kind: "error", text: err instanceof ApiError ? err.message : "Could not save goal." });
    } finally {
      setSavingGoal(false);
    }
  }

  const percent = goal > 0 ? Math.round((savedSteps / goal) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, percent));

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading your dashboard...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="card">
        <p className="form-error" role="alert">
          {loadError}
        </p>
      </section>
    );
  }

  return (
    <div className="grid">
      <section className="card" aria-labelledby="today-heading">
        <div className="section-title">
          <h2 id="today-heading">Today&apos;s activity</h2>
          {today && <span className="muted">{today}</span>}
        </div>
        <p className="muted" style={{ marginBottom: "1rem" }}>
          Saving again replaces today&apos;s values.
        </p>

        <form onSubmit={handleActivitySubmit} noValidate>
          <div className="field">
            <label htmlFor="activity-steps">Steps</label>
            <input
              id="activity-steps"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder="e.g. 8500"
            />
          </div>
          <div className="field">
            <label htmlFor="activity-calories">Calories</label>
            <input
              id="activity-calories"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="e.g. 420"
            />
          </div>
          <div className="field">
            <label htmlFor="activity-distance">Distance (km)</label>
            <input
              id="activity-distance"
              type="number"
              min={0}
              step={0.01}
              inputMode="decimal"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              placeholder="e.g. 6.4"
            />
          </div>

          {activityFeedback && (
            <p className={activityFeedback.kind === "error" ? "form-error" : "form-success"} role="status">
              {activityFeedback.text}
            </p>
          )}

          <button type="submit" disabled={savingActivity}>
            {savingActivity ? "Saving..." : "Save today's activity"}
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="goal-heading">
        <div className="section-title">
          <h2 id="goal-heading">Daily step goal</h2>
        </div>

        <div className="progress-meta">
          <span className="muted">
            {savedSteps.toLocaleString()} / {goal.toLocaleString()} steps
          </span>
          <span className="progress-percent">{percent}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Progress toward daily step goal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={barWidth}
        >
          <div className="progress-fill" style={{ width: `${barWidth}%` }} />
        </div>
        {percent >= 100 && <p className="form-success" style={{ marginTop: "0.75rem" }}>Goal reached. Nice work!</p>}

        <form onSubmit={handleGoalSubmit} noValidate style={{ marginTop: "1.25rem" }}>
          <div className="field">
            <label htmlFor="goal-steps">Update your goal (steps per day)</label>
            <input
              id="goal-steps"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
            />
          </div>

          {goalFeedback && (
            <p className={goalFeedback.kind === "error" ? "form-error" : "form-success"} role="status">
              {goalFeedback.text}
            </p>
          )}

          <button type="submit" className="secondary" disabled={savingGoal}>
            {savingGoal ? "Saving..." : "Save goal"}
          </button>
        </form>
      </section>
    </div>
  );
}
