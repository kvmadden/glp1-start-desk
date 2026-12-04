// Normalized, fictional records. A connected implementation would need a vendor adapter.
import { PRODUCTS } from '../engine/labels.js';
import { dateLabel } from './format.js';

export function electronicMessages(p, entry) {
  const patientFields = { caseId: p.id, prescriberId: p.prescriber.id, medication: p.product };
  const electronic = entry.channel === 'Electronic';
  const correlation = electronic ? { requestId: entry.eventId } : {};
  const reply = (id, label, messageType, fields) => ({
    id, label,
    message: { messageId: `demo-inbox/${p.id}/${id}`, messageType, ...correlation, ...fields },
  });
  const orderFields = strength => ({ ...patientFields, signed: true, strength, unit: 'mg', frequency: 'weekly' });
  const order = (id, strength) => reply(id, `NewRx · ${strength} mg`, 'NewRx', orderFields(strength));
  return [
    ...(electronic ? [reply('ack', 'Delivery acknowledgement', 'Acknowledgement', {})] : []),
    order('next', p.analysis.next),
    order('current', p.analysis.current),
    ...(electronic ? [reply('denied', 'Request denied', 'NewRxRequestDenied', patientFields)] : []),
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
  if (message.requestId !== undefined && (entry.channel !== 'Electronic' || message.requestId !== entry.eventId)) return mismatch;
  if (message.messageType === 'Acknowledgement') {
    if (message.requestId !== entry.eventId || (message.caseId !== undefined && message.caseId !== p.id)) return mismatch;
    return { result: 'ack', duplicate: false };
  }
  if (message.caseId !== p.id || message.prescriberId !== p.prescriber.id || message.medication !== p.product) return mismatch;
  if (message.messageType === 'NewRxRequestDenied' && message.requestId === entry.eventId) {
    return { result: 'denied', duplicate: false };
  }
  if (message.messageType !== 'NewRx' || message.signed !== true || message.unit !== 'mg' || message.frequency !== 'weekly') return mismatch;
  if (!Number.isFinite(message.strength) || message.strength <= 0) return mismatch;
  const dose = message.strength === p.analysis.next ? 'next' : message.strength === p.analysis.current ? 'current' : null;
  if (!dose) return mismatch;
  if (message.requestId === undefined && !confirmed) return { result: null, duplicate: false, needsConfirmation: true };
  return { result: dose, duplicate: false };
}

export function electronicEvidence(p, entry, result) {
  const message = electronicMessages(p, entry).find(item => item.id === result)?.message;
  if (!message) return null;
  const manual = !message.requestId && (result === 'next' || result === 'current');
  return { messageId: message.messageId, requestId: message.requestId ?? null, manual };
}

export function electronicReply(p, entry, result) {
  const drug = PRODUCTS[p.product].brand;
  const practice = p.prescriber.practice;
  const before = `before the estimated ${dateLabel(entry.runoutDay)} runout`;
  const base = { id: result, complete: false };
  if (result === 'next' || result === 'current') {
    const label = `Signed order for ${p.analysis[result]} mg`;
    return {
      ...base, complete: true, title: 'Dana’s signed order is on file', label, row: label,
      source: `The matching NewRx records ${p.prescriber.name}’s signed order for ${drug} ${p.analysis[result]} mg weekly.`,
      next: 'Check the dispensing record for the next fill. Pickup still needs its own record.',
    };
  }
  if (result === 'missing') return {
    ...base, title: 'Dana is still awaiting a reply', label: 'No electronic reply found', row: 'Check the prescription inbox',
    source: 'The prescription inbox has no matching order for Dana.',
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
