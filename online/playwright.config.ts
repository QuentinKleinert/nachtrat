import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome =
  process.env.PLAYWRIGHT_CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: process.env.TEST_BASE_URL ?? "http://127.0.0.1:5174",
    actionTimeout: 20000,
    viewport: { width: 390, height: 844 },
    headless: true,
    launchOptions: { executablePath: existsSync(chrome) ? chrome : undefined },
    screenshot: "only-on-failure",
    trace: "off",
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
