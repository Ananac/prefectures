import { test, expect } from '@playwright/test';
import { statistics } from '../src/catalog';

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
});

for (const width of [1280, 390]) {
    test(`LIVE follows RTIRL updates and identifies title fallback at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        const data = { live: true, channel: 'jeckon', title: 'Киото', category: 'IRL', viewers: 42,
            startedAt: '2026-12-22T01:57:15Z', rtirl: { available: true, prefecture: 'tokyo' as string | null } };
        await page.route('**/twitch/status', route => route.fulfill({
            headers: { 'Access-Control-Allow-Origin': '*' }, json: data,
        }));
        await page.goto('/');
        const pin = page.locator('#live-pin');
        const label = page.locator('#stream-location');
        const refresh = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await expect(page.locator('#tokyo')).toHaveClass(/on-air/);
        await expect(pin).toHaveAccessibleName(/RTIRL.*Токио/);
        await pin.click();
        await expect(label).toHaveText('По данным RTIRL · Токио');
        const start = await pin.boundingBox();
        data.rtirl.prefecture = 'osaka';
        await refresh();
        await expect(page.locator('#osaka')).toHaveClass(/on-air/);
        await expect(page.locator('#tokyo')).not.toHaveClass(/on-air/);
        await expect(label).toHaveText('По данным RTIRL · Осака');
        expect((await pin.boundingBox())!.x).not.toEqual(start!.x);
        expect(await pin.evaluate(el => el.getAnimations().length)).toEqual(0);
        data.rtirl.prefecture = null;
        await refresh();
        await expect(pin).toBeHidden();
        await expect(label).toBeEmpty();
        await expect(page.locator('#stream')).toBeVisible();
        data.rtirl.available = false;
        await refresh();
        await expect(page.locator('#kyoto')).toHaveClass(/on-air/);
        await expect(label).toHaveText('По названию эфира · Киото');
        data.rtirl = { available: true, prefecture: 'kyoto' };
        await refresh();
        await expect(label).toHaveText('По данным RTIRL · Киото');
        data.rtirl.prefecture = 'unknown';
        await refresh();
        await expect(pin).toBeHidden();
        await expect(page.locator('#twitch')).toHaveClass(/on-air/);
        data.live = false;
        await refresh();
        await expect(page.locator('#stream')).toBeHidden();
        await expect(page.locator('.prefecture.on-air')).toHaveCount(0);
    });
}

test('normal page follows the Worker channel and ignores ambiguous locations', async ({ page }) => {
    await page.route('**/twitch/status', route => route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: { live: true, channel: 'robcdee', title: 'Kyoto to Osaka', category: 'IRL',
            viewers: 120, startedAt: '2026-12-22T01:57:15Z' },
    }));
    await page.goto('/');
    await expect(page.locator('#twitch')).toHaveClass(/on-air/);
    await expect(page.locator('#live-pin')).toBeHidden();
    await expect(page.locator('.live-waves')).toBeHidden();
    await expect(page.locator('.title-stamp')).toHaveCSS('animation-name', 'none');
    await page.locator('#twitch').hover();
    await expect(page.locator('#stream-title')).toHaveText('Kyoto to Osaka');
    await expect(page.locator('#stream a')).toHaveAttribute('href', 'https://www.twitch.tv/robcdee');
});

test('live effects follow status, zoom, history and motion settings without a notification', async ({ page }) => {
    let online = false;
    let prefecture = 'kyoto';
    await page.route('**/twitch/status', route => route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: online ? { live: true, channel: 'jeckon', title: 'Киото', category: 'IRL',
            viewers: 42, startedAt: '2026-12-22T01:57:15Z', rtirl: { available: true, prefecture } } : { live: false },
    }));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto('/');
    const stamp = page.locator('.title-stamp');
    const waves = page.locator('.live-waves');
    await expect(stamp).toHaveCSS('animation-name', 'none');
    await expect(page.locator('canvas.season')).toHaveCount(1);
    const refresh = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    online = true;
    await refresh();
    await expect(stamp).toHaveCSS('animation-name', 'live-flip');
    await expect(page.locator('#stream')).toBeHidden();
    await expect(waves).toBeVisible();
    const pin = page.locator('#live-pin');
    const from = (await pin.boundingBox())!.x;
    prefecture = 'tokyo';
    await refresh();
    await expect(page.locator('#tokyo')).toHaveClass(/on-air/);
    await pin.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    expect((await pin.boundingBox())!.x).toBeGreaterThan(from);
    const start = (await waves.boundingBox())!.width;
    await page.locator('.zoom-in').click();
    await expect.poll(async () => (await waves.boundingBox())?.width ?? 0).toBeGreaterThan(start);
    await page.locator('#history-open').click();
    await expect(waves).toBeHidden();
    await page.locator('#history-close').click();
    await expect(waves).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(waves).toBeHidden();
    await expect(page.locator('#live-pin')).toBeVisible();
    await expect(stamp).toHaveCSS('animation-name', 'none');
    await expect(page.locator('canvas.season')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('canvas.season')).toHaveCount(1);
    online = false;
    await refresh();
    await expect(stamp).toHaveCSS('animation-name', 'none');
    await expect(waves).toBeHidden();
    await expect(page.locator('#live-pin')).toBeHidden();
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
