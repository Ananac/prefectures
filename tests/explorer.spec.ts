import { test, expect } from '@playwright/test';
import { catalog, releases, statistics } from '../src/catalog';

test.beforeEach(async ({ page }) => {
    await page.route('https://**/*', route => route.abort());
    await page.goto('/');
});

test('search, deep link, back and forward', async ({ page }) => {
    await page.locator('#search-open').click();
    const input = page.locator('#search');
    await input.fill('киото');
    await expect(page.locator('#results button')).toHaveCount(1);
    await input.press('Enter');
    await expect(page).toHaveURL(/#kyoto$/);
    await expect(page.locator('#prefecture-title')).toHaveText('Киото');
    await page.goBack();
    await expect(page.locator('.prefecture-popup')).toBeHidden();
    await page.goForward();
    await expect(page.locator('.prefecture-popup')).toBeVisible();
    await page.reload();
    await expect(page.locator('#kyoto')).toHaveClass(/selected/);
    await page.keyboard.press('Escape');
    await expect(page).not.toHaveURL(/#/);
});

test('regional filters, density and random selection', async ({ page }) => {
    await page.locator('#filters-open').click();
    await page.getByText('По числу видео').click();
    await page.locator('#regions button').filter({ hasText: 'Хоккайдо' }).click();
    await page.locator('#apply-filters').click();
    await expect(page.locator('.prefecture:not(.excluded)')).toHaveCount(1);
    const count = catalog.get('hokkaido')!.videos.length;
    await expect(page.locator('#hokkaido')).toHaveAttribute('data-level', String(Math.min(count, 4)));
    await page.locator('#random-trip').click();
    await expect(page).toHaveURL(/#hokkaido$/);
    await expect(page.locator('.preview')).toHaveCount(count);
    await page.keyboard.press('Escape');
    await page.locator('#clear-filters').click();
    await expect(page.locator('.excluded')).toHaveCount(0);
});

test('phone search includes places with no episodes', async ({ page }) => {
    const remaining = [...catalog.values()].find(place => !place.videos.length);
    test.skip(!remaining, 'All prefectures have episodes');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#timeline')).toBeHidden();
    await page.locator('#filters-open').click();
    await page.getByText('Оставшиеся').click();
    await page.locator('#apply-filters').click();
    await expect(page.locator('#random-trip')).toBeDisabled();
    await expect(page.locator('.excluded')).toHaveCount(statistics.totalPrefectures);
    await page.locator('#search-open').click();
    await page.locator('#search').fill(remaining!.ja);
    await page.locator('#results button').first().click();
    await expect(page.locator('dialog.sheet')).toContainText('Пока нет выпусков');
    await expect(page.locator('.visit-stamp')).toBeHidden();
});

test('a regional view fits all islands and clearing it restores the phone zoom', async ({ page }) => {
    await page.setViewportSize({ width: 430, height: 932 });
    const reset = page.locator('.zoom-reset');
    await expect(reset).toBeEnabled();
    await page.locator('#filters-open').click();
    await page.locator('#regions button').filter({ hasText: 'Кюсю' }).click();
    await page.locator('#apply-filters').click();
    await expect(reset).toBeDisabled();
    await expect(page.locator('#visit-progress')).toHaveJSProperty('max', 8);
    await page.locator('#clear-filters').click();
    await expect(reset).toBeEnabled();
});

test('play, pause, scrub and leave the history', async ({ page }) => {
    await page.locator('#history-open').click();
    await expect(page.locator('#video-count')).toHaveText('1');
    await expect(page.locator('#release-link')).toHaveAttribute('href', new RegExp(releases[0].id));
    await page.locator('#play').click();
    await expect(page.locator('#video-count')).toHaveText('2');
    await page.locator('#play').click();
    await page.locator('#release').press('End');
    await expect(page.locator('#video-count')).toHaveText(String(statistics.totalVideos));
    await expect(page.locator('#prefecture-count')).toHaveText(String(statistics.totalPrefectures));
    await page.locator('#release').press('Home');
    await page.locator('#history-close').click();
    await expect(page.locator('#video-count')).toHaveText(String(statistics.totalVideos));
    await expect(page.locator('.latest')).toHaveCount(0);
});
