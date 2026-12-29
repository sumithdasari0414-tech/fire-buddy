import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { preview } from 'vite';

// Run against a local production preview. External services are deliberately
// unavailable in this walkthrough, so it cannot confirm live delivery.
const server = process.env.FIREBUDDY_PREVIEW_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const address = server?.httpServer.address();
const base = process.env.FIREBUDDY_PREVIEW_URL ?? `http://127.0.0.1:${address.port}`;
let browser;
const results = [];
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome', headless: true });
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === new URL(base).origin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    await page.goto(base + '/public?lang=te', { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'భారతదేశంలో అత్యవసర సహాయం' }).waitFor();
    assert.equal(await page.locator('a[href="tel:112"]').count(), 1);
    await page.locator('select').first().selectOption('en');
    await page.getByRole('heading', { name: 'Emergency help in India' }).waitFor();
    await page.locator('#city-map').waitFor();
    results.push(viewport.width + 'px public guide, language selector, 112 link and map section passed');
    await page.goto(base + '/dashboard?view=map', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Street map', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Incident plot', exact: true }).click();
    await page.getByRole('button', { name: 'Street map', exact: true }).click();
    results.push(viewport.width + 'px dashboard map controls passed');
    await context.close();
  }
  console.log(results.join('\n'));
} finally {
  await browser?.close();
  server?.httpServer.close();
}
