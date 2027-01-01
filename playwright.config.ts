import { defineConfig, devices } from "@playwright/test";

/**
 * Configurazione Playwright per i test end-to-end di DeepVault.
 * I test girano contro la build di produzione servita da `vite preview`,
 * con le chiamate a Internet Archive intercettate (mock) per risultati deterministici.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
    // I mock usano page.route(); il service worker della PWA intercetterebbe
    // le fetch senza passare dal router di Playwright, quindi va disattivato.
    serviceWorkers: "block",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && npm run preview -- --port 4173",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
