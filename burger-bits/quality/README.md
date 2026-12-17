# Burger Bits browser checks

Run these commands from the quality folder using Node.js 20 or newer. The first two commands install the pinned packages, browser engines and Linux dependencies. They require a network connection. The tests themselves run locally.

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm test
```

Playwright starts and stops a read-only server at `http://127.0.0.1:4173`. It looks for the site in the parent folder, then in the parent’s `BurgerBits` subfolder. Set `BURGER_BITS_DIR` to an absolute path to select another copy, or `BURGER_BITS_PORT` to use another port. To inspect the site manually, use `npm run serve` and stop it before running tests.

The six projects cover desktop Chromium, Firefox and WebKit, a Chromium Pixel 7 profile, and WebKit iPhone 13 and iPad profiles. The phone and tablet profiles emulate mobile browsers. The suite also checks a 320-pixel layout and landscape orientation.

- `npm run test:list` lists all cases without starting a browser.
- `npm test -- --project=iphone` runs one project. The other project names are `chromium`, `firefox`, `webkit`, `pixel` and `ipad`.
- `npm run test:accessibility` runs keyboard, motion preference and automated axe checks. These cover a subset of WCAG 2.1 A and AA. Manual accessibility checks are still useful.
- `npx playwright show-report` opens the last HTML report. Failed cases retain screenshots and traces.

The suite blocks requests outside the local server. To exercise HTTPS-only features, it serves the local HTML through Playwright route interception and returns synthetic counter responses. No votes reach a real service. One test holds back the statistics response until the user edits a recipe. Other tests switch the browser offline after loading the page. Cold offline launches are outside the coverage of these checks.

## Lighthouse and timings

With Node 24, from the quality folder

```sh
npm install --no-save lighthouse@12.8.2 chrome-launcher@1.2.0
npm run serve
```

In another terminal, from the same directory

```sh
node bench.mjs http://127.0.0.1:4173/ > benchmark.json
```

The runner measures all four pages with desktop and mobile Lighthouse, then reports alongside them the cold and warm timings from a separate 390 × 844 navigation run at native speed and simulated slow 4G. Only the local site is reachable. These are lab metrics on the static pages. Public HTTPS requests, a real phone, browser extensions, and the production CDN can affect results. INP is a field metric. No test score here certifies performance under every connection or across every operating system.

The Worker suite uses a temporary in-memory database. From burger-bits/stats run `node --test tests/*.mjs`. For the terminal-only macOS library, run the viewer via the instructions in the root README.
