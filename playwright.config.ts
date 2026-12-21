import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    testMatch: '**/*.spec.ts',
    use: {
        baseURL: 'http://127.0.0.1:4175',
        channel: process.env.BROWSER_CHANNEL,
        reducedMotion: 'reduce',
    },
    webServer: {
        command: 'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
        url: 'http://127.0.0.1:4175',
    },
});
