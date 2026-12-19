import { defineConfig, devices } from '@playwright/test';

const live = process.env.BASE_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: 3,
  reporter: 'list',
  use: { baseURL: live ?? 'http://localhost:4173/Collage/', locale: 'de-DE' },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'] }, testMatch: /(devices|screenshots)\.spec\.ts/ },
  ],
  webServer: live ? undefined : { command: 'npm run preview', url: 'http://localhost:4173/Collage/', reuseExistingServer: false },
});
