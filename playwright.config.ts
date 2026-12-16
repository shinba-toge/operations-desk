import { defineConfig, devices } from "@playwright/test";

const port = 3135;
const url = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: `npm run start -- --port ${port}`, url, reuseExistingServer: false, timeout: 60_000 },
});
