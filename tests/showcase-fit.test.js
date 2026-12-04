// One-screen pages must fit with no scrolling at 1440 by 900 and 390 by 844: the showcase,
// Dana's refill request before and after the fax is marked sent, and the landing's first screen.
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
const SIZES = [[1440, 900], [390, 844]];

// Bottom edge of each named element, plus the page's own size.
const measure = (selectors) => ({
  page: document.documentElement.scrollHeight,
  wide: document.documentElement.scrollWidth,
  bottoms: Object.fromEntries(selectors.map((s) => [s, Math.max(-1, ...[...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect().bottom))])),
});

describe.skipIf(!pw)('one-screen pages fit without scrolling', () => {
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

  async function open(path, width, height) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(base + path);
    await page.evaluate(() => document.fonts.ready);
    return page;
  }
  function expectFits(m, width, height) {
    expect(m.page).toBeLessThanOrEqual(height);
    expect(m.wide).toBeLessThanOrEqual(width);
    for (const [selector, bottom] of Object.entries(m.bottoms)) {
      expect(bottom, `${selector} is on the page`).toBeGreaterThan(0);
      expect(bottom, `${selector} ends above the fold`).toBeLessThanOrEqual(height);
    }
  }

  for (const [width, height] of [[430, 932], [390, 844]]) {
    it(`puts the refill request before the study on a ${width}px phone`, async () => {
      const page = await open('', width, height);
      const request = page.getByRole('link', { name: 'Open Dana’s refill request' });
      const chart = page.locator('.a-lead .a-fig');
      const actionBox = await request.boundingBox();
      const chartBox = await chart.boundingBox();
      expect(actionBox.y + actionBox.height).toBeLessThanOrEqual(chartBox.y);
      await request.click();
      await page.getByRole('button', { name: 'Mark fax as sent' }).waitFor();
      await page.close();
    }, 30000);
  }

  for (const [width, height] of [...SIZES, [1600, 1000]]) {
    it(`showcase fits ${width} by ${height}`, async () => {
      const page = await open('?showcase=1', width, height);
      await page.waitForSelector('html[data-showcase-ready]', { timeout: 20000 });
      const m = await page.evaluate(measure, ['.a-stage-col', '.a-showcase .a-fax', '.a-showcase [role="status"]']);
      await page.close();
      expectFits(m, width, height);
    }, 30000);
  }

  for (const [width, height] of SIZES) {
    it(`Dana's request fits ${width} by ${height}, before and after the fax is sent`, async () => {
      const page = await open('#/desk?p=G-301', width, height);
      await page.waitForSelector('.a-dana .a-fax');
      const before = await page.evaluate(measure, ['.a-dana .a-fax', '.a-dana .a-btn', '.statement-link']);
      await page.getByRole('button', { name: 'Mark fax as sent' }).click();
      await page.waitForSelector('.a-dana .a-handoff');
      const after = await page.evaluate(measure, ['.a-dana .a-fax', '.a-dana .a-handoff [role="status"]', '.statement-link']);
      await page.close();
      expectFits(before, width, height);
      expectFits(after, width, height);
    }, 30000);

    it(`landing's first screen keeps its question, chart and action above the fold at ${width} by ${height}`, async () => {
      const page = await open('', width, height);
      await page.waitForSelector('.a-lead .a-reasons');
      const m = await page.evaluate(measure, ['.a-lead h1', '.a-lead .a-reasons', '.a-lead .a-btn', '.a-lead .a-study-source a']);
      await page.close();
      expect(m.wide).toBeLessThanOrEqual(width);
      for (const [selector, bottom] of Object.entries(m.bottoms)) {
        expect(bottom, `${selector} is on the page`).toBeGreaterThan(0);
        expect(bottom, `${selector} ends above the fold`).toBeLessThanOrEqual(height);
      }
    }, 30000);
  }
});
