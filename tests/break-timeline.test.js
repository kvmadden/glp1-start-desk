import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Insight from '../src/ui/Insight.jsx';
import { breakOf } from '../src/engine/desk.js';

const state = (type, nextFillDay, by = 0) => ({ nextFillDay, action: { type, kind: 'call', by, title: 'Follow up' } });

describe('the next-break timeline', () => {
  it('uses the day supply runs out, and today for an urgent clinical call or an existing gap', () => {
    expect(breakOf(state('refill', 2))).toEqual({ key: 'gap', day: 2 });
    expect(breakOf(state('restart', -7))).toEqual({ key: 'gap', day: 0 });
    expect(breakOf(state('other-drug', 20))).toEqual({ key: 'effects', day: 0 });
  });

  it('shows the plotted denominator and puts later dates at different positions', () => {
    const patients = [state('stock', 20), state('stock', 21), state('checkin', 25)]
      .map((analysis, i) => ({ id: String(i), name: 'Synthetic person', analysis }));
    const data = { order: patients.map(p => p.id), patients: Object.fromEntries(patients.map(p => [p.id, p])) };
    const html = renderToStaticMarkup(React.createElement(Insight, { data, go: () => {} }));
    const strip = html.match(/<svg[^>]*class="a-strip".*?<\/svg>/s)[0];
    expect(html).toContain('2 of 3 synthetic patients have a follow-up on this timeline');
    expect(strip).toContain('next 21 days');
    const xs = [...strip.matchAll(/class="a-dot still supply" cx="([^"]+)"/g)].map(m => Number(m[1]));
    expect(xs).toHaveLength(2);
    expect(xs[1]).toBeGreaterThan(xs[0]);
    expect(html).toContain('1 patient has no follow-up plotted');
  });
});
