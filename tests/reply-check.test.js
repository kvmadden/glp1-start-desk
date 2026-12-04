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
  it.each(['Fax', 'Electronic'])('recognizes the exact historic signed dose only during %s restore', channel => {
    const origin = newEntry(patient, day, faxTime, channel);
    const current = electronicEvidence(patient, origin, 'current');
    const historic = { ...current, messageId: 'demo-inbox/G-301/current' };
    const check = { result: 'current', source: 'electronic', checkedAt: checkTime, staffId: 'RPh-12', message: historic };
    const restore = message => readHandoff({ ...origin, checks: [{ ...check, message }] }, patient, day).checks;
    expect(current.messageId).not.toBe(historic.messageId);
    expect(restore(historic)).toEqual([check]);
    expect(addReplyCheck(origin, 'current', checkTime, 'electronic', historic, patient)).toBe(origin);
    expect(restore({ ...historic, manual: !historic.manual })).toEqual([]);
    expect(restore({ ...historic, messageId: 'demo-inbox/G-301/next' })).toEqual([]);
    expect(restore({ ...current, messageId: 'demo-inbox/G-301/current/v3' })).toEqual([]);
    expect(restore({ ...historic, quantity: 4 })).toEqual([]);
    expect(restore({ ...current, route: 'oral' })).toEqual([]);
    expect(restore(current)).toEqual([{ ...check, message: current }]);
    const outcome = message => replyOutcome(patient, { ...origin, checks: [{ ...check, message }] });
    expect(outcome(historic)).toMatchObject({ fullOrderReviewed: false, next: expect.stringMatching(/verify the full prescription/i) });
    expect(outcome(current).fullOrderReviewed).toBe(true);
    expect(outcome({ ...current, manual: !current.manual }).fullOrderReviewed).toBe(false);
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
  it.each(['fax', 'historic'])('adds a separate verified prescription to a %s dose decision, or holds a conflicting strength', firstSource => {
    const origin = newEntry(patient, day, faxTime, 'Electronic');
    const first = firstSource === 'fax'
      ? addReplyCheck(origin, 'current', checkTime, 'fax', faxEvidence('current').sha256)
      : readHandoff({ ...origin, checks: [{ result: 'current', checkedAt: checkTime, staffId: 'RPh-12', source: 'electronic', message: { messageId: 'demo-inbox/G-301/current', requestId: origin.eventId, manual: false } }] }, patient, day);
    const independent = electronicEvidence(patient, first, 'current');
    expect(independent).toMatchObject({ manual: true, requestId: null });
    const completed = addReplyCheck(first, 'current', checkTime, 'electronic', independent, patient);
    expect(completed.checks).toHaveLength(2);
    expect(completed.checks[0]).toEqual(first.checks[0]);
    expect(replyOutcome(patient, readHandoff(completed, patient, day)).fullOrderReviewed).toBe(true);
    expect(addReplyCheck(completed, 'callback', checkTime)).toBe(completed);
    expect(addReplyCheck(first, 'next', checkTime, 'electronic', electronicEvidence(patient, first, 'next'), patient)).toBe(first);
    const conflict = addReplyCheck(first, 'dose-conflict', checkTime, 'electronic', electronicEvidence(patient, first, 'dose-conflict'), patient);
    expect(conflict.checks).toHaveLength(2);
    expect(conflict.checks[1].message.messageId).toMatch(/next/);
    const held = readHandoff(conflict, patient, day);
    expect(replyOutcome(patient, held)).toMatchObject({ complete: false, id: 'dose-conflict', source: expect.stringMatching(/0\.25 mg.*0\.5 mg/) });
    expect(addReplyCheck(held, 'current', checkTime, 'electronic', independent, patient)).toBe(held);
    expect(addReplyCheck(held, 'awaiting-order', checkTime, 'phone')).toBe(held);
    const contacted = addReplyCheck(held, 'awaiting-clarification', checkTime, 'phone');
    expect(contacted.checks.at(-1)).toMatchObject({ source: 'phone', result: 'awaiting-clarification' });
    expect(replyOutcome(patient, readHandoff(contacted, patient, day))).toMatchObject({ complete: false, id: 'dose-conflict', next: expect.stringMatching(/hold/i) });
    expect(addReplyCheck(contacted, 'dose-conflict', checkTime, 'electronic', held.checks.at(-1).message, patient)).toBe(contacted);
  });

  it.each(['Fax', 'Electronic'])('records an empty electronic inbox as staff observation after %s', channel => {
    const origin = newEntry(patient, day, faxTime, channel);
    const observed = addReplyCheck(origin, 'missing', checkTime, 'inbox-check');
    expect(observed.checks).toEqual([{ result: 'missing', checkedAt: checkTime, staffId: 'RPh-12', source: 'inbox-check' }]);
    expect(electronicEvidence(patient, origin, 'missing')).toBeNull();
    expect(replyOutcome(patient, observed)).toMatchObject({ complete: false, label: 'No electronic reply found' });
    expect(readHandoff(observed, patient, day)).toEqual(observed);
    expect(addReplyCheck(observed, 'next', checkTime, 'inbox-check')).toBe(observed);
    expect(addReplyCheck(observed, 'missing', checkTime, 'inbox-check')).toBe(observed);
    const resolved = addReplyCheck(observed, 'current', checkTime, 'fax', faxEvidence('current').sha256);
    expect(replyOutcome(patient, readHandoff(resolved, patient, day)).complete).toBe(true);
  });

  it('keeps the denied electronic request closed while recording clinic calls and a later verified fax', () => {
    const origin = newEntry(patient, day, faxTime, 'Electronic');
    expect(addReplyCheck(origin, 'unreached', checkTime, 'phone')).toBe(origin);
    const denial = addReplyCheck(origin, 'denied', checkTime, 'electronic', electronicEvidence(patient, origin, 'denied'), patient);
    const first = addReplyCheck(denial, 'unreached', checkTime, 'phone');
    const second = addReplyCheck(first, 'awaiting-order', checkTime, 'phone');
    expect(replyOutcome(patient, first)).toMatchObject({ complete: false, id: 'unreached' });
    expect(replyOutcome(patient, second)).toMatchObject({ complete: false, id: 'awaiting-order' });
    expect(second.checks.at(-1)).toEqual({ source: 'phone', result: 'awaiting-order', checkedAt: checkTime, staffId: 'RPh-12' });
    expect(readHandoff(second, patient, day)).toEqual(second);
    expect(addReplyCheck(second, 'next', checkTime, 'phone')).toBe(second);
    expect(addReplyCheck(second, 'next', checkTime, 'electronic', electronicEvidence(patient, origin, 'next'), patient)).toBe(second);
    const separateEvidence = electronicEvidence(patient, second, 'next');
    expect(separateEvidence).toMatchObject({ manual: true, requestId: null, messageId: 'demo-inbox/G-301/next/separate/v2' });
    const separateOrder = addReplyCheck(second, 'next', checkTime, 'electronic', separateEvidence, patient);
    expect(replyOutcome(patient, readHandoff(separateOrder, patient, day))).toMatchObject({ id: 'next', fullOrderReviewed: true });
    expect(addReplyCheck(separateOrder, 'current', checkTime, 'electronic', electronicEvidence(patient, separateOrder, 'current'), patient)).toBe(separateOrder);
    expect(addReplyCheck(second, 'current', checkTime, 'fax')).toBe(second);
    const signed = addReplyCheck(second, 'current', checkTime, 'fax', faxEvidence('current').sha256);
    const reopened = readHandoff(signed, patient, day);
    expect(reopened.checks.map(c => c.result)).toEqual(['denied', 'unreached', 'awaiting-order', 'current']);
    expect(replyOutcome(patient, reopened).complete).toBe(true);
    expect(addReplyCheck(reopened, 'unreached', checkTime, 'phone')).toBe(reopened);
  });
  it.each([false, true])('accepts a separate prescription after denial with an unsuccessful call recorded: %s', attempted => {
    const origin = newEntry(patient, day, faxTime, 'Electronic');
    const denialEvidence = electronicEvidence(patient, origin, 'denied');
    const denied = addReplyCheck(origin, 'denied', checkTime, 'electronic', denialEvidence, patient);
    const before = attempted ? addReplyCheck(denied, 'unreached', checkTime, 'phone') : denied;
    const linked = electronicEvidence(patient, origin, 'next');
    expect(addReplyCheck(before, 'next', checkTime, 'electronic', linked, patient)).toBe(before);
    expect(addReplyCheck(before, 'denied', checkTime, 'electronic', denialEvidence, patient)).toBe(before);
    const separate = electronicEvidence(patient, before, 'next');
    expect(separate).toEqual({ messageId: 'demo-inbox/G-301/next/separate/v2', requestId: null, manual: true });
    const complete = addReplyCheck(before, 'next', checkTime, 'electronic', separate, patient);
    expect(complete.checks.slice(0, -1)).toEqual(before.checks);
    const reopened = readHandoff(complete, patient, day);
    expect(reopened).toEqual(complete);
    expect(replyOutcome(patient, reopened).fullOrderReviewed).toBe(true);
    expect(addReplyCheck(reopened, 'next', checkTime, 'electronic', separate, patient)).toBe(reopened);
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

  it.each(['missing', 'callback', 'unsigned', 'ambiguous'])('documents a clinic call on a %s fax and reopens the right priority', result => {
    const original = addReplyCheck(fax, result, checkTime, 'fax', faxEvidence(result)?.sha256);
    const call = result === 'ambiguous' ? 'awaiting-clarification' : 'awaiting-order';
    const saved = addReplyCheck(original, call, checkTime, 'phone');
    expect(saved.checks.at(-1)).toMatchObject({ source: 'phone', result: call, staffId: 'RPh-12' });
    expect(readHandoff(saved, patient, day)).toEqual(saved);
    expect(replyOutcome(patient, saved).id).toBe(result === 'ambiguous' ? 'ambiguous' : 'awaiting-order');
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
