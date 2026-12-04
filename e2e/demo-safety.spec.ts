import { expect, test } from '@playwright/test';

test('home page identifies FireBuddy as a non-operational demo', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/FireBuddy — Non-operational demo/);
  await expect(page.getByRole('note', { name: 'Demo safety notice' })).toContainText('NOT FOR EMERGENCY USE');
  await expect(page.getByText('FIREBUDDY', { exact: true })).toBeVisible();
});

test('SOS panel remains unavailable in the browser UI', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /SOS Alerts/i }).click();
  await expect(page.getByText('SOS feed unavailable')).toBeVisible();
  await expect(page.getByText(/No caller names, phone numbers, locations, or SOS records are displayed here/i)).toBeVisible();
});

test('unknown routes show the not-found page', async ({ page }) => {
  await page.goto('/this-route-does-not-exist');
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
});
