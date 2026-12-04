import React, { useRef, useState } from 'react';
import { electronicEvidence, electronicMessages, electronicReply, matchElectronic } from './electronicRequest.js';
import { SHIFT_STAFF } from './danaHandoff.js';
import { PRODUCTS } from '../engine/labels.js';
import { dateLabel } from './format.js';

function MessageFields({ message, p }) {
  return (
    <dl className="a-chart-notes">
      <div><dt>Message</dt><dd>{message.messageType} · {message.messageId}</dd></div>
      <div><dt>Request reference</dt><dd>{message.requestId || 'No electronic request reference supplied'}</dd></div>
      {message.caseId && <div><dt>Case and prescriber</dt><dd>{message.caseId} · {p.prescriber.name} ({message.prescriberId})</dd></div>}
      {message.medication && <div><dt>Medication</dt><dd>{PRODUCTS[message.medication].brand}</dd></div>}
      {message.signed && <div><dt>Signed order</dt><dd>{message.strength} {message.unit} {message.frequency}</dd></div>}
    </dl>
  );
}

export default function ElectronicRequest({ p, handoff, inboundOnly = false }) {
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const focus = useRef(null);
  const entry = handoff.entry;
  if (!entry && inboundOnly) return null;
  if (!entry) return (
    <div className="a-electronic-start">
      <p>Request a new prescription through the practice’s e-prescribing inbox. This demo simulates a practice that accepts NewRxRequest.</p>
      <button className="a-btn" type="button" onClick={() => handoff.recordElectronic()}>Record electronic request</button>
    </div>
  );
  if (entry.channel !== 'Electronic' && !inboundOnly) return null;
  const messages = electronicMessages(p, entry);
  const checks = entry.checks || [];
  const last = checks.at(-1);
  const outcome = last?.source === 'electronic' ? electronicReply(p, entry, last.result) : null;
  const seen = new Set(checks.filter(c => c.source === 'electronic').map(c => c.result));
  const seenIds = messages.filter(m => seen.has(m.id)).map(m => m.message.messageId);
  const closed = outcome?.complete || last?.result === 'denied';
  const available = messages.filter(m => !closed || seen.has(m.id));
  const chosen = available.find(m => m.id === selected);
  const needsConfirmation = chosen && matchElectronic(p, entry, chosen.message, seenIds).needsConfirmation;
  const review = chosen && matchElectronic(p, entry, chosen.message, seenIds, confirmed);
  const verified = review?.result && electronicReply(p, entry, review.result);

  function finish(event) {
    event.preventDefault();
    if (!review || (!review.result && !review.duplicate)) return;
    if (!review.duplicate && !closed) handoff.check(review.result, 'electronic', electronicEvidence(p, entry, review.result));
    setEditing(false);
    setConfirmed(false);
    setSelected('');
    requestAnimationFrame(() => focus.current?.focus({ preventScroll: true }));
  }
  return (
    <section className="a-shift-action" aria-label="Electronic reply check">
      <p className="a-shift-owner">Next-shift pharmacist <span>{SHIFT_STAFF}</span></p>
      <p ref={focus} tabIndex={-1} className="a-shift-lead">{outcome?.next || `Check the prescription inbox by ${dateLabel(entry.checkDay)}.`}</p>
      {outcome && <p className="a-source-line">{outcome.source}</p>}
      {editing ? <form className="a-shift-form" onSubmit={finish}>
        <label htmlFor="electronic-inbox">Fictional inbound message</label>
        <select id="electronic-inbox" autoFocus required value={selected} onChange={event => { setSelected(event.target.value); setConfirmed(false); }}>
          <option value="" disabled>Choose a supplied message</option>
          {available.map(m => <option key={m.id} value={m.id}>{m.label}{seen.has(m.id) ? ' (repeat delivery)' : ''}</option>)}
        </select>
        {chosen && <>
          <MessageFields message={chosen.message} p={p} />
          {needsConfirmation && <label className="a-match-check">
            <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
            I matched the case, prescriber, medication and signed strength to Dana’s request.
          </label>}
          {(review.duplicate || verified) && <p className="a-source-line" role="status">{review.duplicate ? 'Already reviewed. The original entry is on file.' : verified.source}</p>}
        </>}
        <div className="a-shift-controls">
          <button className="a-btn" disabled={!review?.result && !review?.duplicate} type="submit">{review?.duplicate ? 'Finish review' : 'Save message review'}</button>
          <button className="a-text-btn" type="button" onClick={() => { setEditing(false); setSelected(''); setConfirmed(false); requestAnimationFrame(() => focus.current?.focus()); }}>Cancel</button>
        </div>
      </form> : <button type="button" className={closed ? 'a-text-btn' : 'a-btn'} onClick={() => setEditing(true)}>{closed ? 'Inspect repeat delivery' : 'Review incoming message'}</button>}
      {!handoff.savedInTab && <p className="a-note" role="alert">Storage is unavailable. This handoff lasts until you leave the page.</p>}
    </section>
  );
}
