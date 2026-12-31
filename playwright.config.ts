import { defineConfig, devices } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const port = Number(process.env.E2E_PORT ?? 3477)

// Every worker loads this file, and all of them must use the same database.
process.env.E2E_DATABASE_URL ??= `file:${path.join(mkdtempSync(path.join(tmpdir(), 'multi-locale-e2e-')), 'e2e.db')}`

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  // Next.js compiles pages on the first visit, which is slow.
  expect: { timeout: 15_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  retries: process.env.CI ? 1 : 0,
  testDir: './e2e',
  timeout: 60_000,
  use: { actionTimeout: 15_000, baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: `pnpm exec next dev dev --turbo -p ${port}`,
    env: { DATABASE_URL: process.env.E2E_DATABASE_URL, NEXT_TELEMETRY_DISABLED: '1' },
    timeout: 120_000,
    url: `http://localhost:${port}/admin`,
  },
  workers: 1,
})
