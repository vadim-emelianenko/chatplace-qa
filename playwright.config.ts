import { defineConfig } from "@playwright/test";
import { landing, app } from "./tests/urls";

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
    viewport: { width: 1440, height: 900 }
  },
  projects: [
    {
      name: "smoke", testMatch: "**/public.spec.ts",
      use: {
        baseURL: landing, trace: "retain-on-failure", screenshot: "only-on-failure",
        video: process.env.CI ? "retain-on-failure" : "off"
      }
    },
    { name: "regression", testMatch: "**/funnel.spec.ts" },
    { name: "live", testMatch: "**/cabinet.spec.ts", use: {
      baseURL: app, headless: false, trace: "off", screenshot: "off", video: "off"
    } }
  ]
});
