import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => console.error('[browser-pageerror]', error.stack || error.message));
  page.on('console', message => {
    if (message.type() === 'error') console.error('[browser-console]', message.text());
  });
});

test('dashboard navigation exposes keyboard and screen-reader state', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const navigation = page.getByRole('navigation');
  const overview = navigation.getByRole('button', { name: 'Command Center' });
  await expect(overview).toHaveAttribute('aria-current', 'page');

  const collapse = page.getByRole('button', { name: 'Collapse navigation' });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await collapse.click();
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expand.click();
  await expect(page.getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true');
});

test('home page identifies FireBuddy as a non-operational demo', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const root = page.locator('#root');
  console.log('[browser-smoke] root child count:', await root.locator(':scope > *').count());
  console.log('[browser-smoke] root text:', (await root.innerText().catch(() => '')).slice(0, 1000));
  await expect(page).toHaveTitle(/FireBuddy — Non-operational demo/);
  await expect(page.getByRole('note', { name: 'Demo safety notice' })).toContainText('NOT FOR EMERGENCY USE');
  await expect(page.getByText('FIREBUDDY', { exact: true })).toBeVisible();
  await expect(page.getByText('DEMO VIEW · NOT LIVE')).toBeVisible();
  await expect(page.getByText(/ALL SYSTEMS OPERATIONAL|24\/7 MONITORING/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Activate SOS emergency alert/i })).toHaveCount(0);
  await expect(page.getByText('Live GPS Units')).toHaveCount(0);
  await expect(page.getByText('Verified Demo Markers')).toBeVisible();
  await expect(page.getByText(/HYDERABAD LIVE MAP/)).toHaveCount(0);
  await expect(page.getByText(/INCIDENT FEED UNAVAILABLE — no trusted read adapter is configured; no incident request is sent/i)).toBeVisible();
  await expect(page.getByTestId('connection-status-banner').getByRole('button')).toHaveCount(0);
});

test('public map preview does not request live route calculations', async ({ page }) => {
  const routeRequests: string[] = [];
  page.on('request', request => {
    if (/functions\/v1\/compute-route|compute-route/.test(request.url())) routeRequests.push(request.url());
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('aside nav').getByRole('button', { name: 'Map Preview' }).click();
  await expect(page.getByText(/Base map preview only — no fleet, station, or route feed|Base map only — no incident, station, vehicle, or route data is connected/i)).toBeVisible();
  expect(routeRequests).toEqual([]);
});

test('public dashboard does not start automatic NASA FIRMS ingestion', async ({ page }) => {
  const ingestionRequests: string[] = [];
  page.on('request', request => {
    if (/functions\/v1\/fetch-firms-fires|fetch-firms-fires/.test(request.url())) ingestionRequests.push(request.url());
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /^SYNC$/ })).toHaveCount(0);
  await expect(page.getByText(/NASA FIRMS VIIRS — syncing/i)).toHaveCount(0);
  expect(ingestionRequests).toEqual([]);
});

test('map interface is labelled as a preview, not live operations', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation').getByRole('button', { name: 'Map Preview' }).click();
  await expect(page.getByRole('heading', { name: 'MAP PREVIEW' })).toBeVisible();
  await expect(page.getByText(/Base map preview only — no fleet, station, or route feed|Base map only — no incident, station, vehicle, or route data is connected/i)).toBeVisible();
  await expect(page.getByText(/LIVE MAP|LIVE GPS|real-time emergency telemetry/i)).toHaveCount(0);
});

test('fire detection output remains explicitly synthetic', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('aside nav').getByRole('button', { name: 'Fire Detection' }).click();
  await expect(page.getByText('DEMO ONLY — NO LIVE CAMERA')).toBeVisible();
  await page.getByRole('button', { name: 'TRIGGER DETECTION' }).click();
  await expect(page.getByText(/SIMULATION OUTPUT — NOT AN AI ASSESSMENT/)).toBeVisible();
  await expect(page.getByText(/DEMO EVENT — SIMULATED FIRE SIGNAL/)).toBeVisible();
  await expect(page.getByText('AI RECOMMENDATION')).toHaveCount(0);
  await expect(page.getByText('SAFE', { exact: true })).toHaveCount(0);
});

test('notification center identifies all messages as illustrative', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation').getByRole('button', { name: /^Alerts/ }).click();
  await expect(page.getByRole('heading', { name: 'SAMPLE NOTIFICATIONS' })).toBeVisible();
  await expect(page.getByText(/Illustrative messages only — no notification or dispatch was sent/i)).toBeVisible();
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

test('caller tracking preview never exposes identity or location data', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('main').getByRole('button', { name: 'Caller UI Preview' }).click();
  await expect(page.getByRole('heading', { name: 'Caller tracking is unavailable' })).toBeVisible();
  await expect(page.getByText(/does not collect, display, or process caller identities/i)).toBeVisible();
  await expect(page.getByText('CALLER IDENTIFICATION')).toHaveCount(0);
  await expect(page.getByText('EXACT CALLER LOCATION')).toHaveCount(0);
});

test('dispatch preview exposes no dispatch mutation controls', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Dispatch UI Preview' }).click();
  await expect(page.getByRole('heading', { name: 'Dispatch actions are unavailable' })).toBeVisible();
  await expect(page.getByText(/cannot create, approve, reject, complete, or submit dispatch requests/i)).toBeVisible();
  await expect(page.getByText('Raise dispatch request')).toHaveCount(0);
  await expect(page.getByPlaceholder('Your dispatcher ID')).toHaveCount(0);
});

test('fleet preview does not expose responder GPS or assignment data', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Fleet UI Preview' }).click();
  await expect(page.getByRole('heading', { name: 'Fleet and GPS tracking are unavailable' })).toBeVisible();
  await expect(page.getByText(/does not read, share, or display responder vehicle locations/i)).toBeVisible();
  await expect(page.getByText('No GPS fix reported')).toHaveCount(0);
});

test('public demo does not connect to Firebase or expose personal-contact and staff controls', async ({ page }) => {
  const blockedBackendRequests: string[] = [];
  page.on('request', request => {
    const url = request.url();
    if (/firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|firebaseinstallations\.googleapis\.com/.test(url)) {
      blockedBackendRequests.push(url);
    }
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await page.getByRole('button', { name: /Emergency Contacts/i }).click();
  await expect(page.getByRole('heading', { name: 'Personal contacts are unavailable' })).toBeVisible();
  await expect(page.getByPlaceholder(/phone/i)).toHaveCount(0);

  await page.getByRole('button', { name: /Staff Access/i }).click();
  await expect(page.getByRole('heading', { name: 'Staff administration is unavailable' })).toBeVisible();
  await expect(page.getByPlaceholder('Work email')).toHaveCount(0);
  await expect(page.getByPlaceholder(/Password/i)).toHaveCount(0);

  expect(blockedBackendRequests).toEqual([]);
});

test('nearby emergency response recommendations remain disabled', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Nearby Services' }).click();
  await expect(page.getByRole('heading', { name: 'Emergency response recommendations are unavailable' })).toBeVisible();
  await expect(page.getByText(/does not rank real emergency facilities, responder vehicles, routes, or arrival times/i)).toBeVisible();
});
