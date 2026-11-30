import { expect, it } from 'vitest';
import { summarizeStatement } from '../src/engine/employerStatement.js';

it('reconciles the November statement from its roster and contact log', () => {
  expect(summarizeStatement()).toEqual({
    rosterSize: 8, unenrolled: 1, pastCap: 1, ineligible: 0,
    months: [3, 2, 1], units: 6, fee: 180,
    totalContacts: 9, faxes: 5, calls: 4, awaitingReply: 2,
  });
});

it('counts repeat contacts as work and bills only eligible enrolled months within the cap', () => {
  const roster = {
    current: { eligible: true, month: 3 }, expired: { eligible: true, month: 4 },
    declined: { eligible: true, month: null }, ineligible: { eligible: false, month: 2 },
  };
  const original = { id: 'E01', kind: 'fax' };
  const repeat = { id: 'E02', kind: 'fax' };
  const issues = [{ awaitingReply: true, contacts: [original, repeat, original] }];
  const statement = summarizeStatement(roster, issues);
  expect(statement).toMatchObject({ rosterSize: 4, unenrolled: 1, pastCap: 1, ineligible: 1,
    months: [0, 0, 1], units: 1, fee: 30, totalContacts: 2, awaitingReply: 1 });
  expect(summarizeStatement(roster, [])).toMatchObject({ units: 1, fee: 30, totalContacts: 0 });
  expect(summarizeStatement({}, [])).toMatchObject({ units: 0, fee: 0, awaitingReply: 0 });
});
