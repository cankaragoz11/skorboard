import { defineConfig, devices } from "@playwright/test";

// The app is one static file, so most tests open it straight from disk. The server is for the
// tests that need a real address (offline start, spectator screen).
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  timeout: 20000,
  expect: { timeout: 2500 },
  use: { locale: "tr-TR", timezoneId: "Europe/Istanbul", reducedMotion: "reduce" },
  webServer: { command: "node tests/serve.mjs", url: "http://127.0.0.1:8934/app/", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
