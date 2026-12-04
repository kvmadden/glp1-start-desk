// Normalized, fictional records. A connected implementation would need a vendor adapter.
import { PRODUCTS } from '../engine/labels.js';
import { dateLabel } from './format.js';

// Dana's two supplied orders use the same single-dose Wegovy injection presentation.
const penPresentation = {
  dosageForm: 'single-dose pen', route: 'subcutaneous', volumeMl: 0.5,
  unit: 'mg', frequency: 'weekly', quantityUnit: 'pens',
};

const penDirections = strength => `Inject ${strength} mg under the skin once weekly.`;
const messageId = (p, id) => `demo-inbox/${p.id}/${id}`;

export function historicOrderId(p, id) {
  return ['next', 'current', 'mismatch'].includes(id) ? messageId(p, id) : null;
}

export function priorDoseDecision(p, entry) {
  return entry?.checks?.find(check => ['next', 'current'].includes(check.result) &&
    (check.source === 'fax' || check.message?.messageId === historicOrderId(p, check.result)));
}

export function hasDeniedRequest(entry) {
  const checks = entry?.checks || [];
  return checks.some(check => check.source === 'electronic' && check.result === 'denied');
}

export function electronicMessages(p, entry) {
  const patientFields = { caseId: p.id, prescriberId: p.prescriber.id, medication: p.product };
  const separate = priorDoseDecision(p, entry) || hasDeniedRequest(entry);
  const electronic = entry.channel === 'Electronic' && !separate;
  const correlation = electronic ? { requestId: entry.eventId } : {};
  const reply = (id, label, messageType, fields) => ({
    id, label,
    message: { messageId: messageId(p, id) + (separate ? '/separate' : '') + (fields.signed ? '/v2' : ''), messageType, ...correlation, ...fields },
  });
  const orderFields = strength => ({
    ...patientFields, ...penPresentation, signed: true, strength, directions: penDirections(strength),
    quantity: 4, refills: 0,
  });
  const order = (id, strength) => reply(id, `NewRx · ${strength} mg`, 'NewRx', orderFields(strength));
  return [
    ...(electronic ? [reply('ack', 'Delivery acknowledgement', 'Acknowledgement', {})] : []),
    order('next', p.analysis.next),
    order('current', p.analysis.current),
    ...(electronic ? [reply('denied', 'Request denied', 'NewRxResponseDenied', patientFields)] : []),
    reply('mismatch', 'NewRx with another request ID', 'NewRx', { ...orderFields(p.analysis.next), requestId: 'different-fictional-request' }),
  ];
}

// Match a single open fictional request. Orders without a request reference must
// still match the case, clinician, product and an explicitly signed weekly strength.
export function matchElectronic(p, entry, message, seenIds = [], confirmed = false) {
  const mismatch = { result: 'mismatch', duplicate: false };
  if (!['Electronic', 'Fax'].includes(entry?.channel) || !entry.eventId || entry.caseId !== p.id || !message ||
      typeof message.messageId !== 'string' || !message.messageId.trim()) return mismatch;
  if (seenIds.includes(message.messageId)) return { result: null, duplicate: true };
  const prior = priorDoseDecision(p, entry);
  if (message.requestId !== undefined && (prior || hasDeniedRequest(entry) || entry.channel !== 'Electronic' || message.requestId !== entry.eventId)) return mismatch;
  if (message.messageType === 'Acknowledgement') {
    if (message.requestId !== entry.eventId || (message.caseId !== undefined && message.caseId !== p.id)) return mismatch;
    return { result: 'ack', duplicate: false };
  }
  if (message.caseId !== p.id || message.prescriberId !== p.prescriber.id || message.medication !== p.product) return mismatch;
  if (message.messageType === 'NewRxResponseDenied' && message.requestId === entry.eventId) {
    return { result: 'denied', duplicate: false };
  }
  if (message.messageType !== 'NewRx' || message.signed !== true) return mismatch;
  if (!Number.isFinite(message.strength) || message.strength <= 0) return mismatch;
  const dose = message.strength === p.analysis.next ? 'next' : message.strength === p.analysis.current ? 'current' : null;
  if (!dose) return mismatch;
  if (Object.entries(penPresentation).some(([field, value]) => message[field] !== value)) return mismatch;
  if (!Number.isSafeInteger(message.quantity) || message.quantity < 1) return mismatch;
  if (!Number.isSafeInteger(message.refills) || message.refills < 0) return mismatch;
  // This desk reviews the supplied fictional instructions. Unrecognized directions need a pharmacist.
  if (message.directions !== penDirections(message.strength)) return mismatch;
  if (message.requestId === undefined && !confirmed) return { result: null, duplicate: false, needsConfirmation: true };
  return { result: prior && prior.result !== dose ? 'dose-conflict' : dose, duplicate: false };
}

export function electronicEvidence(p, entry, result) {
  const prior = priorDoseDecision(p, entry);
  if (result === 'dose-conflict' && !prior) return null;
  const id = result === 'dose-conflict' ? (prior.result === 'current' ? 'next' : 'current') : result;
  const message = electronicMessages(p, entry).find(item => item.id === id)?.message;
  if (!message) return null;
  const manual = !message.requestId && (id === 'next' || id === 'current');
  return { messageId: message.messageId, requestId: message.requestId ?? null, manual };
}

export function electronicReply(p, entry, result) {
  const drug = PRODUCTS[p.product].brand;
  const practice = p.prescriber.practice;
  const before = `before the estimated ${dateLabel(entry.runoutDay)} runout`;
  const base = { id: result, complete: false };
  if (result === 'dose-conflict') {
    const prior = priorDoseDecision(p, entry);
    if (!prior) return null;
    const other = prior.result === 'current' ? 'next' : 'current';
    const lastCall = entry.checks.at(-1);
    const waiting = lastCall.source === 'phone' && lastCall.result === 'awaiting-clarification';
    return {
      ...base, title: 'Dana’s signed doses need clarification', label: 'Signed strengths disagree', row: 'Reconcile the two signed strengths',
      source: `The earlier dose decision records ${p.analysis[prior.result]} mg weekly. The separate NewRx specifies ${p.analysis[other]} mg weekly.`,
      next: waiting ? `Keep the fill on hold. Follow up with ${practice} for dose clarification ${before}.` : `Call ${practice} to confirm the intended strength ${before}. Hold the fill until the prescriber clarifies the dose.`,
    };
  }
  if (result === 'next' || result === 'current') {
    const label = `Signed order for ${p.analysis[result]} mg`;
    return {
      ...base, complete: true, title: 'Dana’s signed order is on file', label, row: label,
      source: `The matching NewRx records ${p.prescriber.name}’s signed order for ${drug} ${p.analysis[result]} mg weekly.`,
      next: 'Verify the full prescription before filling. Check the dated dispensing record for the next fill. Confirm pickup from its own record.',
    };
  }
  if (result === 'missing') return {
    ...base, title: 'Dana is still awaiting a reply', label: 'No electronic reply found', row: 'Check the prescription inbox',
    source: 'The pharmacist checked the prescription inbox and found no matching reply for Dana.',
    next: `Follow up with ${practice} ${before}.`,
  };
  if (result === 'ack') return {
    ...base, title: 'Dana’s request was delivered', label: 'Delivery acknowledged', row: 'Await the signed order',
    source: 'The delivery acknowledgement references the original request. A prescribing decision is still pending.',
    next: `Check the prescription inbox for a signed NewRx ${before}.`,
  };
  if (result === 'denied') return {
    ...base, title: 'Dana’s request was denied', label: 'Request denied', row: 'Clarify the plan with the prescriber',
    source: `${p.prescriber.name} declined the linked request. No new order accompanied the denial.`,
    next: `Contact ${practice} to clarify the plan ${before}.`,
  };
  if (result === 'mismatch') return {
    ...base, title: 'Dana’s reply needs matching', label: 'Unmatched message', row: 'Reconcile the incoming message',
    source: 'The incoming message could not be matched to Dana’s request.',
    next: `Verify the message with ${practice} ${before}. Keep the order off Dana’s record until it matches.`,
  };
  return null;
}
