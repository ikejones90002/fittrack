import { useState, type FormEvent } from "react";
import { api, ApiError, type UserInfo } from "../api";

type Props = {
  onAuthed: (user: UserInfo) => void;
};

export default function AuthScreen({ onAuthed }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = isSignup ? await api.signup(email, password) : await api.login(email, password);
      onAuthed(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div className="brand auth-brand">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="FitTrack logo" className="brand-logo brand-logo-lg" />
          <div>
            <h1 className="brand-name">
              Fit<span>Track</span>
            </h1>
            <p className="tagline">Move. Track. Achieve.</p>
          </div>
        </div>

        <span className="runner-line" aria-hidden="true" />

        <h2>{isSignup ? "Create your account" : "Welcome back"}</h2>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={isSignup ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignup ? "At least 8 characters" : "Your password"}
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="block" disabled={submitting}>
            {submitting ? "Please wait..." : isSignup ? "Sign up" : "Log in"}
          </button>
        </form>

        <div className="row" style={{ justifyContent: "center", marginTop: "1.25rem" }}>
          <p className="muted">{isSignup ? "Already have an account?" : "New to FitTrack?"}</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setError(null);
              setMode(isSignup ? "login" : "signup");
            }}
          >
            {isSignup ? "Log in" : "Create account"}
          </button>
        </div>
      </div>
    </div>
  );
}
