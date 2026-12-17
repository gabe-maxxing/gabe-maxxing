const path = require('node:path');
const { root, origin } = require('../server');
const { test, expect, expectRecipe } = require('./fixtures');

// This application enables the global board only for HTTPS pages. Both the
// document and the API are fulfilled from fixtures, with no TLS connection.
const secure = origin.replace('http:', 'https:');
const api = 'https://burger-stats.lithenoodle8.chatgpt.site/api/';
const stats = {
  total: 262144, unique: 131072, claims: 180000, today: 17,
  top: [{ code: 0xC0DE, count: 60 }, { code: 0xBEEF, count: 14 }]
};

async function mockBoard(page, handle) {
  for (const file of ['index.html', 'screen.html']) {
    await page.route(url => url.origin === secure && url.pathname === '/' + file, route =>
      route.fulfill({ path: path.join(root, file), contentType: 'text/html; charset=utf-8' }));
  }
  await page.route(api + '*', async route => {
    const request = route.request();
    const headers = {
      'Access-Control-Allow-Origin': secure,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const result = await handle(request.url().slice(api.length), request);
    return route.fulfill({ headers, ...result });
  });
}

test('editing works on a slow connection and late statistics preserve the selection', async ({ page }) => {
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await mockBoard(page, async action => {
    expect(action).toBe('stats');
    await waiting;
    return { json: stats };
  });
  const requested = page.waitForRequest(api + 'stats');
  await page.goto(secure + '/index.html', { waitUntil: 'domcontentloaded' });
  await requested;
  try {
    await expect(page.locator('#bbBoard')).toHaveClass('bb-session');
    await page.getByRole('button', { name: '0xCAFE', exact: true }).click();
    await expectRecipe(page, '0xCAFE');
  } finally {
    release();
  }
  await expect(page.locator('#bbBoard')).toHaveClass('bb-global');
  await expect(page.locator('#bbCount')).toHaveText('131,072');
  await expect(page.locator('#bbLeft')).toContainText('131,072');
  await expect(page.locator('#bbPercent')).toHaveText('50%');
  await expect(page.locator('#bbToday')).toHaveText('17');
  await expectRecipe(page, '0xCAFE');
  await page.getByRole('button', { name: /Show burger 0xC0DE/ }).click();
  await expectRecipe(page, '0xC0DE');
});

test('an explicit confirmation sends a recipe without a handle and updates the counter', async ({ page }) => {
  const submitted = [];
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  await mockBoard(page, async (action, request) => {
    if (action === 'stats') return { json: stats };
    submitted.push([action, request.postDataJSON()]);
    if (action === 'challenge') return { json: { image: png, proof: 'fixture' } };
    if (action === 'claim') return { json: { ...stats, claims: 180001, unique: 131073, fresh: true } };
    return { status: 404 };
  });
  await page.goto(secure + '/index.html');
  await expect(page.locator('#bbBoard')).toHaveClass('bb-global');
  await page.locator('#entry').fill('@gabe-maxxing');
  await page.locator('#entry').press('Enter');
  await expectRecipe(page, '0x1B65');
  expect(submitted).toEqual([]);
  await page.getByRole('button', { name: 'Count my burger' }).click();
  const field = page.getByLabel(/Type the four digits/);
  await expect(field).toBeFocused();
  await field.fill('12');
  await expect(page.locator('#submitCode')).toBeDisabled();
  await field.fill('١٢٣٤');
  await expect(field).toHaveValue('1234');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.locator('#claimStatus')).toHaveText('New discovery!');
  await expect(page.locator('#bbCount')).toHaveText('131,073');
  await expect(page.locator('#verify')).toBeHidden();
  const device = submitted[0][1].device;
  expect(device).toMatch(/^[a-f0-9]{32}$/);
  const payload = { code: 0x1B65, lang: 'en', device };
  expect(submitted).toEqual([
    ['challenge', payload], ['claim', { ...payload, proof: 'fixture', answer: '1234' }]
  ]);
});

test('a failed counter falls back to local progress and the builder works offline after load', async ({ page, context }) => {
  await mockBoard(page, async () => ({ status: 503, json: {} }));
  const failed = page.waitForResponse(api + 'stats');
  await page.goto(secure + '/index.html');
  expect((await failed).status()).toBe(503);
  await context.setOffline(true);
  await expect(page.locator('#bbBoard')).toHaveClass('bb-session');
  await page.locator('#reset').click();
  await page.locator('#items button').first().click();
  await expectRecipe(page, '0x0001');
  await expect(page.locator('#bbCount')).toHaveText('3');
  await page.locator('#ticket').click();
  await expect(page.getByRole('dialog')).toContainText('avec de la salade');
});

test('kiosk hides stale totals offline but retains the playback controls', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockBoard(page, async () => ({ json: stats }));
  await page.goto(secure + '/screen.html?lang=ru');
  const progress = page.getByRole('progressbar');
  await expect(progress).toHaveAttribute('aria-valuenow', '131072');
  await expect(page.locator('#percentage')).toHaveText('50,00 %');
  await context.setOffline(true);
  await expect(page.locator('#world')).toBeHidden();
  await page.locator('#next').click();
  await expectRecipe(page, '0xC0DE', true);
  await page.locator('#lang').selectOption('ar');
  await expect(page.locator('#count')).toHaveText('7 إضافات');
});
