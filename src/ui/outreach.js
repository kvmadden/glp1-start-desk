import { DANA_ID, STAFF } from './danaHandoff.js';
import { deskStorageKey } from './deskStorage.js';
import { firstName } from './format.js';

const option = (id, label, next, complete = true) => ({ id, label, next, complete });

export function outreachOptions(p) {
  const { action, next, current } = p.analysis;
  const strength = next ?? current;
  const name = firstName(p.name);
  switch (action.type) {
    case 'stock':
      return [
        option('ordered', 'Order placed', `Verify delivery of ${strength} mg before calling ${name} with a pickup time.`),
        option('unconfirmed', 'Availability unconfirmed', `Check the supplier and nearby pharmacies for ${strength} mg. Call ${name} when a source confirms availability.`, false),
      ];
    case 'cost':
      return [
        option('renewal', 'Check card renewal', `Verify whether the card renews and call ${name} with the confirmed cost.`),
        option('alternative', 'Ask the prescriber about cost', `Contact ${p.prescriber.name} about an option the plan covers at a lower cost.`),
        option('unreached', 'Patient not reached', `Call ${name} again before the savings card expires.`, false),
      ];
    case 'bridge':
      return [
        option('eligibility', 'Eligibility check requested', `Verify eligibility with the plan before quoting ${name} a copay.`),
        option('unreached', 'Patient not reached', `Call ${name} again to discuss the coverage check before the next fill.`, false),
      ];
    case 'pa':
      return [
        option('faxed', 'Update request faxed', `Check the plan response for ${strength} mg before the next fill.`),
        option('unconfirmed', 'Fax transmission unconfirmed', `Verify fax delivery with ${p.prescriber.name} before checking the plan response.`, false),
      ];
    default:
      return [];
  }
}

export function makeOutreach(p, id, enteredAt) {
  if (p.id === DANA_ID || p.analysis.action.kind === 'none') return null;
  const options = outreachOptions(p);
  const action = p.analysis.action;
  const choice = options.length ? options.find(item => item.id === id) :
    id === 'contact' ? { id, label: action.kind === 'fax' ? 'Fax sent' : 'Contact logged', complete: true } : null;
  if (!choice || typeof enteredAt !== 'string') return null;
  const time = new Date(enteredAt);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== enteredAt) return null;
  return { ...choice, caseId: p.id, type: action.type ?? action.kind, enteredAt, staff: STAFF, owner: 'Next-shift pharmacist' };
}

export function restoreOutreach(stored, data) {
  const valid = {};
  for (const id of data.order) {
    const saved = stored?.[id];
    if (!saved || saved.caseId !== id) continue;
    const receipt = makeOutreach(data.patients[id], saved.id, saved.enteredAt);
    if (receipt && receipt.type === saved.type) valid[id] = receipt;
  }
  return valid;
}

export function outreachKey(day, pathname) {
  return deskStorageKey('glp1:work-list:v1:' + day, pathname);
}

export function readOutreach(key, data) {
  try {
    return restoreOutreach(JSON.parse(window.sessionStorage.getItem(key)), data);
  } catch {
    return {};
  }
}
