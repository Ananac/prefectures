import { expect, test, type Page } from '@playwright/test';
import { catalog, statistics } from '../src/catalog';

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
    await page.route('https://i.ytimg.com/**', route => route.fulfill({ path: '4.png' }));
    await page.goto('/');
    await expect(page.locator('.prefecture')).toHaveCount(47);
    await expect(page.locator('.has-video')).toHaveCount(statistics.totalPrefectures);
});

async function checkBounds(page: Page) {
    const box = await page.getByRole('dialog').boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
}

test('select by mouse and restore the previous zoom on Escape', async ({ page }) => {
    await expect(page.locator('#japan-map svg title')).toHaveCount(0);
    const area = page.locator('#hokkaido');
    await area.hover();
    const count = catalog.get('hokkaido')!.videos.length;
    await expect(page.locator('#tooltip')).toContainText(count + ' видео');
    await area.click();
    await expect(page.locator('.preview')).toHaveCount(count);
    await expect(area).toHaveClass(/selected/);
    await checkBounds(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('.zoom-reset')).toBeDisabled();
    await page.locator('.zoom-in').click();
    const layer = page.locator('#japan-map svg > g');
    const previous = await layer.getAttribute('transform');
    await page.locator('#nagasaki').press('Enter');
    await expect(page.locator('a[href*="6cdhZerv7Ew"]')).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть' }).click();
    await expect(layer).toHaveAttribute('transform', previous!);
});

test('wheel zoom, drag and reset do not select a region', async ({ page }) => {
    const box = (await page.locator('#japan-map').boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -300);
    await expect(page.locator('.zoom-reset')).toBeEnabled();
    const layer = page.locator('#japan-map svg > g');
    const before = await layer.getAttribute('transform');
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 30, { steps: 4 });
    await page.mouse.up();
    await expect(layer).not.toHaveAttribute('transform', before!);
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.locator('.zoom-reset').click();
    await expect(page.locator('.zoom-reset')).toBeDisabled();
});

test('switch between an anchored card and a sheet while open', async ({ page }) => {
    await page.locator('#hokkaido').click();
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator('dialog.sheet')).toBeVisible();
    await checkBounds(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(page.locator('.prefecture-popup:not(.sheet)')).toBeVisible();
    await checkBounds(page);
    await page.locator('h1').click();
    await expect(page.getByRole('dialog')).toBeHidden();
});

test.describe('touch layout', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('rapid taps apply both zoom steps without scaling the page', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const scale = () => page.locator('#japan-map svg > g').evaluate(node =>
            (node as SVGGElement).transform.baseVal.getItem(1).matrix.a);
        const initial = await scale();
        const viewport = () => page.evaluate(() => window.visualViewport!.scale);
        const before = await viewport();
        for (const [selector, target] of [['.zoom-in', initial * 1.4 ** 2], ['.zoom-out', initial]] as const) {
            const button = page.locator(selector);
            await expect(button).toHaveCSS('touch-action', 'manipulation');
            const box = (await button.boundingBox())!;
            const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await tap();
            await tap();
            await expect.poll(scale).toBeCloseTo(target, 4);
            expect(await viewport()).toBe(before);
        }
    });

    test('fill the space between counters and navigation on tall phones', async ({ page }) => {
        await page.setViewportSize({ width: 430, height: 932 });
        const map = (await page.locator('.map-wrapper').boundingBox())!;
        const stats = (await page.locator('.info-panel').boundingBox())!;
        const rail = (await page.locator('.sns-rail').boundingBox())!;
        const regions = (await page.locator('.prefectures').boundingBox())!;
        expect(map.height).toBeGreaterThan(map.width);
        expect(regions.height).toBeGreaterThan(map.height * 0.9);
        const projection = await page.locator('.prefectures').evaluate(node => {
            const matrix = (node as SVGGElement).getScreenCTM()!;
            return [matrix.a, matrix.d];
        });
        expect(projection[0]).toBeCloseTo(projection[1], 5);
        await page.locator('.zoom-reset').tap();
        const overview = (await page.locator('.prefectures').boundingBox())!;
        expect(overview.width).toBeLessThanOrEqual(map.width);
        expect(overview.width).toBeLessThan(regions.width);
        for (const gap of [map.y - stats.y - stats.height, rail.y - map.y - map.height]) {
            expect(gap).toBeGreaterThanOrEqual(0);
            expect(gap).toBeLessThanOrEqual(24);
        }
    });

    test('fit the selected region and dismiss the sheet by swiping down', async ({ page }) => {
        await page.locator('.zoom-reset').tap();
        await page.locator('#hokkaido').tap();
        await expect(page.locator('dialog.sheet')).toBeVisible();
        await checkBounds(page);
        const area = (await page.locator('#hokkaido').boundingBox())!;
        const sheet = (await page.getByRole('dialog').boundingBox())!;
        expect(area.y + area.height).toBeLessThan(sheet.y);
        const link = page.locator('.preview').first();
        const caption = (await link.locator('.preview-title').boundingBox())!;
        const bounds = (await link.boundingBox())!;
        expect(caption.y + caption.height).toBeLessThanOrEqual(bounds.y + bounds.height);
        const header = (await page.locator('.sheet .popup-header').boundingBox())!;
        const session = await page.context().newCDPSession(page);
        const point = { x: header.x + 50, y: header.y + 15 };
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove', touchPoints: [{ ...point, y: point.y + 75 }],
        });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(page.locator('.zoom-reset')).toBeDisabled();
        await page.locator('#hokkaido').tap();
        await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('rotate with an open sheet and dismiss on backdrop tap', async ({ page }) => {
        await page.locator('#miyagi').tap();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.setViewportSize({ width: 844, height: 390 });
        await checkBounds(page);
        await page.touchscreen.tap(10, 10);
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(page.locator('.zoom-reset')).toBeDisabled();
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(page.locator('.zoom-reset')).toBeEnabled();
    });

    test('pinch zoom does not open a preview', async ({ page }) => {
        const session = await page.context().newCDPSession(page);
        const map = (await page.locator('#japan-map').boundingBox())!;
        const before = (await page.locator('.prefectures').boundingBox())!;
        const x = map.x + map.width / 2;
        const y = map.y + map.height / 2;
        const points = (dx: number) => [{ x: x - dx, y, id: 1 }, { x: x + dx, y, id: 2 }];
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(30) });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(75) });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect(page.locator('.zoom-reset')).toBeEnabled();
        expect((await page.locator('.prefectures').boundingBox())!.width).toBeGreaterThan(before.width);
        await expect(page.getByRole('dialog')).toBeHidden();
    });
});

test('desktop selection leaves the map stationary at default and manual zoom', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    const layer = page.locator('#japan-map svg > g');
    const initial = await layer.getAttribute('transform');
    await page.locator('#tokyo').press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(layer).toHaveAttribute('transform', initial!);
    await page.keyboard.press('Escape');
    await page.locator('.zoom-in').click();
    const manual = await layer.getAttribute('transform');
    await page.locator('#tokyo').press('Enter');
    await expect(layer).toHaveAttribute('transform', manual!);
    await page.keyboard.press('Escape');
    await expect(layer).toHaveAttribute('transform', manual!);
});

test('animated phone selection returns to the original map', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.zoom-reset').click();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const area = page.locator('#hokkaido');
    const before = (await area.boundingBox())!;
    await area.click();
    await expect.poll(async () => (await area.boundingBox())!.width).toBeGreaterThan(before.width * 1.5);
    await page.keyboard.press('Escape');
    await expect(page.locator('.zoom-reset')).toBeDisabled();
    await expect(page.locator('#japan-map svg > g')).toHaveAttribute('transform', 'translate(0,0) scale(1)');
});
