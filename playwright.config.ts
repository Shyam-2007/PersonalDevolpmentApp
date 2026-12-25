import { defineConfig } from "@playwright/test";

process.loadEnvFile(".env.local");

const port = process.env.PORT ?? "3000";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: `${baseURL}/login`,
    // Off by default, so a worktree can never test another worktree's site.
    reuseExistingServer: process.env.REUSE_SERVER === "1",
  },
});
