import { defineConfig, devices } from "@playwright/test";
import path from "path";
import { E2E_BASE_URL, e2eDatabaseUrl } from "./e2e/env";

const AUTH_DIR = path.join(__dirname, "e2e/.auth");

export default defineConfig({
  testDir: "e2e",
  // Exclude global-setup.ts from being run as a test file
  testIgnore: "**/global-setup.ts",
  workers: 1,
  globalSetup: "./e2e/global-setup.ts",
  expect: { timeout: 15_000 },
  timeout: 60_000,
  use: {
    baseURL: E2E_BASE_URL,
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /(auth|csp|edit-job|layout|password-reset|saved-jobs|two-factor|weekly-applications)\.spec\.ts/,
    },
    {
      name: "chromium-candidate",
      use: {
        ...devices["Desktop Chrome"],
        storageState: path.join(AUTH_DIR, "candidate.json"),
      },
      testMatch: /candidate\.spec\.ts/,
    },
    {
      name: "chromium-recruiter",
      use: {
        ...devices["Desktop Chrome"],
        storageState: path.join(AUTH_DIR, "recruiter.json"),
      },
      testMatch: /recruiter\.spec\.ts/,
    },
    {
      name: "chromium-notifications",
      use: {
        ...devices["Desktop Chrome"],
        storageState: path.join(AUTH_DIR, "candidate.json"),
      },
      testMatch: /notifications\.spec\.ts/,
    },
  ],
  webServer: {
    // CI serves the production build; locally the dev server is enough.
    command: [
      "npx prisma db push --skip-generate",
      "npm run db:search",
      `npm run ${process.env.CI ? "start" : "dev"} -- -p 3100`,
    ].join(" && "),
    url: E2E_BASE_URL,
    // Never reuse a server: it could be connected to the real database.
    reuseExistingServer: false,
    timeout: 180_000,
    // These win over .env. Empty values switch the external services off.
    env: {
      DATABASE_URL: e2eDatabaseUrl(),
      APP_URL: E2E_BASE_URL,
      AUTH_URL: E2E_BASE_URL,
      AUTH_SECRET: "e2e-only-secret-e2e-only-secret-",
      AUTH_TRUST_HOST: "true",
      GEMINI_API_KEY: "dummy",
      GOOGLE_CLIENT_ID: "dummy",
      GOOGLE_CLIENT_SECRET: "dummy",
      RESEND_API_KEY: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      BLOB_READ_WRITE_TOKEN: "",
      SENTRY_DSN: "",
      NEXT_PUBLIC_SENTRY_DSN: "",
    },
  },
});
