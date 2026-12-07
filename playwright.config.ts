import { defineConfig, devices } from "@playwright/test";

// Les tests tournent sur la version construite du site (npm run build), servie en local.
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: "http://localhost:4321/", trace: "off" },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "telephone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // « astro preview stop » libère un éventuel serveur resté actif lors d'un lancement précédent
    command: "npx astro preview stop >/dev/null 2>&1; npx astro preview --port 4321",
    url: "http://localhost:4321/",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
