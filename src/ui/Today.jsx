// Today's work list: every patient in their first 12 weeks, and one patient's next action.
import { StatementLink } from './EmployerStatement.jsx';
import React, { useEffect, useRef } from 'react';
import { Ladder, MiniLadder, Cite, useNarrow } from './bits.jsx';
import { dateLabel, COVERAGE, USE, PRIORITY } from './format.js';
import { BARRIERS, DANA_ID, useDesk, detailOf, headline, isPhone } from './deskState.js';

// The line the next shift reads first: when to check for the prescriber's reply.
export function HandoffStatus({ entry }) {
  return <p role="status"><strong>Prescriber fax logged.</strong> The next-shift pharmacist checks for a reply by <strong>{dateLabel(entry.checkDay)}</strong>, before the estimated {dateLabel(entry.runoutDay)} runout.</p>;
}

// What the next shift still has to verify after the fax.
export function handoffChecks(p) {
  const fill = p.fills.at(-1);
  const approved = p.pa?.through >= 0 && p.pa.strengths.includes(p.analysis.next);
  return [
    { key: 'reply', label: 'Reply and order', text: 'Awaiting a reply. Document who responded, when and which dose they chose. Check for a signed prescription for the chosen dose.' },
    { key: 'plan', label: 'Plan approval', text: `${approved ? `The example prior authorization includes ${p.analysis.next} mg.` : 'Check the plan’s authorization for the next strength.'} The next-strength prescription is still missing.` },
    { key: 'dispensing', label: 'Dispensing', text: `The last dispensing record shows ${dateLabel(fill.day)}, ${fill.strength} mg for ${fill.ds} days. Check the next dated fill and days supplied.` },
    { key: 'pickup', label: 'Pickup', text: 'Unconfirmed. A paid claim documents billing. Confirm collection from the pharmacy pickup record.' },
  ];
}

// Who logged the fax, when, to whom and what it asked.
function HandoffRecord({ entry, localTime, encounterDate }) {
  return (
    <dl className="a-chart-notes">
      <div><dt>Encounter</dt><dd>{encounterDate} · {entry.role} {entry.staffId} (fictional)</dd></div>
      <div><dt>Demo entry</dt><dd><time dateTime={entry.enteredAt}>{localTime}</time> local time. The pharmacist marked this fax as sent.</dd></div>
      <div><dt>{entry.channel} to</dt><dd>{entry.recipient}</dd></div>
      <div><dt>Question sent</dt><dd>{entry.question}</dd></div>
      <div><dt>Patient contact</dt><dd>No counseling or patient response recorded for this outreach.</dd></div>
    </dl>
  );
}

function FaxHandoff({ p, handoff, heading, compact = false }) {
  const entry = handoff.entry;
  const localTime = new Date(entry.enteredAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const encounterDate = new Date(entry.encounterDate + 'T00:00:00Z').toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  const checks = handoffChecks(p).map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{c.text}</dd></div>);
  return (
    <section className="a-block a-handoff" aria-labelledby="fax-handoff">
      <header><h3 ref={heading} tabIndex={-1} id="fax-handoff">Fax handoff</h3><span>Staff record · {entry.caseId}</span></header>
      <HandoffStatus entry={entry} />
      {compact ? (
        <details className="a-method">
          <summary>Staff record and what to verify</summary>
          <HandoffRecord entry={entry} localTime={localTime} encounterDate={encounterDate} />
          <dl className="a-chart-notes">{checks}</dl>
        </details>
      ) : (
        <>
          <HandoffRecord entry={entry} localTime={localTime} encounterDate={encounterDate} />
          <p className="a-note">{handoff.savedInTab ? 'Reopen Dana in this tab to read the same entry.' : 'Storage is unavailable. This entry lasts until you reload or close the page.'}</p>
          <details className="a-method">
            <summary>What still needs verification?</summary>
            <dl className="a-chart-notes">{checks}</dl>
          </details>
        </>
      )}
    </section>
  );
}

// The fax page the pharmacist sends the prescriber.
export function FaxSheet({ fax, gone = false }) {
  return (
    <div className={gone ? 'a-fax gone' : 'a-fax'}>
      <div className="a-faxtop"><span>FAX</span><span>Page 1 of 1</span></div>
      <dl>
        <dt>To</dt><dd>{fax.to}</dd>
        <dt>From</dt><dd>{fax.from}</dd>
        <dt>Re</dt><dd>{fax.re}</dd>
      </dl>
      <p className="a-ask">{fax.ask}</p>
      <p className="a-reply">{fax.reply.map((r) => <span key={r}>[ ] {r}</span>)}</p>
      <p className="a-refs">{fax.refs}</p>
    </div>
  );
}

// The dose ladder, dose rules, side effects and what could block the next fill.
function ClinicalDetail({ p, d }) {
  const a = d.a;
  return (
    <>
    <section className="a-block">
      <header><h3>{d.prod.brand}, week {a.week} of 12</h3><span>{a.coverage.covered} of {a.coverage.elapsed} days covered</span></header>
      <Ladder p={p} product={d.prod} a={a} held={d.ladderHeld} />
      <dl className="a-chart-notes a-dose-notes">
        <div><dt>Dose schedule</dt><dd>{d.ladderFoot} <Cite c={d.schedule} /></dd></div>
        <div><dt>Missed dose</dt><dd>{d.missedRule} <Cite c={d.missedCite} /></dd></div>
      </dl>
    </section>
    <div className="a-two">
      <section className="a-block">
        <header><h3>Side effects</h3><span className={`a-tag ${d.effects.tone}`}>{d.effects.label}</span></header>
        {d.effects.flags.length > 0 && <ul className="a-lines">{d.effects.flags.map((f) => <li key={f} className="stop">{f}</li>)}</ul>}
        {d.effects.list.length > 0 && <ul className="a-lines">{d.effects.list.map((e) => <li key={e.key}><span>{e.label}</span><span className="a-lvl">{e.level}</span></li>)}</ul>}
        {d.effects.none && <p>{d.effects.none}</p>}
        <p className="a-note">{d.effects.note}</p>
      </section>
      <section className="a-block">
        <header><h3>{d.fill.title}</h3><span>{d.fill.when}</span></header>
        <ul className="a-lines">{d.fill.lines.map((l) => <li key={l.text} className={l.tone}>{l.text}</li>)}</ul>
      </section>
    </div>
    </>
  );
}

function Detail({ p, data, desk }) {
  const back = useRef(null);
  const receiptHeading = useRef(null);
  const phone = useNarrow();
  const dialog = useRef(null);
  const modal = phone;
  const Frame = modal ? 'dialog' : 'article';
  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet || !desk.sheet) return;
    sheet.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    back.current?.focus({ preventScroll: true });
    return () => {
      sheet.close();
      document.body.style.overflow = previous;
    };
  }, [desk.sheet, modal]);
  const d = detailOf(p, data, desk.done);
  const a = d.a;
  const isDana = p.id === DANA_ID;
  const recorded = isDana && desk.handoff.entry;
  function mark() {
    desk.markDone(p.id);
    if (isDana) requestAnimationFrame(() => receiptHeading.current?.focus());
  }
  return (
    <Frame ref={modal ? dialog : undefined} className="a-detail" aria-labelledby="patient-action" onCancel={modal ? (e) => { e.preventDefault(); desk.close(); } : undefined}>
      <>
        <button ref={back} className="a-back" onClick={desk.close}>← Back to work list</button>
        <p className="a-who"><span className="a-case-label">Synthetic patient</span><strong>{p.name}</strong>, age {p.age}. {p.uses.map((u) => USE[u]).join(', ')}. {COVERAGE[p.coverage]}. {p.prescriber.name}, {p.prescriber.practice}</p>
        <p className={`a-kicker ${d.k.tone}`}>{d.k.label}{d.when ? `, ${d.when.toLowerCase()}` : ''}</p>
        <h2 className="a-dtitle" id="patient-action">{recorded ? 'Check the prescriber’s reply for Dana' : a.action.title}</h2>
        <p className="a-stand">{a.action.why}</p>
      </>
      {recorded && <FaxHandoff p={p} handoff={desk.handoff} heading={receiptHeading} />}
      {d.fax && !recorded && (
        <div className="a-faxwrap">
          <FaxSheet fax={d.fax} gone={d.isDone} />
          {d.isDone && <span className="a-stamp">SENT {d.doneAt}</span>}
        </div>
      )}
      {d.lines.length > 0 && (
        <div className="a-say">
          <p className="a-label">{d.sayLabel}</p>
          <ol>{d.lines.map((l) => <li key={l}>{l}</li>)}</ol>
        </div>
      )}
      {d.quiet && <p className="a-note">{d.quiet}</p>}
      <div className="a-act">
        {!recorded && a.action.kind !== 'none' && (d.isDone ? <div role="status">
          <span className="a-done">✓ {d.fax ? 'Fax sent' : 'Done'} at {d.doneAt}</span>
          {d.fax && <p className="a-note">{['step', 'renew'].includes(a.action.type)
            ? 'Check the prescriber’s reply, then the dispensing record to see whether the next prescription was filled.'
            : 'Check for the prescriber’s reply.'}</p>}
        </div> : <button className="a-btn" onClick={mark}>{d.verb}</button>)}
        <span className="a-note"><Cite c={d.cite} /></span>
      </div>
      {isDana && <div><StatementLink /></div>}
      <ClinicalDetail p={p} d={d} />
    </Frame>
  );
}

function RetailChart({ desk, narrow }) {
  const { view, barrier, setBarrier } = desk;
  const selected = BARRIERS.find((issue) => issue.key === barrier);
  const common = BARRIERS.reduce((best, issue) => view.barriers[issue.key] > view.barriers[best.key] ? issue : best);
  const count = view.barriers[common.key];
  const leader = count > 0 && BARRIERS.filter((issue) => view.barriers[issue.key] === count).length === 1 ? common : null;
  const timing = PRIORITY.find((g) => g.key === desk.filter)?.label;
  return (
    <section className="a-retail" aria-labelledby="retail-title">
      <div className="a-retailintro">
        <h2 id="retail-title">What could block the next fill?</h2>
        <p>{!narrow && <>Patients with each barrier in the synthetic work list{timing && <> under <strong>{timing}</strong></>}. A patient can have several barriers. </>}Select a bar to see the matching patients.</p>
      </div>
      <div>
        <div className="a-retailbars" role="group" aria-label="Filter patients by retail barrier">
          {BARRIERS.map((issue) => {
            const n = view.barriers[issue.key];
            const active = barrier === issue.key;
            const leading = !selected && leader?.key === issue.key;
            return (
              <button key={issue.key} type="button" className={`a-retailbar${active ? ' selected' : ''}${leading ? ' leading' : ''}`} aria-pressed={active}
                aria-label={`${issue.label}, ${n} ${n === 1 ? 'patient' : 'patients'}`} onClick={() => setBarrier(active ? 'all' : issue.key)}>
                <span className="a-retailname">{issue.label}</span>
                <span className="a-retailtrack" aria-hidden="true"><i style={{ transform: `scaleX(${n / view.scale})` }} /></span>
                <strong>{n}</strong>
              </button>
            );
          })}
        </div>
        <p className="a-retailcaption" role="status">
          {selected ? <><strong>{selected.label} selected.</strong> {selected.detail} </> : leader ? <><strong>{leader.label}</strong> is the most common barrier. </> : null}
          {desk.view.visible.length} of {desk.all.length} patients shown.
        </p>
      </div>
    </section>
  );
}

// Dana's refill request as one screen: the fax on the left, its next step on the right.
// The dose ladder, side effects and supply open on demand.
function DanaEncounter({ p, data, desk }) {
  const heading = useRef(null);
  const phone = useNarrow();
  const d = detailOf(p, data, desk.done);
  const a = d.a;
  const recorded = desk.handoff.entry;
  const sentAt = recorded && new Date(recorded.enteredAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function mark() {
    desk.markDone(p.id);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <article className="a-stage a-dana" aria-labelledby="patient-action">
      <section className="a-stage-col">
        <p className="a-case-label">Fictional patient · {COVERAGE[p.coverage]}</p>
        <h1 className="a-dtitle" id="patient-action">{recorded ? 'Check the prescriber’s reply for Dana' : 'Ask Dana’s prescriber which dose to fill'}</h1>
        <p className="a-stand">Dana’s last fill suggests <strong>{a.nextFillDay} days of {d.prod.brand} left.</strong> No prescription is on file for the next strength.</p>
        <div className="a-faxwrap">
          <FaxSheet fax={d.fax} />
          {recorded && <span className="a-stamp">SENT {sentAt}</span>}
        </div>
      </section>
      <section className="a-stage-col a-stage-next" aria-label="Next step">
        {recorded ? <FaxHandoff p={p} handoff={desk.handoff} heading={heading} compact={phone} /> : (
          <div className="a-block a-next">
            <header><h3>Next step</h3><span>{d.k.label}, {d.when.toLowerCase()}</span></header>
            <p className="a-next-lead">Send the fax. Then the next-shift pharmacist checks for a reply before the estimated {dateLabel(a.nextFillDay)} runout.</p>
            <div className="a-next-act">
              <button className="a-btn" onClick={mark}>{d.verb}</button>
              <span className="a-note a-next-cite"><Cite c={d.cite} /></span>
            </div>
            <p className="a-case-label a-next-then">The next shift then checks</p>
            <dl className="a-chart-notes a-next-checks">
              {handoffChecks(p).filter((c) => c.key !== 'plan').map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{c.text}</dd></div>)}
            </dl>
          </div>
        )}
        <details className="a-method a-more">
          <summary>Dose, side effects and supply</summary>
          {d.lines.length > 0 && <div className="a-say"><p className="a-label">{d.sayLabel}</p><ol>{d.lines.map((l) => <li key={l}>{l}</li>)}</ol></div>}
          <ClinicalDetail p={p} d={d} />
        </details>
        <nav className="a-next-links" aria-label="More about this case">
          <StatementLink />
          <a href="#/desk">Open the full work list</a>
        </nav>
      </section>
    </article>
  );
}

export default function Today({ data, initial, handoff }) {
  const focused = initial === DANA_ID;
  const desk = useDesk(data, focused ? null : initial, handoff);
  const total = desk.all.length;
  const narrow = useNarrow();
  const priorityNote = 'Handle safety holds first, then work by deadline on issues that could interrupt the next fill.';
  const lastRow = useRef(null);
  const detailAnchor = useRef(null);
  const openPatient = (button, id) => {
    lastRow.current = button;
    desk.open(id);
    if (isPhone()) return;
    const top = detailAnchor.current?.getBoundingClientRect().top;
    const threshold = document.querySelector('.a-mast')?.getBoundingClientRect().bottom ?? 0;
    if (top < threshold) detailAnchor.current.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };
  const close = () => {
    desk.close();
    requestAnimationFrame(() => (lastRow.current || document.querySelector('.a-row.on'))?.focus({ preventScroll: true }));
  };
  if (focused) return <DanaEncounter p={data.patients[DANA_ID]} data={data} desk={desk} />;
  return (
    <div className="a-desk">
      <header className="a-deskhead">
        <div>
          <h1>{headline(desk.left)}</h1>
          <p className="a-stand">A pharmacist’s work list for {total} synthetic patients in their first 12 weeks on a GLP-1.{!narrow && ' ' + priorityNote}</p>
          <details className="a-method">
            <summary>Where do these numbers come from?</summary>
            {narrow && <p>{priorityNote}</p>}
            <p>Each fictional case illustrates a different decision. Counts reflect the cases shown. A patient can have several barriers, and their frequency here says nothing about how common they are in a pharmacy.</p>
            <p>Fill dates, copays, insurance approvals and stock are invented for the exercise. The desk estimates supply from fills. A patient can confirm doses taken. The three-day fax lead is a proposed buffer for a prescriber reply. Each clinical rule links to its prescribing information in the work item.</p>
            <a href="#/pilot">See how the proposed pilot would compare fills with usual care.</a>
          </details>
        </div>
        <fieldset className="a-choice" role="radiogroup">
          <legend>Action timing</legend>
          <div className="a-filter">
            {[{ key: 'all', label: 'All', n: desk.view.cohortTotal }, ...PRIORITY.map((g) => ({ key: g.key, label: g.label, n: desk.view.deadlines[g.key] }))].map((f) => (
              <label key={f.key} className={desk.filter === f.key ? 'on' : ''}>
                <input type="radio" name="timing" checked={desk.filter === f.key} onChange={() => desk.setFilter(f.key)} />
                {f.key !== 'all' && <i aria-hidden="true" className={`a-sq ${f.key}`} />}{f.label} <span>{f.n}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </header>
      <RetailChart desk={desk} narrow={narrow} />
      <div ref={detailAnchor} className="a-split">
        {!desk.p && <div className="a-retail-empty"><h3>No patients match both filters</h3><button className="a-btn" onClick={() => desk.filter === 'all' ? desk.setBarrier('all') : desk.setFilter('all')}>{desk.filter === 'all' ? 'Clear barrier filter' : 'Show all action times'}</button></div>}
        <div className="a-list">
          {desk.groups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <h4 className="a-grouphead"><span>{g.label}</span><span>{g.hint}</span></h4>
              <ol>
                {g.rows.map((x) => {
                  const a = x.analysis;
                  const prod = data.products[x.product];
                  const deadline = a.action.by <= 0 ? 'today' : dateLabel(a.action.by);
                  const loggedAction = a.action.kind === 'fax' ? 'fax sent' : 'done';
                  return (
                    <li key={x.id}>
                      <button className={`a-row${desk.sel === x.id ? ' on' : ''}${desk.done[x.id] ? ' done' : ''}`} onClick={(e) => openPatient(e.currentTarget, x.id)} aria-current={desk.sel === x.id}>
                        <span className="a-rowtop">
                          <strong>{x.name}</strong>
                          {a.action.by != null && <span className={`a-due ${a.priority}`}>{desk.done[x.id] ? loggedAction : deadline}</span>}
                        </span>
                        <span className="a-rowmeta"><MiniLadder steps={prod.steps} current={a.current} next={a.next} target={x.target} />{prod.brand} {a.current}&nbsp;mg, week {a.week}</span>
                        <span className="a-rowact">{x.id === DANA_ID && handoff.entry ? `Check for a reply by ${dateLabel(handoff.entry.checkDay)}` : a.action.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
        {desk.p && <Detail key={desk.p.id} p={desk.p} data={data} desk={{ ...desk, close }} />}
      </div>
    </div>
  );
}
