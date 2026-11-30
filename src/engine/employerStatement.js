// Fictional November records for the employer exhibit, separate from the pharmacy's practice charts.
import { BILLED_MONTHS, TARGET } from './employerCase.js';

export const PERIOD = 'November 2026';

// One row per member on the monthly eligibility roster. A null month means no enrollment.
const roster = {
  A: { eligible: true, month: 1 }, B: { eligible: true, month: 1 }, C: { eligible: true, month: 1 },
  D: { eligible: true, month: 2 }, E: { eligible: true, month: 2 }, F: { eligible: true, month: 3 },
  G: { eligible: true, month: 4 }, H: { eligible: true, month: null },
};

// This month's extract groups pharmacy entries by request. A second fax has its own event ID.
const issues = [
  { awaitingReply: true, contacts: [{ id: 'F01', kind: 'fax' }, { id: 'F02', kind: 'fax' }] },
  { awaitingReply: false, contacts: [{ id: 'C01', kind: 'call' }] },
  { awaitingReply: true, contacts: [{ id: 'F03', kind: 'fax' }] },
  { awaitingReply: false, contacts: [{ id: 'C02', kind: 'call' }, { id: 'F04', kind: 'fax' }] },
  { awaitingReply: false, contacts: [{ id: 'C03', kind: 'call' }, { id: 'C04', kind: 'call' }] },
  { awaitingReply: false, contacts: [{ id: 'F05', kind: 'fax' }] },
];

export function summarizeStatement(members = roster, work = issues) {
  const months = Array(BILLED_MONTHS).fill(0);
  const entries = Object.values(members);
  let unenrolled = 0;
  let pastCap = 0;
  let ineligible = 0;
  for (const { eligible, month } of entries) {
    if (!eligible) ineligible++;
    else if (!Number.isInteger(month) || month < 1) unenrolled++;
    else if (month > BILLED_MONTHS) pastCap++;
    else months[month - 1]++;
  }
  const units = months.reduce((sum, n) => sum + n, 0);
  const events = new Map();
  for (const issue of work) {
    for (const contact of issue.contacts) events.set(contact.id, contact.kind);
  }
  const kinds = [...events.values()];
  return {
    rosterSize: entries.length, unenrolled, pastCap, ineligible,
    months, units, fee: units * TARGET, totalContacts: kinds.length,
    faxes: kinds.filter(kind => kind === 'fax').length,
    calls: kinds.filter(kind => kind === 'call').length,
    awaitingReply: work.filter(issue => issue.awaitingReply).length,
  };
}
