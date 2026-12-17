const fs = require('node:fs/promises');
const { test, expect, expectRecipe } = require('./fixtures');

test('choose a preset, change every bit and revisit a recipe without double counting', async ({ page }) => {
  await page.goto('/');
  await expectRecipe(page, '0xBEEF');
  await expect(page.locator('#title small')).toHaveText('12 toppings');
  const progress = page.getByRole('progressbar', { name: 'Unique burgers this session' });
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
  await expect(progress).toHaveAttribute('aria-valuemax', '262144');
  await expect(page.locator('#claim')).toBeHidden();
  const preset = page.getByRole('button', { name: '0xC0DE', exact: true });
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await preset.tap();
  else await preset.click();
  await expectRecipe(page, '0xC0DE');
  await expect(page.locator('#title small')).toHaveText('7 toppings');
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '0xBEEF', exact: true }).click();
  await expect(progress).toHaveAttribute('aria-valuenow', '2');

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expectRecipe(page, '0x0000');
  await expect(page.locator('#title small')).toHaveText('0 toppings');
  const choices = page.locator('.grid button');
  await expect(choices).toHaveCount(18);
  let value = 0;
  for (const [index, bit] of [17, 16, 15, ...Array.from({ length: 15 }, (_, i) => i)].entries()) {
    await choices.nth(index).click();
    value |= 1 << bit;
    await expectRecipe(page, '0x' + value.toString(16).toUpperCase());
  }
  await expect(page.locator('#title small')).toHaveText('15 toppings');
  await page.getByRole('button', { name: 'Deselect all' }).click();
  await expectRecipe(page, '0x38000');
  await page.getByRole('button', { name: 'Select all', exact: true }).click();
  await expectRecipe(page, '0x3FFFF');
  await expect(page).toHaveURL(/#0x3FFFF$/);
  await page.reload();
  await expectRecipe(page, '0x3FFFF');
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
});

test('compile an ID, reject invalid input without losing the recipe, then shuffle', async ({ page }) => {
  await page.goto('/index.html?lang=unknown#0x40000');
  await expectRecipe(page, '0xBEEF');
  const input = page.getByRole('textbox');
  await input.fill(' 0x00aF ');
  await input.press('Enter');
  await expectRecipe(page, '0x00AF');
  for (const invalid of ['0x40000', '0xGG', '123456', '@wrong name']) {
    await input.fill(invalid);
    await page.locator('#go').click();
    await expect(page.getByRole('status')).toContainText('0x00000–0x3FFFF');
    await expect(input).toBeFocused();
    await expectRecipe(page, '0x00AF');
  }
  await page.getByRole('button', { name: 'Shuffle' }).click();
  const code = await page.locator('#code').textContent();
  expect(code).toMatch(/^0x(?:[A-F0-9]{4}|[1-3][A-F0-9]{4})$/);
  expect(code).not.toBe('0x00AF');
  await expectRecipe(page, code);
});

test('multilingual handles produce repeatable recipes and share only language and code', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copiedText = text; } }
    });
  });
  await page.goto('/?lang=fr&private=discard');
  for (const [handle, code] of [
    ['@Gabe-Maxxing', '0x1B65'], ['@Zoë', '0x3AB3B'], ['@汉堡', '0x24F4D'],
    ['@Бургер', '0x278B1'], ['@برغر', '0x19357'], ['@gabe-maxxing', '0x1B65']
  ]) {
    await page.locator('#entry').fill(handle);
    await page.locator('#entry').press('Enter');
    await expectRecipe(page, code);
    await expect(page.locator('#idlabel')).toHaveText(handle.toLowerCase());
    expect(new URL(page.url()).hash).toBe('#' + code);
  }
  await page.locator('#link').click();
  const link = new URL(await page.evaluate(() => window.copiedText));
  expect(link.search).toBe('?lang=fr');
  expect(link.hash).toBe('#0x1B65');
  expect(link.href).not.toContain('gabe-maxxing');
  // Open the shared recipe on the local server only.
  await page.goto('/' + link.search + link.hash);
  await expectRecipe(page, '0x1B65');
  await expect(page.locator('#idlabel')).toHaveText('Code burger');
});

test('save both PNG cards with the expected filenames and image dimensions', async ({ page }) => {
  await page.goto('/?lang=ar#0xCAFE');
  for (const [selector, name, width, height] of [
    ['#save', 'Burger-0xCAFE.png', 1200, 1200], ['#duel', 'BEEF-vs-C0DE.png', 1600, 1000]
  ]) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
    expect(download.suggestedFilename()).toBe(name);
    const bytes = await fs.readFile(await download.path());
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([width, height]);
  }
});
