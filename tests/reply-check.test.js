import { describe, expect, it } from 'vitest';
import { newEntry, readHandoff, addReplyCheck, replyOutcome } from '../src/ui/danaHandoff.js';
import { electronicEvidence } from '../src/ui/electronicRequest.js';
import { faxEvidence } from '../src/ui/faxEvidence.js';
import { deskStorageKey, hasSeatStorage } from '../src/ui/deskStorage.js';
import data from '../src/data/desk.json';

const patient = data.patients['G-301'];
const day = data.store.today;
const faxTime = '2026-12-04T16:00:00.000Z';
const checkTime = '2026-12-04T16:01:00.000Z';
const fax = newEntry(patient, day, faxTime);

describe('next-shift reply file', () => {
  it('reopens the original fax with its exact attribution and no invented reply', () => {
    const recovered = readHandoff(fax, patient, day);
    expect(recovered).toEqual({ ...fax, checks: [] });
    expect(readHandoff({ ...fax, question: 'unverified' }, patient, day)).toBeNull();
    expect(deskStorageKey('original', '/')).toBe('original');
    expect(deskStorageKey('original', '/demos/glp1-start-desk/index.html')).toBe(deskStorageKey('original', '/demos/glp1-start-desk/'));
    expect(deskStorageKey('original', '/demos/glp1-start-desk/')).not.toBe('original');
  });
  it('upgrades fax-only records inside the admission host storage view', () => {
    const host = {};
    Object.defineProperty(host, 'sessionStorage', { value: Object.create(null), configurable: false });
    expect(deskStorageKey('old', '/demos/glp1-start-desk/', hasSeatStorage(host))).toBe('old');
    expect(hasSeatStorage({ sessionStorage: {} })).toBe(false);
  });
  it('keeps a missing reply open and can attach a later signed current or next dose order', () => {
    for (const choice of ['current', 'next']) {
      const noReply = addReplyCheck(fax, 'missing', checkTime);
      expect(replyOutcome(patient, noReply).complete).toBe(false);
      expect(addReplyCheck(noReply, 'missing', checkTime)).toBe(noReply);
      expect(addReplyCheck(noReply, choice, checkTime)).toBe(noReply);
      const completed = addReplyCheck(noReply, choice, checkTime, 'fax', faxEvidence(choice).sha256);
      expect(completed.checks.map(c => c.result)).toEqual(['missing', choice]);
      expect(replyOutcome(patient, completed).complete).toBe(true);
      expect(addReplyCheck(completed, 'callback', checkTime)).toBe(completed);
      expect(readHandoff(JSON.parse(JSON.stringify(completed)), patient, day)).toEqual(completed);
    }
  });
  it('binds an electronic decision to the reviewed message when restored', () => {
    const origin = newEntry(patient, day, faxTime, 'Electronic');
    const evidence = electronicEvidence(patient, origin, 'next');
    const entry = addReplyCheck(origin, 'next', checkTime, 'electronic', evidence, patient);
    expect(entry.checks[0].message).toEqual(evidence);
    expect(readHandoff(entry, patient, day)).toEqual(entry);
    expect(addReplyCheck(origin, 'next', checkTime, 'electronic', { ...evidence, messageId: 'unrelated' }, patient)).toBe(origin);
    expect(readHandoff({ ...origin, checks: [{ ...entry.checks[0], message: null }] }, patient, day).checks).toEqual([]);
  });
  it('retains a prescriber callback when a transport or unmatched message follows it', () => {
    const origin = newEntry(patient, day, faxTime, 'Electronic');
    const callback = addReplyCheck(origin, 'callback', checkTime);
    let saved = callback;
    for (const result of ['ack', 'mismatch']) {
      saved = addReplyCheck(saved, result, checkTime, 'electronic', electronicEvidence(patient, origin, result), patient);
    }
    expect(saved.checks.map(check => check.result)).toEqual(['callback', 'ack', 'mismatch']);
    expect(replyOutcome(patient, readHandoff(saved, patient, day)).id).toBe('callback');
  });

  it('keeps a dose conflict open when the practice later requests a callback', () => {
    const conflict = addReplyCheck(fax, 'ambiguous', checkTime, 'fax', faxEvidence('ambiguous').sha256);
    const callback = addReplyCheck(conflict, 'callback', checkTime);
    const reopened = readHandoff(callback, patient, day);
    expect(reopened.checks.map(check => check.result)).toEqual(['ambiguous', 'callback']);
    expect(replyOutcome(patient, reopened).id).toBe('ambiguous');
    const signed = addReplyCheck(reopened, 'current', checkTime, 'fax', faxEvidence('current').sha256);
    expect(replyOutcome(patient, signed).id).toBe('current');
  });

  it('can clarify a conflicting fax after the practice declines the electronic request', () => {
    const electronic = newEntry(patient, day, faxTime, 'Electronic');
    const conflict = addReplyCheck(electronic, 'ambiguous', checkTime, 'fax', faxEvidence('ambiguous').sha256);
    const denial = addReplyCheck(conflict, 'denied', checkTime, 'electronic', electronicEvidence(patient, electronic, 'denied'), patient);
    const reopened = readHandoff(denial, patient, day);
    expect(reopened.checks.at(-1).result).toBe('denied');
    expect(replyOutcome(patient, reopened).id).toBe('ambiguous');
    const callback = addReplyCheck(reopened, 'callback', checkTime);
    expect(callback.checks.at(-1).result).toBe('callback');
    expect(addReplyCheck(callback, 'next', checkTime, 'electronic', electronicEvidence(patient, electronic, 'next'), patient)).toBe(callback);
    const signed = addReplyCheck(callback, 'current', checkTime, 'fax', faxEvidence('current').sha256);
    expect(replyOutcome(patient, readHandoff(signed, patient, day)).id).toBe('current');
  });

  it('retains the known fax if a reply record is invalid and declines unknown input', () => {
    expect(addReplyCheck(null, 'next', checkTime)).toBeNull();
    expect(addReplyCheck(fax, 'arbitrary', checkTime)).toBe(fax);
    expect(addReplyCheck(fax, 'next', 'tomorrow')).toBe(fax);
    expect(replyOutcome(patient, addReplyCheck(fax, 'callback', checkTime)).complete).toBe(false);
    expect(readHandoff({ ...fax, checks: [{result:'next', checkedAt:'bad'}] }, patient, day)).toEqual({ ...fax, checks: [] });
  });
});
