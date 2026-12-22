import { test, expect } from '@playwright/test';
import { statistics } from '../src/catalog';

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
});

test('normal page follows the Worker channel and ignores ambiguous locations', async ({ page }) => {
    await page.route('**/twitch/status', route => route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: { live: true, channel: 'robcdee', title: 'Kyoto to Osaka', category: 'IRL',
            viewers: 120, startedAt: '2026-12-22T01:57:15Z' },
    }));
    await page.goto('/');
    await expect(page.locator('#twitch')).toHaveClass(/on-air/);
    await expect(page.locator('#live-pin')).toBeHidden();
    await page.locator('#twitch').hover();
    await expect(page.locator('#stream-title')).toHaveText('Kyoto to Osaka');
    await expect(page.locator('#stream a')).toHaveAttribute('href', 'https://www.twitch.tv/robcdee');
});

test('stream stamp follows the map and stays out of release history', async ({ page }) => {
    await page.goto('/?twitch=live');
    const pin = page.locator('#live-pin');
    await expect(pin).toHaveText('LIVE');
    await expect(page.locator('#kyoto')).toHaveClass(/on-air/);
    await expect(pin).toBeVisible();
    await page.locator('#twitch').hover();
    await expect(page.locator('#stream-location')).toContainText('Киото');
    await expect(page.locator('#stream a')).toHaveAttribute('href', 'https://www.twitch.tv/robcdee');
    await page.keyboard.press('Escape');
    await page.locator('#history-open').click();
    await expect(pin).toBeHidden();
    await page.locator('#history-close').click();
    await expect(pin).toBeVisible();
    await expect(page.locator('#video-count')).toHaveText(String(statistics.totalVideos));
    const before = await pin.boundingBox();
    await page.locator('.zoom-in').click();
    await expect.poll(async () => (await pin.boundingBox())?.x).not.toEqual(before?.x);
});

test('phone opens the stream sheet and clears stale live state', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    try {
        let live = true;
        await page.route('https://**/*', route => {
            const url = new URL(route.request().url());
            if (url.hostname !== 'decapi.me') return route.abort();
            const data: Record<string, string> = { uptime: '3 hours, 10 minutes', title: 'Cycling in Kyoto', game: 'IRL', viewercount: '3000' };
            return route.fulfill({ body: live ? data[url.pathname.split('/')[2]] : 'Channel is offline', headers: { 'Access-Control-Allow-Origin': '*' } });
        });
        await page.goto('/?twitch=robcdee');
        await page.locator('#live-pin').tap();
        await expect(page.locator('#stream')).toBeVisible();
        await expect(page.locator('#stream-title')).toHaveText('Cycling in Kyoto');
        live = false;
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await expect(page.locator('#stream')).toBeHidden();
        await expect(page.locator('#live-pin')).toBeHidden();
        await expect(page.locator('#twitch')).not.toHaveClass(/on-air/);
    } finally {
        await page.close();
    }
});
