import { defineConfig } from '@playwright/test'

const url = 'http://localhost:5199'

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: url },
  webServer: {
    command: 'npm run dev -- --mode test --port 5199 --strictPort',
    url,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'phone-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'phone-320', use: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true } },
  ],
})
