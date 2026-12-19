import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:4175/";

export default defineConfig({
  testDir: "./tests",
  // Two software WebGL contexts competing for the same GPU make timing tests flaky.
  workers: 1,
  timeout: 120_000,
  webServer: process.env.BASE_URL ? undefined : {
    command: "npm run build && node_modules/.bin/vite preview --host 127.0.0.1 --port 4175 --strictPort",
    url: baseURL,
  },
  use: {
    baseURL,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } },
    },
    {
      name: "ipad-landscape",
      use: {
        browserName: "chromium",
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
