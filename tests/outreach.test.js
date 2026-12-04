import { describe, expect, it } from 'vitest';
import data from '../src/data/desk.json';
import { outreachOptions, makeOutreach, restoreOutreach, outreachKey } from '../src/ui/outreach.js';

const at = '2026-11-24T12:45:00.000Z';
const stock = data.patients['G-315'];
const cost = data.patients['G-324'];
const pa = data.patients['G-313'];

describe('fictional work-list outreach', () => {
  it('offers the matching source-specific choices only where the primary action calls for them', () => {
    const covered = data.order.filter(id => outreachOptions(data.patients[id]).length);
    expect(covered.sort()).toEqual(['G-313','G-314','G-315','G-316','G-323','G-324','G-326']);
    expect(outreachOptions(stock)[0].label).toBe('Order placed');
    expect(outreachOptions(cost).map(x => x.id)).toContain('renewal');
    expect(outreachOptions(pa).map(x => x.id)).toContain('faxed');
    expect(outreachOptions(data.patients['G-316']).map(x => x.id)).toContain('eligibility');
  });

  it('keeps failed contacts due and records a later completed outreach with its own next check', () => {
    const pending = makeOutreach(stock, 'unconfirmed', at);
    expect(pending.complete).toBe(false);
    const ordered = makeOutreach(stock, 'ordered', at);
    expect(ordered.complete).toBe(true);
    expect(ordered.next).toMatch(/delivery/i);
    expect(ordered.owner).toBe('Next-shift pharmacist');
    expect(ordered.staff).toBe('RPh-07');
    expect(makeOutreach(cost, 'ordered', at)).toBeNull();
    expect(makeOutreach(stock, 'contact', at)).toBeNull();
  });

  it('reopens only valid entries for the current action and discards arbitrary stored text', () => {
    const receipt = makeOutreach(stock, 'unconfirmed', at);
    const rows = {
      [stock.id]: { ...receipt, label: 'not from the case' },
      [cost.id]: receipt,
      [pa.id]: { id: 'faxed', enteredAt: 'bad', type: 'pa' },
    };
    expect(restoreOutreach(rows, data)).toEqual({ [stock.id]: receipt });
    expect(restoreOutreach(null, data)).toEqual({});
    expect(restoreOutreach([], data)).toEqual({});
  });

  it('keeps ordinary and protected mounts separate and treats equivalent URLs consistently', () => {
    const key = path => outreachKey(data.store.today, path);
    expect(key('/')).not.toBe(key('/demos/glp1-start-desk/'));
    expect(key('/demos/glp1-start-desk/')).toBe(key('/demos/glp1-start-desk/index.html'));
  });

  it('restores ordinary contact marks while excluding the dedicated Dana encounter and untouched cases', () => {
    const ordinary = data.order.map(id => data.patients[id]).find(p => p.analysis.action.kind === 'hold');
    const saved = makeOutreach(ordinary, 'contact', at);
    expect(restoreOutreach({[ordinary.id]: saved},data)[ordinary.id]).toEqual(saved);
    expect(makeOutreach(data.patients['G-301'], 'contact', at)).toBeNull();
    const quiet = data.order.map(id => data.patients[id]).find(p => p.analysis.action.kind === 'none');
    expect(makeOutreach(quiet, 'contact', at)).toBeNull();
  });
});
