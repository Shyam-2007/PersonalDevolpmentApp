import { defineConfig } from "@playwright/test";

process.loadEnvFile(".env.local");

const port = Number(process.env.PORT ?? 3000);
const feedPort = port + 1000;
const baseURL = `http://127.0.0.1:${port}`;
// Off by default, so a worktree can never test another worktree's site.
const reuseExistingServer = process.env.REUSE_SERVER === "1";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: true,
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : 3,
  expect: { timeout: 10_000 },
  use: { baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  webServer: [
    { command: `node e2e/fake-canvas.mjs ${feedPort}`, url: `http://127.0.0.1:${feedPort}`, reuseExistingServer },
    {
      command: `npm run dev -- --port ${port}`,
      url: `${baseURL}/login`,
      reuseExistingServer,
      env: { CANVAS_FEED_URL: `http://127.0.0.1:${feedPort}/feed.ics` },
    },
  ],
});
