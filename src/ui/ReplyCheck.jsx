import React, { useRef, useState } from 'react';
import { replyFiles, replyOutcome, SHIFT_STAFF } from './danaHandoff.js';
import FaxSource from './FaxSource.jsx';
import { faxEvidence } from './faxEvidence.js';
import { dateLabel } from './format.js';

export default function ReplyCheck({ p, handoff }) {
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const opener = useRef(null);
  const receipt = useRef(null);
  const outcome = replyOutcome(p, handoff.entry);
  const options = replyFiles(p).filter(file => !handoff.entry.checks?.some(check => check.source === 'fax' && check.result === file.id) && !(['callback', 'ambiguous'].includes(outcome?.id) && file.id === 'missing'));
  const file = options.find(item => item.id === selected);

  const evidence = faxEvidence(selected);
  const canSave = file && (!evidence || imageReady) && (!file.complete || (evidence && reviewed));

  function choose(id) {
    setSelected(id);
    setReviewed(false);
    setImageReady(false);
  }

  function submit(event) {
    event.preventDefault();
    if (!canSave) return;
    handoff.check(file.id, 'fax', imageReady ? evidence?.sha256 : undefined);
    setEditing(false);
    choose('');
    requestAnimationFrame(() => receipt.current?.focus({ preventScroll: true }));
  }
  return (
    <div className="a-shift-action">
      <p className="a-shift-owner">Next-shift pharmacist <span>{SHIFT_STAFF}</span></p>
      <p ref={receipt} tabIndex={-1} className="a-shift-lead">
        {outcome ? outcome.next : `Review the incoming fax file by ${dateLabel(handoff.entry.checkDay)}.`}
      </p>
      {outcome && <p className="a-source-line">{outcome.source}</p>}
      {editing ? (
        <form className="a-shift-form" onSubmit={submit}>
          <label htmlFor="reply-file">Fictional reply file</label>
          <select id="reply-file" autoFocus value={selected} onChange={event => choose(event.target.value)} required>
            <option value="" disabled>Select the record to review</option>
            {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          {evidence ? <FaxSource key={selected} p={p} result={selected} onImageReady={setImageReady} /> : file && <p className="a-source-line">{file.source}</p>}
          {file?.complete && <label className="a-source-confirm"><input type="checkbox" checked={reviewed} disabled={!imageReady} onChange={e => setReviewed(e.target.checked)} />
            I matched the case, prescriber and signed order to the source page
          </label>}
          <div className="a-shift-controls">
            <button type="submit" className="a-btn" disabled={!canSave}>Save reply check</button>
            <button type="button" className="a-text-btn" onClick={() => {
              setEditing(false); choose('');
              requestAnimationFrame(() => opener.current?.focus());
            }}>Cancel</button>
          </div>
        </form>
      ) : !outcome?.complete && (
        <button ref={opener} type="button" className="a-btn" onClick={() => setEditing(true)}>{outcome ? 'Check again' : 'Check reply file'}</button>
      )}
      {!handoff.savedInTab && <p className="a-note" role="alert">Storage is unavailable. This handoff lasts until you leave the page.</p>}
    </div>
  );
}
