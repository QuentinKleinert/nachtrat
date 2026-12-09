import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    baseURL: "https://nachtrat.vercel.app",
  },
});
