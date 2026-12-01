// The showcase must fit its screen with no scrolling at 1440 by 900 and 390 by 844.
// Needs Playwright with Chromium. Point PLAYWRIGHT_PATH at a playwright install if the repo has none.
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const id of [process.env.PLAYWRIGHT_PATH, 'playwright'].filter(Boolean)) {
    try { return require(id); } catch { /* try the next one */ }
  }
  return null;
}
const pw = loadPlaywright();
const SIZES = [[1440, 900], [390, 844], [1600, 1000]];

describe.skipIf(!pw)('showcase fits one screen', () => {
  let server;
  let browser;
  let base;
  beforeAll(async () => {
    server = await createServer({ root: new URL('..', import.meta.url).pathname, logLevel: 'silent', server: { port: 0 } });
    await server.listen();
    base = server.resolvedUrls.local[0];
    browser = await pw.chromium.launch();
  }, 60000);
  afterAll(async () => {
    await browser?.close();
    // A dev server can hold idle sockets open, so do not wait on its close forever.
    await Promise.race([server?.close(), new Promise((done) => setTimeout(done, 5000))]);
  }, 20000);

  for (const [width, height] of SIZES) {
    it(`has no vertical scroll at ${width} by ${height}`, async () => {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`${base}?showcase=1`);
      await page.waitForSelector('html[data-showcase-ready]', { timeout: 20000 });
      const m = await page.evaluate(() => ({
        page: document.documentElement.scrollHeight,
        wide: document.documentElement.scrollWidth,
        cols: [...document.querySelectorAll('.a-showcase-col')].map((c) => c.getBoundingClientRect().bottom),
        fax: document.querySelectorAll('.a-showcase .a-fax').length,
        check: document.querySelector('.a-showcase [role="status"]')?.getBoundingClientRect().bottom ?? Infinity,
      }));
      await page.close();
      expect(m.cols.length).toBe(2);
      expect(m.fax).toBe(1);
      expect(m.page).toBeLessThanOrEqual(height);
      expect(m.wide).toBeLessThanOrEqual(width);
      for (const bottom of m.cols) expect(bottom).toBeLessThanOrEqual(height);
      expect(m.check).toBeLessThanOrEqual(height);
    }, 30000);
  }
});
