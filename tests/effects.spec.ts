import { test, expect } from '@playwright/test';
import { statistics, catalog } from '../src/catalog';

test.use({ reducedMotion: 'no-preference' });

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
});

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
