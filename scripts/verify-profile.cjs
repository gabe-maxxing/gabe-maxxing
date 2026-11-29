// Capture the public branch using GitHub's renderer and the browser's theme preference.
const assert = require('node:assert/strict');
const {execFile} = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const {promisify} = require('node:util');
const {chromium} = require('playwright');

const exec = promisify(execFile);
const revision = process.argv[2] || 'profile-v1';
const fiverr = 'https://www.fiverr.com/gabe_maxxing';
const base = 'https://github.com/gabe-maxxing/gabe-maxxing/tree/' + encodeURIComponent(revision);
const out = path.resolve(__dirname, '../assets/previews/profile-v1');

async function run() {
  const browser = await chromium.launch();
  const destinations = new Set();
  await fs.mkdir(out, {recursive: true});
  try {
    for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
      for (const theme of ['light', 'dark']) {
        const page = await browser.newPage({viewport: {width, height}, colorScheme: theme, reducedMotion: 'reduce'});
        await page.goto(base, {waitUntil: 'domcontentloaded'});
        const article = page.locator('article.markdown-body');
        await article.getByRole('link', {name: '▶ Try Corvus OS in your browser', exact: true}).waitFor();
        await article.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
        const data = await article.evaluate(el => ({
          links: [...el.querySelectorAll('a[href]')].filter(a => !a.classList.contains('anchor')).map(a => a.href),
          textColor: getComputedStyle(el).color,
          inlineOverflow: el.scrollWidth - el.clientWidth,
          brokenImages: [...el.querySelectorAll('img')].filter(img => !img.naturalWidth).length,
          firstRow: [...el.querySelectorAll('p:first-child a img')].map(img => img.alt),
          text: el.innerText
        }));
        assert.equal(data.inlineOverflow, 0);
        assert.equal(data.brokenImages, 0);
        assert.deepEqual(data.firstRow.slice(0, 4), ['❤️ Sponsor', '☕ Support', 'Buy Me a Coffee', 'Revolut']);
        assert.match(data.text, /Still learning\. Occasionally useful to others\./);
        assert.deepEqual(data.links.slice(-2), ['https://corvus.gent/support', fiverr]);
        assert.equal(data.links.filter(link => link === fiverr).length, 1);
        assert.match(data.text.trim(), /also on Fiverr →$/);
        const color = Number(data.textColor.match(/\d+/)[0]);
        assert(theme === 'dark' ? color > 150 : color < 150, 'theme did not apply');
        for (const url of data.links) destinations.add(url);
        // The existing boot artwork reveals its final frame six seconds into playback.
        await page.waitForTimeout(6500);
        await page.evaluate(() => window.scrollTo(0, 0));
        const bounds = await article.boundingBox();
        await page.screenshot({path: path.join(out, name + '-' + theme + '.png'), clip: bounds, fullPage: true});
        console.log(name, theme, 'four badges, images loaded, no horizontal overflow');
        await page.close();
      }
    }
    const note = await browser.newPage();
    await note.goto(base + '/projects/nest', {waitUntil: 'domcontentloaded'});
    const noteArticle = note.locator('article.markdown-body');
    await noteArticle.getByRole('heading', {name: 'Harrie & Whitney'}).waitFor();
    assert.equal(await noteArticle.locator('a[href="#harrie--whitney"]').count(), 1);
    for (const url of await noteArticle.locator('a[href]:not(.anchor)').evaluateAll(items => items.map(a => a.href))) destinations.add(url);
    let verified = 0;
    for (const url of destinations) {
      const {stdout} = await exec('curl', ['-q', '-sSL', '--retry', '2', '--max-time', '45', '-A', 'Mozilla/5.0', '-o', '/dev/null', '-w', '%{http_code} %{url_effective}', '--', url]);
      if (url === fiverr && stdout.startsWith('403 ')) {
        const {stdout: body} = await exec('curl', ['-q', '-sSL', '--max-time', '30', '-A', 'Mozilla/5.0', '--', url]);
        assert.match(body, /It needs a human touch|captcha/i);
        console.log('Fiverr returned a human-verification challenge (HTTP 403)');
        continue;
      }
      assert.match(stdout, /^200 /, url + ' → ' + stdout);
      verified++;
      if (url.startsWith('https://github.com/sponsors/')) console.log('GitHub Sponsors →', stdout);
    }
    console.log(verified, 'of', destinations.size, 'rendered destinations returned HTTP 200 after redirects');
  } finally {
    await browser.close();
  }
}

run().catch(error => {console.error(error); process.exitCode = 1;});
