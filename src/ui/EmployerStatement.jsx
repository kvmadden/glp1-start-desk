import React from 'react';
import { BILLED_MONTHS, COHORT, PILOT, TARGET } from '../engine/employerCase.js';
import { PERIOD, summarizeStatement } from '../engine/employerStatement.js';

export const REPORT_ROUTE = '#/plans?section=report';
export function StatementLink() {
  return <a className="statement-link" href={REPORT_ROUTE}>See the employer’s statement</a>;
}

function UnitRow({ label, count }) {
  return <li><span>{label}</span><span className="statement-marks" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => <i key={i} />)}
  </span><b>{count}</b></li>;
}

export default function EmployerStatement() {
  const report = summarizeStatement();
  return <article className="page statement" aria-labelledby="statement-title">
    <header className="statement-head">
      <div><p className="statement-period">{PERIOD} · Fictional billing period</p>
        <h1 id="statement-title">Employer service statement</h1>
        <p>Pharmacies log each contact. The proposed fee covers each eligible enrolled member once per month.</p>
      </div>
      <div className="statement-total"><span>Illustrative service fee</span><strong>${report.fee}</strong>
        <span>{report.units} member-months × ${TARGET}</span></div>
    </header>
    <div className="statement-books">
      <section className="statement-activity">
        <h2>Service delivered</h2>
        <p className="statement-count"><strong>{report.totalContacts}</strong> logged contacts</p>
        <ul className="statement-units" aria-label="Contacts by type">
          <UnitRow label="Prescriber faxes" count={report.faxes} />
          <UnitRow label="Patient calls" count={report.calls} />
        </ul>
        <p><strong>{report.awaitingReply} requests await a prescriber reply.</strong> A repeat fax counts as another contact on the same request.</p>
      </section>
      <section className="statement-billing">
        <h2>Months billed</h2>
        <p className="statement-count"><strong>{report.units}</strong> eligible member-months</p>
        <ul className="statement-units" aria-label="Billed units by month of enrollment">
          {report.months.map((count, i) => <UnitRow key={i} label={`Enrollment month ${i + 1}`} count={count} />)}
        </ul>
        <p>The enrollment roster sets the charge. Additional calls and faxes add $0. Billing ends after month {BILLED_MONTHS}.</p>
      </section>
    </div>
    <details className="a-method statement-audit">
      <summary>How would the buyer verify the statement?</summary>
      <dl className="a-chart-notes">
        <div><dt>Outreach</dt><dd>The pharmacy would count dated entries from authenticated staff by event ID and channel. Open requests are counted once until a reply is recorded.</dd></div>
        <div><dt>Billing</dt><dd><strong>{report.rosterSize} roster entries − {report.unenrolled} unenrolled − {report.pastCap} past month {BILLED_MONTHS}{report.ineligible > 0 && ` − ${report.ineligible} ineligible`} = {report.units} billable member-months.</strong> Match the employer’s eligibility file to the enrollment roster for the period and count each qualifying member once.</dd></div>
        <div><dt>Privacy</dt><dd>Individual entries stay with pharmacy staff. The employer receives aggregate counts. This worked example uses fictional records.</dd></div>
      </dl>
    </details>
    <section className="statement-outcome">
      <h2>What the pilot would measure at week {PILOT.outcomeWeek}</h2>
      <p>No results yet. Compare pharmacist follow-up with usual care across <strong>all eligible starts</strong> at their assigned stores, including people who decline enrollment. The design calls for {COHORT.eligiblePerArm.toLocaleString('en-US')} eligible starts per arm.</p>
      <dl className="a-chart-notes">
        <div><dt>Maintenance and continuity</dt><dd>Compare the share in each arm on a qualifying maintenance dose at week {PILOT.outcomeWeek} with no supply gap over 30 days. Use settled, non-reversed claims and days supplied.</dd></div>
        <div><dt>Employer spend</dt><dd>Compare net drug spend plus service fees per eligible start in each arm. Check the difference against the agreed spend cap.</dd></div>
      </dl>
      <a href="#/pilot">Read the proposed pilot design</a>
    </section>
    <a href="#/plans">Back to employer terms and pricing</a>
  </article>;
}
