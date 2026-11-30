import { defineConfig, devices } from '@playwright/test';
const chrome = process.env.CHROME_BIN;
export default defineConfig({
  testDir: './specs',
  testMatch: '**/*.pw.ts',
  workers: 2,
  reporter: 'list',
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: chrome } },
    },
    ...(!process.env.TILO_CHROMIUM_ONLY ? [{ name: 'webkit', use: { ...devices['iPhone 13'] } }] : []),
  ],
  use: { baseURL: 'http://127.0.0.1:4329', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4329 --ignore-lock',
    url: 'http://127.0.0.1:4329',
    reuseExistingServer: false,
  },
});
