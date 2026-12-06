import { defineConfig } from "vitest/config";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const testEnv = dotenv.config({ path: path.join(rootDir, ".env.test"), override: true });

if (testEnv.error || !process.env.DATABASE_URL) {
  throw new Error("Vitest requires a local .env.test file with DATABASE_URL set to routebook_test.");
}

const testDatabaseName = new URL(process.env.DATABASE_URL).pathname.replace(/^\/+/, "");
if (testDatabaseName !== "routebook_test") {
  throw new Error(`Vitest is restricted to routebook_test; refusing to use ${testDatabaseName}.`);
}

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
      "server-only": path.resolve(rootDir, "tests/server-only.js"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.js"],
  },
});
