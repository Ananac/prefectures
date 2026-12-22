import { test, expect } from '@playwright/test';
import { releases } from '../src/catalog';
import { week } from '../src/recent';

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
});

test('a release is announced once, stays marked after reload and expires', async ({ page }) => {
    const latest = releases.at(-1)!;
    const date = Date.parse(latest.publishedAt);
    await page.clock.setFixedTime(new Date(date + 5000));
    await page.goto('/');
    await expect(page.locator('#release-notice')).toBeVisible();
    await expect(page.locator('.release-watch')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=' + latest.id);
    await page.locator('.release-map').click();
    await expect(page.locator('.preview.is-new').first()).toBeVisible();
    await page.goto('/');
    await expect(page.locator('#release-notice')).toBeHidden();
    await expect(page.locator('.new-pin').first()).toBeVisible();
    await page.clock.setFixedTime(new Date(date + week));
    await page.reload();
    await expect(page.locator('.new-pin')).toHaveCount(0);
});

test('LIVE wins over NEW in the same prefecture and history hides both', async ({ page }) => {
    await page.goto('/?new=pair&twitch=live');
    await expect(page.locator('#live-pin')).toBeVisible();
    await expect(page.locator('.new-pin:visible')).toHaveCount(1);
    await expect(page.locator('.new-pin:visible')).toHaveAccessibleName(/Сига/);
    await page.locator('#history-open').click();
    await expect(page.locator('.new-pin:visible, #live-pin:visible')).toHaveCount(0);
    await page.locator('#history-close').click();
    await expect(page.locator('.new-pin:visible')).toHaveCount(1);
    await page.locator('.new-pin:visible').click();
    await expect(page.locator('#prefecture-title')).toHaveText('Сига');
    await expect(page.locator('.preview.is-new')).toHaveCount(1);
});

test('on phones the release opens a sheet without blocking zoom controls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?new=first');
    await expect(page.locator('#release-notice')).toContainText('Впервые на карте');
    await page.locator('.zoom-in').click({ trial: true });
    await page.locator('.new-pin').click();
    await expect(page.locator('dialog.sheet .preview.is-new')).toBeVisible();
    await expect(page.locator('#release-notice')).toBeHidden();
});
