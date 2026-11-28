// Creates or updates the tables. Neon's pooled host ("-pooler") is fine for the app but not for table changes,
// so this runs `prisma db push` against the same database through its direct host.
// Run: npm run db:push
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

let url = process.env.DATABASE_URL;
if (!url && existsSync(".env")) {
  const m = readFileSync(".env", "utf8").match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
  url = m?.[1];
}
if (!url) {
  console.error("DATABASE_URL is not set (add it to .env)");
  process.exit(1);
}
const direct = url.replace("-pooler.", ".");
const r = spawnSync("npx", ["prisma", "db", "push", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: direct },
});
process.exit(r.status ?? 1);
