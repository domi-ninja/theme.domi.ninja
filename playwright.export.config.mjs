import { defineConfig } from "@playwright/test";

const studioUrl = process.env.THEME_STUDIO_TEST_URL;
const localUrl = "http://127.0.0.1:46217";

export default defineConfig({
  testDir: "./tests",
  testMatch: "demo-export.e2e.mjs",
  outputDir: "test-results/export",
  timeout: 240_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: {
    baseURL: studioUrl || localUrl,
    reducedMotion: "reduce",
  },
  webServer: studioUrl
    ? undefined
    : {
        command:
          "pnpm build && exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 46217",
        url: localUrl + "/api/version",
        timeout: 180_000,
        gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
        env: {
          TURSO_CONNECTION_URL: "http://127.0.0.1:8080",
          TURSO_AUTH_TOKEN: "local",
          NEXT_PUBLIC_LEGAL_COMPANY_NAME: "domi.ninja",
          NEXT_PUBLIC_LEGAL_EMAIL: "hello@domi.ninja",
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
});
