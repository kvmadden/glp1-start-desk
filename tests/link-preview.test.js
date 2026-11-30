import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const meta = (name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];

describe('the link preview served before the app loads', () => {
  it('shares the root identity and describes the synthetic work list', () => {
    expect(new URL(canonical).hash).toBe('');
    expect(meta('og:url')).toBe(canonical);
    expect(meta('og:title')).toBe(html.match(/<title>([^<]+)<\/title>/)?.[1]);
    expect(meta('twitter:title')).toBe(meta('og:title'));
    expect(meta('description')).toMatch(/synthetic cases/);
    expect(meta('twitter:description')).toBe(meta('description'));
    expect(meta('og:description')).toBe(meta('description'));
  });

  it('serves the same descriptive PNG for Open Graph and large Twitter cards', () => {
    const asset = new URL(meta('og:image'));
    expect(asset.origin).toBe(new URL(canonical).origin);
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(meta('twitter:image')).toBe(asset.href);
    expect(meta('og:image:alt')).toMatch(/synthetic patients/);
    expect(meta('twitter:image:alt')).toBe(meta('og:image:alt'));
    const png = readFileSync(new URL(`../public${asset.pathname}`, import.meta.url));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  });
});
