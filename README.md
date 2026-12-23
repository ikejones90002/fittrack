# FitTrack — Move. Track. Achieve.

Full-stack fitness tracker built with React, TypeScript, Vite, Express, and Prisma (SQLite).

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Initialize the local SQLite database** (uses `.env` with `DATABASE_URL="file:./dev.db"`):
   ```bash
   npm run db:generate
   npm run db:push
   ```

3. **Run in development mode** (starts both the Express API on `http://localhost:8787` and Vite on `http://localhost:5173`):
   ```bash
   npm run dev
   ```

## Production Build & Run

```bash
npm run build
npm start
```

`npm start` serves both the API and the built frontend from `http://localhost:8787`.

## Fix & Setup Record

See [FIXLOG.md](./FIXLOG.md) for a full record of the issues diagnosed, logo/asset updates, code and database fixes, and verification steps.

---

<p align="center">
  <img src="https://spark-103-web.vercel.app/assets/brand/spark103-logo.png" alt="SPARK103" width="120" />
</p>

Built with [SPARK103](https://spark-103-web.vercel.app) — Imagination → Spark → Innovation → Creation.
A product of 103 Software Solutions LLC.
