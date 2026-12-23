import { defineConfig, devices } from "@playwright/test";

// The app is one static file, so it is opened straight from disk.
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  timeout: 20000,
  expect: { timeout: 2500 },
  use: { locale: "tr-TR", timezoneId: "Europe/Istanbul", reducedMotion: "reduce" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
