import { useEffect, useState } from "react";
import { api, ApiError, type Summary } from "../api";

export default function WeeklySummary() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .summary()
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Could not load your summary.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading your summary...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card">
        <p className="form-error" role="alert">
          {error}
        </p>
      </section>
    );
  }

  if (!summary) return null;

  const { totals, activities, from, to } = summary;
  const hasData =
    totals.steps > 0 || totals.calories > 0 || totals.distance > 0 || totals.workouts > 0 || activities.length > 0;
  const maxSteps = Math.max(1, ...activities.map((a) => a.steps));

  return (
    <section className="card" aria-labelledby="summary-heading">
      <div className="section-title">
        <h2 id="summary-heading">Last 7 days</h2>
        <span className="muted">
          {from} to {to}
        </span>
      </div>

      {!hasData ? (
        <div className="empty-state">
          <div className="runner-icon" aria-hidden="true">
            ➜
          </div>
          <p>No activity or workouts in the last 7 days yet. Save today&apos;s activity to get started.</p>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat">
              <div className="stat-label">Steps</div>
              <div className="stat-value neon">{totals.steps.toLocaleString()}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Calories</div>
              <div className="stat-value accent">{totals.calories.toLocaleString()}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Distance</div>
              <div className="stat-value">{totals.distance.toFixed(1)} km</div>
            </div>
            <div className="stat">
              <div className="stat-label">Workouts</div>
              <div className="stat-value accent">{totals.workouts}</div>
            </div>
          </div>

          <h3 style={{ marginTop: "1.5rem" }}>Daily steps</h3>
          {activities.length === 0 ? (
            <p className="muted">No daily activity records in this period.</p>
          ) : (
            <div className="week-bars" role="img" aria-label="Daily steps for the last 7 days">
              {activities.map((a) => (
                <div className="week-bar" key={a.date}>
                  <span>{a.steps.toLocaleString()}</span>
                  <div className="week-bar-fill" style={{ height: `${Math.max(2, Math.round((a.steps / maxSteps) * 70))}px` }} />
                  <span>{a.date.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
