import { defineConfig } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// Use an isolated database for every test server so test uploads never enter your workspace.
const temp = mkdtempSync(join(tmpdir(), "nexus-ui-"));
process.on("exit", () => rmSync(temp, { recursive: true, force: true }));
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8876",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command:
      "../.venv/bin/python -m uvicorn backend.main:app --app-dir .. --port 8876",
    url: "http://127.0.0.1:8876/api/imports",
    env: { NEXUS_DB: join(temp, "browser.sqlite") },
  },
});
