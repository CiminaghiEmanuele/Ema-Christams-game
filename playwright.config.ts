import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  expect: { timeout: 6500 },
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Edge'],
    channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge',
  },
  projects: [
    { name: 'locale', testIgnore: '**/cloud.spec.ts', use: { baseURL: 'http://127.0.0.1:4181' } },
    { name: 'cloud', testMatch: '**/cloud.spec.ts', use: { baseURL: 'http://127.0.0.1:4182' } },
  ],
  webServer: [
    {
      command: 'npm run preview -- --port 4181 --strictPort',
      url: 'http://127.0.0.1:4181',
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
    {
      command: 'npm run dev -- --port 4182 --strictPort',
      url: 'http://127.0.0.1:4182',
      env: { VITE_API_URL: '/api/arcade' },
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
  ],
})
