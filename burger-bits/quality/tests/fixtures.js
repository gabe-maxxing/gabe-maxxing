const { test: base, expect } = require('@playwright/test');

// The context guard also applies to popup windows. Tests may supply narrowly
// scoped page routes for synthetic HTTPS responses, never a forwarding proxy.
const test = base.extend({
  guard: [async ({ context, baseURL }, use) => {
    const errors = [];
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    await context.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin === baseURL && ['GET', 'HEAD'].includes(request.method())) {
        return route.continue();
      }
      errors.push('Blocked unexpected request ' + request.method() + ' ' + request.url());
      return route.abort('blockedbyclient');
    });
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }]
});

async function expectRecipe(page, code, kiosk = false) {
  const value = Number(code);
  const binary = value.toString(2).padStart(18, '0');
  await expect(page.locator(kiosk ? '#hex' : '#code')).toHaveText(code);
  await expect(page.locator(kiosk ? '#binary' : '#bits')).toHaveText(binary);
  if (!kiosk) {
    const pressed = await page.locator('.grid button').evaluateAll(buttons =>
      buttons.filter(b => b.getAttribute('aria-pressed') === 'true')
        .reduce((mask, b) => mask | (1 << Number(b.querySelector('.num').textContent)), 0));
    expect(pressed).toBe(value);
  }
}

async function expectFits(page, selector) {
  const clipped = await page.evaluate(selector => {
    const width = document.documentElement.clientWidth;
    const problems = [];
    if (document.documentElement.scrollWidth > width + 1) problems.push('horizontal page scroll');
    for (const el of document.querySelectorAll(selector)) {
      const rect = el.getBoundingClientRect();
      if (rect.left < -1 || rect.right > width + 1 || rect.width < 1 || rect.height < 1) {
        problems.push(el.id || el.textContent.trim());
      }
    }
    return problems;
  }, selector);
  expect(clipped).toEqual([]);
}

module.exports = { test, expect, expectRecipe, expectFits };
