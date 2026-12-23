import { Router, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { PrismaClient } from "@prisma/client";
import {
  clearSessionCookie,
  hashPassword,
  parseCookies,
  readSessionToken,
  requireAuth,
  setSessionCookie,
  SESSION_COOKIE,
  verifyPassword,
} from "./auth.js";

const prisma = new PrismaClient();
export const api = Router();

export type WorkoutType = "STRENGTH" | "CARDIO" | "RUNNING";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WORKOUT_TYPES: readonly WorkoutType[] = ["STRENGTH", "CARDIO", "RUNNING"];

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void fn(req, res, next).catch(next);
  };
}

function toDateOnly(value: unknown): Date | null {
  if (typeof value !== "string" || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return null;
  return d;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function resolveRequestedDate(raw: unknown): Date | null {
  if (raw === undefined || raw === null || raw === "") {
    return toDateOnly(todayStr());
  }
  return toDateOnly(raw);
}

function toInt(value: unknown, min: number, max: number): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n)) return null;
  const i = Math.round(n);
  if (i < min || i > max) return null;
  return i;
}

function toFloat(value: unknown, min: number, max: number): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 100) / 100;
}

function serializeActivity(a: { date: Date; steps: number; calories: number; distance: number }) {
  return { date: dateStr(a.date), steps: a.steps, calories: a.calories, distance: a.distance };
}

function serializeWorkout(w: {
  id: string;
  type: string;
  date: Date;
  durationMinutes: number;
  notes: string | null;
}) {
  return {
    id: w.id,
    type: w.type as WorkoutType,
    date: dateStr(w.date),
    durationMinutes: w.durationMinutes,
    notes: w.notes,
  };
}

async function userPayload(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
  return user ? { id: user.id, email: user.email } : null;
}

api.post(
  "/auth/signup",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (!email || !email.includes("@")) {
      res.status(400).json({ error: "A valid email is required" });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    const user = await prisma.user.create({
      data: { email, passwordHash: hashPassword(password) },
    });
    setSessionCookie(req, res, user.id);
    res.status(201).json({ user: { id: user.id, email: user.email } });
  }),
);

api.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    setSessionCookie(req, res, user.id);
    res.json({ user: { id: user.id, email: user.email } });
  }),
);

api.post("/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

api.get(
  "/auth/me",
  asyncHandler(async (req, res) => {
    const uid = readSessionToken(parseCookies(req.headers.cookie)[SESSION_COOKIE]);
    if (!uid) {
      res.json({ user: null });
      return;
    }
    const user = await userPayload(uid);
    if (!user) {
      clearSessionCookie(req, res);
    }
    res.json({ user });
  }),
);

api.use(requireAuth);
api.use(
  asyncHandler(async (req, res, next) => {
    const user = await userPayload(req.userId!);
    if (!user) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: "Not signed in" });
      return;
    }
    next();
  }),
);

api.get(
  "/activity/today",
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const date = resolveRequestedDate(req.query.date);
    if (!date) {
      res.status(400).json({ error: "Invalid date format (expected YYYY-MM-DD)" });
      return;
    }
    const record = await prisma.activityRecord.findUnique({
      where: { userId_date: { userId, date } },
    });
    res.json({ date: dateStr(date), activity: record ? serializeActivity(record) : null });
  }),
);

api.put(
  "/activity/today",
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const date = resolveRequestedDate(req.body?.date ?? req.query.date);
    if (!date) {
      res.status(400).json({ error: "Invalid date format (expected YYYY-MM-DD)" });
      return;
    }
    const steps = toInt(req.body?.steps, 0, 200000);
    const calories = toInt(req.body?.calories, 0, 100000);
    const distance = toFloat(req.body?.distance, 0, 1000);
    if (steps === null || calories === null || distance === null) {
      res.status(400).json({ error: "Steps, calories and distance must be valid non-negative numbers" });
      return;
    }
    const record = await prisma.activityRecord.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, steps, calories, distance },
      update: { steps, calories, distance },
    });
    res.json({ date: dateStr(date), activity: serializeActivity(record) });
  }),
);

api.get(
  "/step-goal",
  asyncHandler(async (req, res) => {
    const goal = await prisma.stepGoal.findUnique({ where: { userId: req.userId! } });
    res.json({ dailySteps: goal ? goal.dailySteps : 10000 });
  }),
);

api.put(
  "/step-goal",
  asyncHandler(async (req, res) => {
    const dailySteps = toInt(req.body?.dailySteps, 1, 200000);
    if (dailySteps === null) {
      res.status(400).json({ error: "Daily step goal must be between 1 and 200000" });
      return;
    }
    const userId = req.userId!;
    const goal = await prisma.stepGoal.upsert({
      where: { userId },
      create: { userId, dailySteps },
      update: { dailySteps },
    });
    res.json({ dailySteps: goal.dailySteps });
  }),
);

api.get(
  "/workouts",
  asyncHandler(async (req, res) => {
    const workouts = await prisma.workout.findMany({
      where: { userId: req.userId! },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    res.json({ workouts: workouts.map(serializeWorkout) });
  }),
);

api.post(
  "/workouts",
  asyncHandler(async (req, res) => {
    const type = String(req.body?.type ?? "").toUpperCase() as WorkoutType;
    const date = toDateOnly(req.body?.date);
    const durationMinutes = toInt(req.body?.durationMinutes, 1, 1440);
    const notesRaw = req.body?.notes;
    const notes = typeof notesRaw === "string" && notesRaw.trim() !== "" ? notesRaw.trim().slice(0, 1000) : null;
    if (!WORKOUT_TYPES.includes(type) || !date || durationMinutes === null) {
      res.status(400).json({ error: "Type, date and a duration between 1 and 1440 minutes are required" });
      return;
    }
    const workout = await prisma.workout.create({
      data: { userId: req.userId!, type, date, durationMinutes, notes },
    });
    res.status(201).json({ workout: serializeWorkout(workout) });
  }),
);

api.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const end = resolveRequestedDate(req.query.date);
    if (!end) {
      res.status(400).json({ error: "Invalid date format (expected YYYY-MM-DD)" });
      return;
    }
    const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
    const [activities, workouts] = await Promise.all([
      prisma.activityRecord.findMany({
        where: { userId, date: { gte: start, lte: end } },
        orderBy: { date: "asc" },
      }),
      prisma.workout.findMany({
        where: { userId, date: { gte: start, lte: end } },
      }),
    ]);
    const totals = activities.reduce(
      (acc, a) => {
        acc.steps += a.steps;
        acc.calories += a.calories;
        acc.distance += a.distance;
        return acc;
      },
      { steps: 0, calories: 0, distance: 0 },
    );
    res.json({
      from: dateStr(start),
      to: dateStr(end),
      totals: { ...totals, distance: Math.round(totals.distance * 100) / 100, workouts: workouts.length },
      activities: activities.map(serializeActivity),
    });
  }),
);
