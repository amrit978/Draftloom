import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const localHeadlessShell = process.env.LOCALAPPDATA
  ? join(
      process.env.LOCALAPPDATA,
      'ms-playwright',
      'chromium_headless_shell-1255',
      'chrome-headless-shell-win64',
      'chrome-headless-shell.exe'
    )
  : '';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    launchOptions:
      !process.env.CI && localHeadlessShell && existsSync(localHeadlessShell)
        ? { executablePath: localHeadlessShell }
        : undefined,
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
