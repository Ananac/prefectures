import { test, expect } from '@playwright/test';
import { statistics, catalog } from '../src/catalog';

test.use({ reducedMotion: 'no-preference' });

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
});

test('the greeting leaves the face and counters in view', async ({ page }) => {
    await page.goto('/');
    for (const width of [1280, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        await page.locator('.stamp-wrap').click();
        const greeting = page.locator('.stamp-label');
        await expect(greeting).toHaveAttribute('data-side', width === 1280 ? 'right' : 'left');
        await expect(greeting).toBeVisible();
        const bubble = (await greeting.boundingBox())!;
        const face = (await page.locator('.title-icon').boundingBox())!;
        expect(bubble.x).toBeGreaterThanOrEqual(0);
        expect(bubble.x + bubble.width).toBeLessThanOrEqual(width);
        expect(bubble.x > face.x + face.width || bubble.x + bubble.width < face.x).toBe(true);
        expect(bubble.y + bubble.height).toBeLessThan((await page.locator('.info-panel').boundingBox())!.y);
    }
    await expect(page.locator('.stamp-label')).toBeHidden();
    await expect(page.locator('.project-title')).toHaveCSS('opacity', '1');
});

test('Strong Zero stays clickable across the header on a 4K screen', async ({ page }) => {
    await page.setViewportSize({ width: 3840, height: 2160 });
    await page.goto('/?zero=1');
    const can = page.locator('.zero-can');
    const header = (await page.locator('header').boundingBox())!;
    await can.evaluate(element => {
        const [flight] = element.getAnimations();
        flight.pause();
        flight.currentTime = Number(flight.effect!.getComputedTiming().endTime) * .94;
    });
    const box = (await can.boundingBox())!;
    expect(box.y).toBeGreaterThan(header.y);
    expect(box.y + box.height).toBeLessThan(header.y + header.height);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('.zero-burst')).toBeVisible();
    await page.locator('.stamp-wrap').click();
    await expect(page.locator('.stamp-label')).toBeVisible();
});

for (const width of [1280, 390]) {
    test(`catching Strong Zero at ${width}px launches a temporary burst`, async ({ browser, baseURL }) => {
        const touch = width === 390;
        const page = await browser.newPage({ baseURL, viewport: { width, height: 800 }, hasTouch: touch });
        await page.route('https://**/*', route => route.abort());
        await page.goto('/?zero=1');
        const can = page.locator('.zero-can');
        await expect(can).toBeInViewport({ ratio: 1 });
        const box = (await can.boundingBox())!;
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await expect(page.locator('.zero-burst i:not(.spark)')).toHaveCount(20);
        await expect(page.locator('.zero-burst')).toHaveCount(0);
        await expect(can).toBeVisible();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(can).toHaveCount(0);
        await page.close();
    });
}

test('all five scenes draw pixels and the intro reaches the catalog totals', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const season of ['spring', 'summer', 'autumn', 'winter', 'fireworks']) {
        await page.goto('/?season=' + season);
        const canvas = page.locator('canvas.season');
        await expect(canvas).toHaveAttribute('data-season', season);
        await expect.poll(() => canvas.evaluate(element => {
            const c = element as HTMLCanvasElement;
            return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some(value => value > 0);
        })).toBe(true);
        await expect(page.locator('.pending')).toHaveCount(0);
        await expect(page.locator('#video-count')).toHaveText(String(statistics.totalVideos));
        await expect(page.locator('#prefecture-count')).toHaveText(String(statistics.totalPrefectures));
        await expect(page.locator('progress')).toHaveJSProperty('max', catalog.size);
        await expect(page.locator('progress')).toHaveJSProperty('value', statistics.totalPrefectures);
    }
    expect(errors).toEqual([]);
});

test('interaction finishes the intro and motion changes do not duplicate canvases', async ({ page }) => {
    await page.goto('/?season=autumn');
    await page.locator('#hokkaido').press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('.pending')).toHaveCount(0);
    await expect(page.locator('#video-count')).toHaveText(String(statistics.totalVideos));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('canvas')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('#prefecture-count')).toHaveText(String(statistics.totalPrefectures));
    await expect(page.locator('canvas')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.locator('.sns-rail button')).toHaveCount(0);
});
