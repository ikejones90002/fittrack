# FitTrack — Fix & Setup Record

This document records the issues found in the initial FitTrack project, the changes made to add the logo and bring the app to working condition, and how everything was verified.

---

## 1. Initial Diagnosis (Why the Project Was Not Working)

1. **Uninstalled dependencies & Prisma client not generated**
   - `node_modules` did not exist and `@prisma/client` had not been generated.
2. **Database configuration incompatible out-of-the-box**
   - `prisma/schema.prisma` required PostgreSQL via `env("DATABASE_URL")`, but no `.env` file existed and no local PostgreSQL instance was installed.
   - `server/index.ts` did not load `.env` on startup.
3. **Dev workflow only started the frontend**
   - `npm run dev` only ran `vite`, while `vite.config.ts` proxied `/api` requests to `http://127.0.0.1:8787` where the Express server was not running.
   - `vite.config.ts` also had `hmr: false`.
   - `server/index.ts` did not serve the built `dist/` frontend for production runs.
4. **Backend reliability & validation bugs**
   - Express 4 does not catch rejected promises from `async` route handlers; most routes in `server/routes.ts` lacked `try/catch` or an async wrapper, risking server crashes on unexpected errors.
   - Authenticated routes did not verify that the user ID in a signed session cookie still existed in the database, which could cause foreign-key errors if the DB was reset.
   - `PUT /api/activity/today` coerced empty strings (`""`) for `distance` to `0` via `Number("")`.
   - `toDateOnly` accepted rolled-over invalid dates such as `2026-02-31`.
   - Timezone mismatch: `WorkoutLog` used the browser's local date, while `/api/activity/today` and `/api/summary` always used server UTC dates.
5. **Logo, favicon & CSS issues**
   - `index.html` still used the SPARK103 purple lightbulb (`public/favicon.svg`) as the favicon instead of the FitTrack logo.
   - The source JPEG logo had black corners outside its rounded icon shape.
   - `src/App.css` was a stale near-duplicate of `src/index.css` imported after `index.css`, overriding responsive and layout rules.
6. **Lint & TypeScript coverage**
   - `npm run lint` failed with 1 error (`server/index.ts`: unused `_next` parameter in Express error middleware) and 1 warning (`src/components/WorkoutLog.tsx`: unused `eslint-disable` directive).
   - `server/` was not included in `tsconfig.node.json`, so `npm run build` did not type-check backend code.

---

## 2. Changes Made

### Logo & Branding
- Replaced `public/logo.jpg` with the uploaded FitTrack logo.
- Generated transparent-corner rounded PNG assets from the uploaded logo:
  - `public/logo.png` (512×512) for in-app branding.
  - `public/favicon.png` (192×192) for the browser tab icon.
- Updated `index.html` to point `<link rel="icon">` to `/favicon.png` and `<link rel="apple-touch-icon">` to `/logo.png`.
- Updated `src/App.tsx` and `src/components/AuthScreen.tsx` to render `/logo.png`, with a larger centered presentation (`.brand-logo-lg` / `.auth-brand`) on the authentication card.

### Database & Environment Setup
- Installed all npm dependencies (`npm install`).
- Updated `prisma/schema.prisma` to use local SQLite (`provider = "sqlite"`, `url = env("DATABASE_URL")`):
  - Replaced PostgreSQL-only `enum WorkoutType` with `String` (still strictly validated in `server/routes.ts`).
  - Removed PostgreSQL-only `@db.Date` annotations (dates are consistently stored at UTC midnight `DateTime`).
- Created `.env` (`DATABASE_URL="file:./dev.db"`) and `.env.example`.
- Added `server/env.ts` (imported first in `server/index.ts`) to load `.env` via `process.loadEnvFile` and fall back to `prisma/dev.db` automatically.
- Ran `npx prisma generate` and `npx prisma db push` to generate the Prisma client and create `prisma/dev.db`.

### Backend Fixes (`server/`)
- **`server/index.ts`**:
  - Imported `./env.js` before routes/Prisma initialization.
  - Added static file serving and SPA fallback for `dist/` when built, so `npm start` serves both the frontend and `/api`.
  - Silenced the ESLint unused-var error on `_next` while keeping the required 4-argument Express error-middleware signature.
- **`server/routes.ts`**:
  - Added an `asyncHandler` wrapper across all async routes so errors cleanly forward to the Express error middleware.
  - Added middleware verifying the authenticated user still exists in SQLite (clearing stale cookies with `401` if not).
  - Hardened `toDateOnly` to reject invalid calendar dates (e.g. `2026-02-31`) and added `toFloat` so empty `distance` values return `400`.
  - Added optional `date` (`YYYY-MM-DD`) support on `/api/activity/today` and `/api/summary` so client local dates stay consistent across all tabs.

### Frontend Fixes (`src/`)
- **`src/api.ts`**: Added `localTodayStr()` and passed the browser's local date to `getTodayActivity`, `saveTodayActivity`, and `summary`.
- **`src/index.css` & `src/App.tsx`**: Removed the duplicate `src/App.css` stylesheet and its import, consolidating all styling (including `.brand-logo-lg` and `.auth-brand`) into `src/index.css`.
- **`src/components/WorkoutLog.tsx`**: Removed the unused `eslint-disable-next-line` directive and applied `.history-notes` for clean wrapping on long notes.

### Dev & Build Tooling
- **`scripts/dev.mjs`**: Added a zero-dependency Node launcher that starts both `tsx watch server/index.ts` and `vite` directly (without `shell: true`) and shuts both down cleanly on exit.
- **`package.json`**: Updated `dev` to run `node scripts/dev.mjs`, and added `dev:client`, `dev:server`, `start`, `db:generate`, and `db:push` scripts.
- **`vite.config.ts`**: Removed `hmr: false` so Vite HMR works during development.
- **`tsconfig.node.json`**: Added `"server"` to `"include"` so `npm run build` (`tsc -b && vite build`) type-checks both backend and frontend code.
- **`README.md`**: Documented setup, development, and production run commands.

---

## 3. Verification Performed

1. **Type-check & production build (`npm run build`)**: Passed with 0 errors across `src/` and `server/`.
2. **Lint (`npm run lint`)**: Passed with 0 errors and 0 warnings.
3. **Full-stack API & asset smoke test**: Verified static frontend, `/logo.png`, `/logo.jpg`, `/favicon.png`, `/api/health`, `/api/auth/signup`, `/api/auth/me`, input validation (`400` on invalid date/empty distance), `PUT`/`GET /api/activity/today`, `PUT`/`GET /api/step-goal`, `POST`/`GET /api/workouts`, `GET /api/summary`, `/api/auth/logout`, and `/api/auth/login` against `prisma/dev.db` (test account cleaned up afterward).
4. **Dev server & proxy test (`npm run dev` / `scripts/dev.mjs`)**: Verified Vite (`http://localhost:5173`) serves the app and logo assets and proxies `/api/health` to Express (`http://localhost:8787`), then exits cleanly.
