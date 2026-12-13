import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const prismaCli = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url),
);
const nextCli = fileURLToPath(
  new URL("../node_modules/next/dist/bin/next", import.meta.url),
);

const isVercelProduction =
  process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (isVercelProduction) {
  const migrationUrl =
    process.env.STORAGE_DATABASE_URL ?? process.env.DATABASE_URL;

  if (!migrationUrl || /\[SENSITIVE\]|\[PLACEHOLDER\]/i.test(migrationUrl)) {
    throw new Error(
      "Production database URL is missing. Connect Prisma Postgres and expose STORAGE_DATABASE_URL to the Production build.",
    );
  }

  try {
    new URL(migrationUrl);
  } catch {
    throw new Error("Production database URL is not a valid URL.");
  }

  // Prisma migrations require the direct database URL, never the pooled URL.
  process.env.DATABASE_URL = migrationUrl;
  run(process.execPath, [prismaCli, "migrate", "deploy"]);
  run(process.execPath, [prismaCli, "db", "seed"]);
}

run(process.execPath, [prismaCli, "generate"]);
run(process.execPath, [nextCli, "build"]);
