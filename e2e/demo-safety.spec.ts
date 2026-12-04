import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => console.error('[browser-pageerror]', error.stack || error.message));
  page.on('console', message => {
    if (message.type() === 'error') console.error('[browser-console]', message.text());
  });
});

test('home page identifies FireBuddy as a non-operational demo', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const root = page.locator('#root');
  console.log('[browser-smoke] root child count:', await root.locator(':scope > *').count());
  console.log('[browser-smoke] root text:', (await root.innerText().catch(() => '')).slice(0, 1000));
  await expect(page).toHaveTitle(/FireBuddy — Non-operational demo/);
  await expect(page.getByRole('note', { name: 'Demo safety notice' })).toContainText('NOT FOR EMERGENCY USE');
  await expect(page.getByText('FIREBUDDY', { exact: true })).toBeVisible();
});

test('SOS panel remains unavailable in the browser UI', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /SOS Alerts/i }).click();
  await expect(page.getByText('SOS feed unavailable')).toBeVisible();
  await expect(page.getByText(/No caller names, phone numbers, locations, or SOS records are displayed here/i)).toBeVisible();
});

test('unknown routes show the not-found page', async ({ page }) => {
  await page.goto('/this-route-does-not-exist', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
});
