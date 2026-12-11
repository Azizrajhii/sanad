import { defineConfig, devices } from '@playwright/test'

// BASE_URL=http://localhost:10000 npx playwright test  → run against a Docker container or the live Render URL.
const external = process.env.BASE_URL
const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python'

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: 'list',
  use: { baseURL: external ?? 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: external
    ? undefined
    : [
        { command: `${python} -m uvicorn app.main:app --port 8077`, cwd: '../backend', url: 'http://127.0.0.1:8077/api/health', reuseExistingServer: true, timeout: 180_000 },
        { command: 'npx vite --host 127.0.0.1 --port 5173 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
      ],
})
