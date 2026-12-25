import { defineConfig, devices } from "@playwright/test";

/** The built site, in a browser. The API is played by `api.ts`, in the page itself. */
export default defineConfig({
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: "http://localhost:5173",
    locale: "en-US",
    timezoneId: "America/Bahia",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "computer", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], locale: "en-US" } },
  ],
});
