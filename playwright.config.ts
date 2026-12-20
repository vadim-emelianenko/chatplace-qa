import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  forbidOnly: true,
  workers: 1,
  reporter: "list",
  timeout: 45000,
  expect: { timeout: 10000 },
  use: {
    channel: process.env.PW_CHANNEL || "chrome",
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
    trace: "off",
    screenshot: "off",
    video: "off"
  }
});
