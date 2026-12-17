const { test, expect, expectRecipe, expectFits } = require('./fixtures');

const locales = [
  ['en', 'Language', 'Lettuce', '12 toppings', 'Play'],
  ['fr', 'Langue', 'Salade', '12 garnitures', 'Lire'],
  ['nl', 'Taal', 'Sla', '12 toppings', 'Afspelen'],
  ['zh', '语言', '生菜', '12 种配料', '播放'],
  ['ru', 'Язык', 'Листовой салат', '12 добавок', 'Воспроизвести'],
  ['ar', 'اللغة', 'خس', '12 إضافة', 'تشغيل']
];
const builder = '#lang, #code, #bits, #entry, .grid button, #ticket, #save, #bbTrack, #kiosk';
const screen = '#lang, #hex, #binary, #art, #controls button';

test.use({ reducedMotion: 'reduce' });

for (const [lang, language, lettuce, count, play] of locales) {
  test(lang + ' keeps the recipe, reading direction and labels through the kiosk link', async ({ page }) => {
    const tag = lang === 'zh' ? 'zh-Hans' : lang;
    const direction = lang === 'ar' ? 'rtl' : 'ltr';
    await page.goto('/?lang=' + tag + '#0xBEEF');
    const select = page.getByRole('combobox', { name: language });
    await expect(select).toHaveValue(lang);
    await expect(page.locator('html')).toHaveAttribute('lang', tag);
    await expect(page.locator('html')).toHaveAttribute('dir', direction);
    await expect(page.locator('#items button').first()).toContainText(lettuce);
    await expect(page.locator('#title small')).toHaveText(count);
    await expect(page.getByRole('img')).toHaveAccessibleName(new RegExp(lettuce));
    await expect(page.locator('#bits')).toHaveCSS('direction', 'ltr');
    await expectRecipe(page, '0xBEEF');
    await expectFits(page, builder);
    await page.locator('#kiosk').click();
    await expect(page).toHaveURL(new RegExp('/screen[.]html[?]lang=' + lang + '$'));
    await expect(select).toHaveValue(lang);
    await expect(page.locator('html')).toHaveAttribute('lang', tag);
    await expect(page.locator('html')).toHaveAttribute('dir', direction);
    await expect(page.locator('#count')).toHaveText(count);
    await expect(page.locator('#toggle')).toHaveAccessibleName(play);
    await expect(page.locator('#binary')).toHaveCSS('direction', 'ltr');
    await expect(page.locator('#hex')).toHaveCSS('direction', 'ltr');
    await expect(page.getByRole('img')).toHaveAccessibleName(new RegExp(count));
    await expectRecipe(page, '0xBEEF', true);
    await expectFits(page, screen);
  });
}

test('switch languages on a small phone, then rotate the kiosk into landscape', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?keep=1#0x3FFFF');
  for (const lang of ['ru', 'ar', 'en']) {
    await page.locator('#lang').selectOption(lang);
    const url = new URL(page.url());
    expect(url.searchParams.get('keep')).toBe('1');
    expect(url.searchParams.get('lang')).toBe(lang === 'en' ? null : lang);
    await expectRecipe(page, '0x3FFFF');
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expectFits(page, builder);
  }
  await page.locator('#kiosk').click();
  await page.locator('.pick').last().click();
  await page.locator('#lang').selectOption('ar');
  await expect(page.locator('#count')).toHaveText('15 إضافة');
  await expectFits(page, screen);
  await page.setViewportSize({ width: 667, height: 375 });
  await page.locator('#lang').selectOption('ru');
  await expect(page.locator('#count')).toHaveText('15 добавок');
  await expectRecipe(page, '0x3FFFF', true);
  await expectFits(page, screen);
});
