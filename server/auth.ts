import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export const SESSION_COOKIE = "fittrack_session";
const MAX_AGE_SECONDS = 604800;

const SECRET: string =
  process.env.SESSION_SECRET ||
  createHash("sha256")
    .update(process.env.DATABASE_URL || "spark103-dev-session")
    .digest("hex");

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  if (expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createSessionToken(uid: string): string {
  const body = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + MAX_AGE_SECONDS * 1000 }),
    "utf8",
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof data.uid !== "string" || typeof data.exp !== "number") return null;
    if (data.exp < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export function isHttps(req: Request): boolean {
  return (
    req.secure === true ||
    String(req.headers["x-forwarded-proto"] || "").includes("https") ||
    String(req.headers.origin || "").startsWith("https://") ||
    String(req.headers.referer || "").startsWith("https://")
  );
}

function cookieAttrs(req: Request): string {
  const https = isHttps(req);
  return https
    ? "Path=/; HttpOnly; SameSite=None; Secure"
    : "Path=/; HttpOnly; SameSite=Lax";
}

export function setSessionCookie(req: Request, res: Response, uid: string): void {
  const token = createSessionToken(uid);
  res.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Max-Age=${MAX_AGE_SECONDS}; ${cookieAttrs(req)}`,
  );
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.append("Set-Cookie", `${SESSION_COOKIE}=; Max-Age=0; ${cookieAttrs(req)}`);
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const uid = readSessionToken(token);
  if (!uid) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  req.userId = uid;
  next();
}
