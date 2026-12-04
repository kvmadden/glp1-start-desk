import { useRef, useState } from 'react';
import { faxEvidence } from './faxEvidence.js';
import { electronicEvidence, electronicReply } from './electronicRequest.js';
import { dateLabel } from './format.js';
import { deskStorageKey } from './deskStorage.js';

export const DANA_ID = 'G-301';
export const STAFF = 'RPh-07';

export function newEntry(patient, day, enteredAt, channel = 'Fax') {
  return {
    eventId: [patient.id, day, channel === 'Electronic' ? 'prescriber-electronic' : 'prescriber-fax'].join('/'),
    caseId: patient.id,
    encounterDate: day,
    enteredAt,
    role: 'Pharmacist',
    staffId: STAFF,
    channel,
    recipient: [patient.prescriber.name, patient.prescriber.practice].join(', '),
    question: patient.analysis.action.ask,
    checkDay: Math.max(0, patient.analysis.nextFillDay - 1),
    runoutDay: patient.analysis.nextFillDay,
  };
}

export const SHIFT_STAFF = 'RPh-12';

export function replyFiles(p) {
  const { current, next } = p.analysis;
  const prescriber = p.prescriber.name;
  return [
    { id: 'next', label: `Signed order for ${next} mg`, source: `${prescriber} signed the returned order for ${next} mg weekly.`, complete: true },
    { id: 'current', label: `Signed order for ${current} mg`, source: `${prescriber} signed the returned order to continue ${current} mg weekly.`, complete: true },
    { id: 'ambiguous', label: 'Conflicting dose on fax', source: 'The dose line and the prescriber note disagree. The intended strength needs clarification.', complete: false },
    { id: 'callback', label: 'Callback requested', source: `${prescriber} marked “Call me” on the returned fax. No signed order accompanies it.`, complete: false },
    { id: 'missing', label: 'No reply on file', source: 'The incoming fax file has no matching reply or signed order for Dana.', complete: false },
  ];
}

function validTime(value) {
  if (typeof value !== 'string') return false;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) && time.toISOString() === value;
}

const FAX_RESULTS = ['missing', 'callback', 'ambiguous', 'current', 'next'];
const ELECTRONIC_RESULTS = ['mismatch', 'denied', 'ack', 'current', 'next'];

export function addReplyCheck(entry, result, checkedAt, source = 'fax', evidence, patient) {
  if (!entry || !validTime(checkedAt)) return entry;
  const allowed = source === 'electronic' ? ELECTRONIC_RESULTS : source === 'fax' ? FAX_RESULTS : [];
  if (!allowed.includes(result)) return entry;
  const page = source === 'fax' && faxEvidence(result);
  if (page && evidence !== page.sha256) return entry;
  let message;
  if (source === 'electronic') {
    message = patient && electronicEvidence(patient, entry, result);
    if (!message || !evidence || Object.keys(message).some(key => message[key] !== evidence[key])) return entry;
  }
  if (source === 'electronic' && entry.channel === 'Fax' && ['ack', 'denied'].includes(result)) return entry;
  const checks = entry.checks || [];
  const active = activeReplyCheck(entry);
  if (active && ['current', 'next', 'denied'].includes(active.result)) return entry;
  if (source === 'electronic' && checks.some(check => check.result === 'denied')) return entry;
  if (checks.some(check => check.result === result && check.source === source)) return entry;
  return { ...entry, checks: [...checks, { result, checkedAt, staffId: SHIFT_STAFF, source, ...(page ? { pageSha: page.sha256 } : {}), ...(message ? { message } : {}) }] };
}

// Rebuild saved records from this fixture, including fax-only entries from earlier releases.
export function readHandoff(saved, patient, day) {
  if (!saved || !validTime(saved.enteredAt)) return null;
  const fax = newEntry(patient, day, saved.enteredAt, saved.channel === 'Electronic' ? 'Electronic' : 'Fax');
  if (!Object.keys(fax).every(field => saved[field] === fax[field])) return null;
  let entry = { ...fax, checks: [] };
  for (const check of Array.isArray(saved.checks) ? saved.checks : []) {
    if (check?.staffId !== SHIFT_STAFF) break;
    const next = addReplyCheck(entry, check.result, check.checkedAt, check.source ?? 'fax', check.source === 'electronic' ? check.message : check.pageSha, patient);
    if (next === entry) break;
    entry = next;
  }
  return entry;
}

// A callback or a declined electronic request supplies no signed strength to resolve a conflicting fax.
const priority = { missing: 0, ack: 0, mismatch: 1, callback: 2, denied: 3, ambiguous: 4, next: 5, current: 5 };

export function activeReplyCheck(entry) {
  return entry?.checks?.reduce((active, check) =>
    !active || priority[check.result] >= priority[active.result] ? check : active, null);
}

export function replyOutcome(p, entry) {
  const check = activeReplyCheck(entry);
  if (check?.source === 'electronic') return electronicReply(p, entry, check.result);
  const result = check?.result;
  const file = replyFiles(p).find(f => f.id === result);
  if (!file) return null;
  if (file.complete) return { ...file, title: 'Dana’s signed order is on file', row: file.label, next: 'Check the dispensing record for the next fill. Pickup still needs its own record.' };
  if (result === 'ambiguous') return { ...file, title: 'Dana’s fax needs clarification', row: 'Clarify the dose with the prescriber', next: `Call ${p.prescriber.practice} to reconcile the conflicting dose before the estimated ${dateLabel(entry.runoutDay)} runout.` };
  if (result === 'callback') return { ...file, title: 'Dana’s prescriber requested a call', row: 'Return the prescriber’s call', next: `Call ${p.prescriber.practice} to clarify the order before the estimated ${dateLabel(entry.runoutDay)} runout.` };
  return { ...file, title: 'Dana is still awaiting a reply', row: 'Follow up with the prescriber', next: `Follow up with ${p.prescriber.practice} before the estimated ${dateLabel(entry.runoutDay)} runout.` };
}

export function useDanaHandoff(data) {
  const patient = data.patients[DANA_ID];
  const day = data.store.today;
  const key = deskStorageKey('glp1:fax-handoff:v1:' + patient.id + ':' + day);
  const [entry, setEntry] = useState(() => {
    try {
      return readHandoff(JSON.parse(window.sessionStorage.getItem(key)), patient, day);
    } catch {
      return null;
    }
  });
  const current = useRef(entry);
  const [savedInTab, setSavedInTab] = useState(Boolean(entry));
  function save(updated) {
    if (updated === current.current) return;
    current.current = updated;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(updated));
      setSavedInTab(true);
    } catch {
      setSavedInTab(false);
    }
    setEntry(updated);
  }
  function start(channel) {
    if (!current.current) save({ ...newEntry(patient, day, new Date().toISOString(), channel), checks: [] });
  }
  function check(result, source, evidence) {
    save(addReplyCheck(current.current, result, new Date().toISOString(), source, evidence, patient));
  }
  return { entry, record: () => start('Fax'), recordElectronic: () => start('Electronic'), check, savedInTab };
}
