import React, { useState } from 'react';
import { dateLabel } from './format.js';

export default function RetailAction({ p, options, receipt, saved, record }) {
  const [choice, setChoice] = useState('');
  const [editing, setEditing] = useState(false);
  const fill = dateLabel(p.analysis.nextFillDay);
  const form = (
    <form onSubmit={event => {
      event.preventDefault();
      if (!choice) return;
      record(p.id, choice);
      setChoice('');
      setEditing(false);
    }}>
      <label htmlFor="retail-outcome">Outreach outcome</label>
      <select id="retail-outcome" required value={choice} onChange={e => setChoice(e.target.value)}>
        <option value="">Choose an outcome</option>
        {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <button type="submit" className="a-btn" disabled={!choice}>Save handoff</button>
    </form>
  );
  return (
    <section className="a-block a-retail-handoff" aria-label="Outreach and handoff">
      <header><h3>{receipt ? 'Next shift' : 'Record the outreach'}</h3><span>Estimated next fill · {fill}</span></header>
      {receipt ? <>
        <p role="status"><strong>{receipt.owner}.</strong> {receipt.next}</p>
        <p className="a-note">
          Fictional pharmacist {receipt.staff} · <time dateTime={receipt.enteredAt}>{new Date(receipt.enteredAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
          {saved ? ' · Saved in this tab' : ' · Storage unavailable. This entry lasts until you leave the work list.'}
        </p>
        {!receipt.complete && <details className="a-method" open={editing} onToggle={event => setEditing(event.currentTarget.open)}>
          <summary>Update handoff</summary>
          {form}
        </details>}
      </> : form}
    </section>
  );
}
