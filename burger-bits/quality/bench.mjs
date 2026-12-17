/*
 * Burger Bits lab. Node 24, with a static server already serving the four pages.
 * npm i --no-save lighthouse@12.8.2 chrome-launcher@1.2.0 playwright@1.56.1
 * npx playwright install --with-deps chromium
 * node bench.mjs http://127.0.0.1:4173/ > bench.json
 * A custom base may include a directory. Only the supplied site is reachable.
 * Progress goes to stderr. JSON goes to stdout, even on partial measurement failure.
 */
import http from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

const require = createRequire(import.meta.url);
const base = new URL(process.argv[2] || process.env.BASE_URL || 'http://127.0.0.1:4173/');
if (base.username || base.password || base.search || base.hash ||
    !['http:', 'https:'].includes(base.protocol)) throw Error('Use an HTTP(S) base URL without credentials, query or fragment.');
if (!base.pathname.endsWith('/')) base.pathname += '/';
const paths = ['', 'screen.html', 'atlas.html', 'genghis.html'];
const targets = paths.map(p => new URL(p, base).href);
const viewport = {width: 390, height: 844};
const profiles = {
  normal: {cpu: 1, network: 'unthrottled'},
  slow4g: {cpu: 6, latencyMs: 150, downKbps: 1600, upKbps: 750}
};
const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
const report = {
  base: base.href, startedAt: new Date().toISOString(), node: process.version,
  playwright: require('playwright/package.json').version,
  setup: {
    viewport, profiles, phases: 'cold = fresh browser context, warm = same-tab reload',
    observationMsAfterLoad: 2500, externalRequests: 'blocked',
    lighthouse: 'mobile 150 ms RTT, 1600 kbps, 6x CPU; desktop preset. One run per page and device.'
  },
  timings: [], lighthouse: [], errors: []
};
const rnd = (v, places=0) => Number.isFinite(v) ? Number(v.toFixed(places)) : null;
function error(stage, err) {
  const message = String(err.message || err).split('\n')[0].slice(0, 250);
  report.errors.push({stage, message});
  console.error(stage, message);
  process.exitCode = 1;
}

// A deny-only loopback proxy never forwards traffic. Bypass it for exactly the
// requested scheme, host and port. Playwright routing would disable the HTTP cache.
const deny = http.createServer((_, res) => res.writeHead(403).end());
deny.on('connect', (_, socket) => socket.destroy());
deny.listen(0, '127.0.0.1');
await once(deny, 'listening');
const flags = [
  '--disable-background-networking', '--disable-quic', '--disable-dev-shm-usage',
  '--disable-component-update', '--disable-sync', '--no-first-run',
  '--proxy-server=http://127.0.0.1:' + deny.address().port,
  '--proxy-bypass-list=<-loopback>;' + base.origin,
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'
];

async function timings(browser, url, profile, settings) {
  const context = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (profile === 'slow4g') {
      await cdp.send('Emulation.setCPUThrottlingRate', {rate:settings.cpu});
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline:false, latency:settings.latencyMs,
        downloadThroughput:settings.downKbps * 125, uploadThroughput:settings.upKbps * 125
      });
    }
    await page.addInitScript(() => {
      const m = window.__burgerLab = {lcp:null, cls:0, longest:0};
      const watch = (type, f) => new PerformanceObserver(list =>
        list.getEntries().forEach(f)).observe({type, buffered:true});
      watch('largest-contentful-paint', e => { m.lcp=e.startTime; });
      watch('layout-shift', e => { if (!e.hadRecentInput) m.cls+=e.value; });
      watch('longtask', e => { m.longest=Math.max(m.longest, e.duration); });
    });
    let exceptions = 0;
    page.on('pageerror', () => { exceptions++; });
    for (const phase of ['cold','warm']) {
      exceptions = 0;
      const opts = {waitUntil:'load', timeout:45000};
      const response = phase === 'cold' ? await page.goto(url,opts) : await page.reload(opts);
      if (response?.status() !== 200 || page.url() !== url)
        throw Error(phase + ' expected exact URL with HTTP 200, got ' + (response?.status() ?? 'no response'));
      await page.waitForTimeout(report.setup.observationMsAfterLoad);
      const m = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const entries = [nav, ...performance.getEntriesByType('resource').filter(
          e => e.name.startsWith(location.origin + '/'))];
        return {...window.__burgerLab, ttfb:nav.responseStart-nav.requestStart,
          fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          load:nav.loadEventEnd, resourcesIncludingPage:entries.length,
          transferBytes:entries.reduce((n, e) => n + e.transferSize,0),
          overflowPx:Math.max(0, document.documentElement.scrollWidth - innerWidth)};
      });
      report.timings.push({path:new URL(url).pathname, profile, phase, status:response.status(),
        ttfbMs:rnd(m.ttfb), fcpMs:rnd(m.fcp), lcpMs:rnd(m.lcp), loadMs:rnd(m.load),
        cls:rnd(m.cls,5), maxLongTaskMs:rnd(m.longest), transferBytes:m.transferBytes,
        resourcesIncludingPage:m.resourcesIncludingPage, overflowPx:m.overflowPx, exceptions});
      if (exceptions || m.overflowPx || m.fcp == null)
        error([url,profile,phase].join(' '), 'Page errors, horizontal overflow or missing FCP. See timing row.');
    }
  } finally { await context.close(); }
}

async function audit(port, url, device) {
  const mobile = device === 'mobile';
  const options = {port, output:'json', logLevel:'error', onlyCategories:categories};
  if (mobile) Object.assign(options, {
    formFactor:'mobile', throttling:{rttMs:150, throughputKbps:1600, cpuSlowdownMultiplier:6}
  });
  const result = await lighthouse(url, options, mobile ? undefined : desktopConfig);
  const lhr = result?.lhr;
  if (!lhr || lhr.runtimeError || lhr.mainDocumentUrl !== url)
    throw Error(lhr?.runtimeError?.message || 'Missing report or unexpected final Lighthouse URL');
  const scores = {};
  for (const category of categories) {
    const score = lhr.categories[category]?.score;
    if (!Number.isFinite(score)) throw Error('Missing Lighthouse score for ' + category);
    scores[category] = Math.round(score*100);
  }
  report.lighthouseVersion = lhr.lighthouseVersion;
  const metric = key => lhr.audits[key]?.numericValue;
  const failed = [...new Set(categories.flatMap(c => lhr.categories[c].auditRefs
    .filter(r => r.weight > 0 && lhr.audits[r.id]?.score === 0).map(r => r.id)))];
  report.lighthouse.push({path:new URL(url).pathname, device, scores,
    lcpMs:rnd(metric('largest-contentful-paint')), cls:rnd(metric('cumulative-layout-shift'),5),
    tbtMs:rnd(metric('total-blocking-time')), failed, details:failed.map(id=>({id,detail:lhr.audits[id].details?.items?.slice(0,3),explanation:lhr.audits[id].explanation})), warnings:lhr.runWarnings});
}

try {
  const executablePath = chromium.executablePath();
  const browser = await chromium.launch({executablePath, headless:true, args:flags});
  try {
    report.chromium = browser.version();
    for (const url of targets) for (const [name, settings] of Object.entries(profiles)) {
      console.error('timings', name, url);
      try { await timings(browser,url,name,settings); }
      catch (e) { error('timings ' + name + ' ' + url, e); }
    }
  } finally { await browser.close(); }
  const chrome = await launch({chromePath:executablePath, chromeFlags:[
    '--headless', ...flags, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])
  ]});
  try {
    for (const url of targets) for (const device of ['mobile','desktop']) {
      console.error('lighthouse', device, url);
      try { await audit(chrome.port,url,device); }
      catch (e) { error('lighthouse ' + device + ' ' + url,e); }
    }
  } finally { await chrome.kill(); }
} catch (e) { error('runner',e); }
finally {
  deny.close();
  deny.closeAllConnections();
  report.finishedAt = new Date().toISOString();
  console.log(JSON.stringify(report, null, 2));
}
