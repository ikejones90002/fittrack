import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, type Workout, type WorkoutType } from "../api";

type Props = {
  onSaved?: () => void;
};

const TYPE_LABELS: Record<WorkoutType, string> = {
  STRENGTH: "Strength",
  CARDIO: "Cardio",
  RUNNING: "Running",
};

function localTodayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function WorkoutLog({ onSaved }: Props) {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [type, setType] = useState<WorkoutType>("RUNNING");
  const [date, setDate] = useState(localTodayStr());
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function loadWorkouts(isActive: () => boolean = () => true) {
    try {
      const res = await api.listWorkouts();
      if (isActive()) setWorkouts(res.workouts);
    } catch (err) {
      if (isActive()) setLoadError(err instanceof ApiError ? err.message : "Could not load workouts.");
    } finally {
      if (isActive()) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadWorkouts(() => active);
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    const minutes = duration.trim() === "" ? NaN : Number(duration);
    if (!date) {
      setFeedback({ kind: "error", text: "Pick a date for this workout." });
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setFeedback({ kind: "error", text: "Duration must be a whole number of minutes between 1 and 1440." });
      return;
    }
    setSubmitting(true);
    try {
      const trimmedNotes = notes.trim();
      const res = await api.createWorkout({
        type,
        date,
        durationMinutes: minutes,
        notes: trimmedNotes ? trimmedNotes : undefined,
      });
      setWorkouts((prev) =>
        [res.workout, ...prev].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
      );
      setDuration("");
      setNotes("");
      setFeedback({ kind: "success", text: "Workout logged." });
      onSaved?.();
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof ApiError ? err.message : "Could not save workout." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid">
      <section className="card" aria-labelledby="log-workout-heading">
        <h2 id="log-workout-heading">Log a workout</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="workout-type">Type</label>
            <select id="workout-type" value={type} onChange={(e) => setType(e.target.value as WorkoutType)}>
              <option value="STRENGTH">Strength</option>
              <option value="CARDIO">Cardio</option>
              <option value="RUNNING">Running</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="workout-date">Date</label>
            <input id="workout-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="workout-duration">Duration (minutes)</label>
            <input
              id="workout-duration"
              type="number"
              min={1}
              max={1440}
              step={1}
              inputMode="numeric"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 45"
            />
          </div>
          <div className="field">
            <label htmlFor="workout-notes">Notes (optional)</label>
            <textarea
              id="workout-notes"
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How did it feel?"
            />
          </div>

          {feedback && (
            <p className={feedback.kind === "error" ? "form-error" : "form-success"} role="status">
              {feedback.text}
            </p>
          )}

          <button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Log workout"}
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="history-heading">
        <div className="section-title">
          <h2 id="history-heading">Workout history</h2>
          <span className="muted">Newest first</span>
        </div>

        {loading && <p className="muted">Loading workouts...</p>}

        {!loading && loadError && (
          <p className="form-error" role="alert">
            {loadError}
          </p>
        )}

        {!loading && !loadError && workouts.length === 0 && (
          <div className="empty-state">
            <div className="runner-icon" aria-hidden="true">
              ➜
            </div>
            <p>No workouts yet. Log your first session to start your history.</p>
          </div>
        )}

        {!loading && !loadError && workouts.length > 0 && (
          <ul className="history-list">
            {workouts.map((w) => (
              <li key={w.id} className="history-item">
                <div className="row" style={{ gap: "0.6rem" }}>
                  <span className={`badge ${w.type.toLowerCase()}`}>{TYPE_LABELS[w.type]}</span>
                  <span>{formatDate(w.date)}</span>
                </div>
                <div>
                  <strong>{w.durationMinutes} min</strong>
                </div>
                {w.notes && <p className="history-notes">{w.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
