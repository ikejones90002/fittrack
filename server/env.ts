import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, "..");
const envPath = path.join(projectRoot, ".env");

if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${path.join(projectRoot, "prisma", "dev.db")}`;
}
