import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const projekt = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.ts",
  outputDir: "../../test-results/e2e",
  // Software-Grafik-Messung: kein paralleler Browser, keine Wiederholung,
  // die eine sporadische Regression verdecken könnte.
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["list"],
    [
      "html",
      {
        outputFolder: fileURLToPath(
          new URL("../../playwright-report", import.meta.url),
        ),
        open: "never",
      },
    ],
  ],
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: "chromium",
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
    headless: true,
    actionTimeout: 20_000,
    launchOptions: {
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--disable-dev-shm-usage",
      ],
      // Normal: das von Playwright mitgelieferte Chromium. Erlaubt einen
      // lokal installierten kompatiblen Browser (z. B. ohne Download-Zugriff).
      ...(process.env.E2E_CHROMIUM_PFAD
        ? { executablePath: process.env.E2E_CHROMIUM_PFAD }
        : {}),
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4174 --strictPort",
    cwd: projekt,
    url: "http://127.0.0.1:4174",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
