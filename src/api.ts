export type UserInfo = { id: string; email: string };

export type ActivityDay = {
  date: string;
  steps: number;
  calories: number;
  distance: number;
};

export type WorkoutType = "STRENGTH" | "CARDIO" | "RUNNING";

export type Workout = {
  id: string;
  type: WorkoutType;
  date: string;
  durationMinutes: number;
  notes: string | null;
};

export type Summary = {
  from: string;
  to: string;
  totals: { steps: number; calories: number; distance: number; workouts: number };
  activities: ActivityDay[];
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init?.method ?? "GET",
    credentials: "include",
    headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export function localTodayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const api = {
  me: () => request<{ user: UserInfo | null }>("/auth/me"),
  signup: (email: string, password: string) =>
    request<{ user: UserInfo }>("/auth/signup", { method: "POST", body: { email, password } }),
  login: (email: string, password: string) =>
    request<{ user: UserInfo }>("/auth/login", { method: "POST", body: { email, password } }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  getTodayActivity: () =>
    request<{ date: string; activity: ActivityDay | null }>(
      `/activity/today?date=${encodeURIComponent(localTodayStr())}`,
    ),
  saveTodayActivity: (values: { steps: number; calories: number; distance: number }) =>
    request<{ date: string; activity: ActivityDay }>("/activity/today", {
      method: "PUT",
      body: { ...values, date: localTodayStr() },
    }),

  getStepGoal: () => request<{ dailySteps: number }>("/step-goal"),
  saveStepGoal: (dailySteps: number) =>
    request<{ dailySteps: number }>("/step-goal", { method: "PUT", body: { dailySteps } }),

  listWorkouts: () => request<{ workouts: Workout[] }>("/workouts"),
  createWorkout: (input: { type: WorkoutType; date: string; durationMinutes: number; notes?: string }) =>
    request<{ workout: Workout }>("/workouts", { method: "POST", body: input }),

  summary: () => request<Summary>(`/summary?date=${encodeURIComponent(localTodayStr())}`),
};
