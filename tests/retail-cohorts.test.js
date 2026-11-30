import { describe, expect, it } from 'vitest';
import data from '../src/data/desk.json';
import { retailView } from '../src/ui/deskState.js';

const patients = data.order.map((id) => data.patients[id]);

describe('retail access cohorts', () => {
  it('reconciles the chart to the full work list and its time filters', () => {
    const all = retailView(patients, 'all', 'all');
    expect(all.visible).toEqual(patients);
    expect(all.barriers).toEqual({ prescription: 9, cost: 3, authorization: 2, stock: 2 });
    expect(all.deadlines).toEqual({ now: 14, soon: 11, later: 1, track: 6 });
    const urgentCost = retailView(patients, 'now', 'cost');
    expect(urgentCost.barriers).toEqual({ prescription: 7, cost: 1, authorization: 2, stock: 0 });
    expect(urgentCost.deadlines).toEqual({ now: 1, soon: 2, later: 0, track: 0 });
    expect(urgentCost.visible.map(p => p.id)).toEqual(['G-324']);
    expect(retailView(patients, 'now', 'stock').visible).toEqual([]);
    expect(retailView(patients, 'soon', 'stock').visible.map(p => p.id)).toEqual(['G-315', 'G-326']);
  });

  it('counts a patient once per issue even when more than one flag is present, without changing care priority', () => {
    const p = { id: 'test', analysis: { priority: 'now', action: { kind: 'hold' }, blockers: [{ key: 'card' }, { key: 'bridge' }, { key: 'stock' }] } };
    const result = retailView([p], 'all', 'cost');
    expect(result.barriers).toEqual({ prescription: 0, cost: 1, authorization: 0, stock: 1 });
    expect(result.visible).toEqual([p]);
    expect(result.visible[0].analysis.action.kind).toBe('hold');
  });
});
