// The ?showcase=1 screen shows Dana's prescriber fax beside the next shift's check.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import data from '../src/data/desk.json';
import Showcase, { showcaseRequested, showcaseEntry } from '../src/ui/Showcase.jsx';

const dana = data.patients['G-301'];
const flat = (s) => s.replace(/\s+/g, ' ');
const text = (html) => flat(html.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&'));

describe('showcase screen', () => {
  const html = renderToStaticMarkup(React.createElement(Showcase, { data }));
  const page = text(html);

  it('shows the fax to Dana’s prescriber with the dose question', () => {
    expect(html).toContain('class="a-fax"');
    expect(page).toContain(`${dana.prescriber.name}, ${dana.prescriber.practice}`);
    expect(page).toContain(flat(dana.analysis.action.ask));
    expect(page).toContain('Ask Dana’s prescriber which dose to fill');
  });

  it('shows the next-shift check on the reply and the next fill', () => {
    const entry = showcaseEntry(data);
    expect(page).toContain('Next shift');
    expect(page).toContain('Prescriber fax logged.');
    expect(page).toMatch(/checks for a reply by Nov 25, before the estimated Nov 26 runout/);
    expect(html).toMatch(/<details class="a-method" open="">/);
    for (const check of ['Reply and order', 'Plan approval', 'Dispensing', 'Pickup']) expect(page).toContain(check);
    expect(entry.caseId).toBe('G-301');
    expect(entry.question).toBe(dana.analysis.action.ask);
    expect(page).not.toContain('Question sent');
    expect(page).toContain('Nov 24, 2026, 1:20 PM Eastern time.');
  });

  it('opens from the query string or a hash route, and only then', () => {
    expect(showcaseRequested('?showcase=1', '')).toBe(true);
    expect(showcaseRequested('?showcase=1', '#/desk')).toBe(true);
    expect(showcaseRequested('', '#/desk?showcase=1')).toBe(true);
    expect(showcaseRequested('', '#/?showcase=1')).toBe(true);
    expect(showcaseRequested('', '#/desk?p=G-301')).toBe(false);
    expect(showcaseRequested('?showcase=0', '')).toBe(false);
    expect(showcaseRequested('', '')).toBe(false);
  });
});
