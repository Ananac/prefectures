import { expect, test, type Page } from '@playwright/test';

const rtirlUrl = 'https://rtirl.com/twitch:44404558';

async function setup(page: Page) {
    const stream = {
        live: true, channel: 'jeckon', category: 'Travel & Outdoors', title: 'Прогулка по Японии',
        viewers: 421, startedAt: new Date(Date.now() - 3600000).toISOString(),
        rtirl: { available: true, prefecture: null },
    };
    let loads = 0;
    await page.route('https://**/*', route => route.abort());
    await page.route('**/twitch/status', route => route.fulfill({
        json: stream, headers: { 'Access-Control-Allow-Origin': '*' },
    }));
    await page.route(rtirlUrl, route => {
        loads++;
        return route.fulfill({ contentType: 'text/html', body: '<main>Map</main>' });
    });
    await page.goto('/');
    await expect(page.locator('#rtirl-mode')).toBeVisible();
    return { stream, loads: () => loads,
        refresh: () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))) };
}

test('live map loads on demand, updates in place and restores filters and zoom', async ({ page }) => {
    const { stream, loads, refresh } = await setup(page);
    await page.locator('#filters-open').click();
    await page.locator('#regions button').filter({ hasText: 'Хоккайдо' }).click();
    await page.locator('#apply-filters').click();
    await page.locator('.zoom-in').click();
    const layer = page.locator('#japan-map svg > g').first();
    const zoom = await layer.getAttribute('transform');
    expect(loads()).toBe(0);
    await page.locator('#rtirl-mode').click();
    await expect(page.frameLocator('iframe').locator('main')).toHaveText('Map');
    await expect(page.locator('.stats')).toBeHidden();
    await expect(page.locator('#japan-map')).toBeHidden();
    await expect(page.locator('#live-title')).toHaveText(stream.title);
    await expect(page.locator('#live-category')).toHaveText(stream.category);
    await expect(page.locator('#rtirl-link')).toHaveAttribute('href', rtirlUrl);
    const time = page.locator('#live-duration');
    await expect(time).toHaveText(/^01:00:\d\d$/);
    await expect(time).not.toHaveText((await time.textContent())!);
    stream.viewers++;
    await refresh();
    await expect(page.locator('#live-viewers')).toHaveText('422');
    expect(loads()).toBe(1);
    await page.locator('#prefectures-mode').click();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('.prefecture:not(.excluded)')).toHaveCount(1);
    await expect(layer).toHaveAttribute('transform', zoom!);
    await expect(page.locator('#clear-filters')).toBeVisible();
});

test('loss of the fix and stream end unload the frame without automatic reopening', async ({ page }) => {
    const { stream, loads, refresh } = await setup(page);
    await page.locator('#rtirl-mode').click();
    await expect(page.frameLocator('iframe').locator('main')).toBeVisible();
    stream.rtirl.available = false;
    await refresh();
    await expect(page.locator('.map-modes')).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('#japan-map')).toBeVisible();
    stream.rtirl.available = true;
    await refresh();
    await expect(page.locator('#prefectures-mode')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#rtirl-mode')).toBeVisible();
    expect(loads()).toBe(1);
    await page.locator('#rtirl-mode').click();
    stream.live = false;
    await refresh();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('.map-modes')).toBeHidden();
    await expect(page.locator('.stats')).toBeVisible();
});

test('the live panel fits narrow screens and a prefecture link exits the live view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { stream, refresh } = await setup(page);
    await page.locator('#rtirl-mode').click();
    stream.title = 'Очень длинное название '.repeat(12);
    await refresh();
    await expect(page.locator('#live-title')).toHaveText(stream.title);
    for (const [width, height] of [[390, 844], [320, 568], [700, 320]]) {
        await page.setViewportSize({ width, height });
        await expect(page.locator('#rtirl-link')).toBeInViewport({ ratio: 1 });
        await expect(page.locator('iframe')).toBeInViewport({ ratio: .99 });
        expect((await page.locator('iframe').boundingBox())!.width).toBeGreaterThanOrEqual(300);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.evaluate(() => { location.hash = 'kyoto'; });
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('#kyoto')).toHaveClass(/selected/);
});
