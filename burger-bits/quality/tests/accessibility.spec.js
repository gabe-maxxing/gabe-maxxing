const axe = require('axe-core');
const { test, expect, expectRecipe } = require('./fixtures');

async function checkAccessibility(page) {
  await page.addScriptTag({ content: axe.source });
  const issues = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
    });
    return violations.map(rule => ({
      rule: rule.id,
      help: rule.help,
      nodes: rule.nodes.map(node => ({ target: node.target, reason: node.failureSummary }))
    }));
  });
  expect(issues).toEqual([]);
}

test('builder, French phrase dialog and Arabic kiosk pass automated WCAG checks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  await checkAccessibility(page);
  await page.locator('#ticket').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await checkAccessibility(page);
  await page.goto('/screen.html?lang=ar');
  await checkAccessibility(page);
});

test('keyboard users can read the French phrase and help, trap focus and return', async ({ page }) => {
  await page.goto('/#0x0003');
  const dialog = page.getByRole('dialog');
  const ticket = page.getByRole('button', { name: 'Say it in French' });
  const close = page.getByRole('button', { name: 'Close', exact: true });
  await ticket.press('Enter');
  await expect(dialog).toHaveAccessibleName('0x0003 · In French');
  await expect(dialog.locator('[lang=fr]')).toContainText('avec de la salade et des tomates');
  await expect(dialog).toContainText('Ordering? Not yet.');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(ticket).toBeFocused();

  const help = page.getByRole('button', { name: 'How do the bits work?' });
  await help.press('Enter');
  await expect(dialog).toHaveAccessibleName('One bit per choice');
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('link').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await close.press('Enter');
  await expect(help).toBeFocused();
});

test('reduced motion stops automatic rotation and keyboard navigation remains available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/screen.html');
  await expect(page.locator('#toggle')).toHaveAccessibleName('Play');
  await expect(page.locator('#info')).toHaveAttribute('aria-live', 'polite');
  await expect(page.locator('.pick span').first()).toBeHidden();
  await page.clock.runFor(8500);
  await expectRecipe(page, '0xBEEF', true);
  await page.keyboard.press('ArrowLeft');
  await expectRecipe(page, '0x3FFFF', true);
  await page.keyboard.press('ArrowRight');
  await expectRecipe(page, '0xBEEF', true);
  await page.keyboard.press('2');
  await expectRecipe(page, '0xC0DE', true);
  await expect(page.locator('.pick').nth(1)).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('p');
  await expect(page.locator('#toggle')).toHaveAccessibleName('Pause');
  await page.clock.runFor(8500);
  await expectRecipe(page, '0x3FFFF', true);
  await page.keyboard.press('Space');
  await expect(page.locator('#toggle')).toHaveAccessibleName('Play');
  await expect(page.locator('#note')).toContainText('Ordering? Not yet.');
});
