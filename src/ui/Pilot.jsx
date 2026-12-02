import { StatementLink } from './EmployerStatement.jsx';
import React from 'react';
import { CASH, COHORT, FLOOR, MINUTES, PILOT, PLAN_AT_TARGET, REPLAY, TARGET, power } from '../engine/employerCase.js';

const P = power();
const P8 = power({ ...PILOT, target: PILOT.baseline + 0.08 });
const THIN = power({ ...PILOT, target: PILOT.baseline + 0.08, perStore: 24 });
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const money = (x) => `${x < 0 ? '-' : ''}$${Math.round(Math.abs(x)).toLocaleString('en-US')}`;
// The numbers a reader meets on this page before any of them is measured, each with its basis.
const ASSUMED = [
  [`${REPLAY.hours} hours`, 'A cap on the baseline replay and time study. Not a measured workload'],
  [`${PILOT.stores} stores`, `Sized so a true eight-point lift clears the six-point bar about ${Math.round(100 * P8.pScale)}% of the time, on an assumed ${Math.round(100 * PILOT.baseline)}% baseline`],
  [`Month ${PILOT.decisionMonth}`, `Setup in month ${CASH.setupMonth}, enrollment in months ${CASH.setupMonth + 1} to ${CASH.setupMonth + PILOT.enrollmentMonths}, then ${PILOT.outcomeWeek} weeks. The last starts reach week ${PILOT.outcomeWeek} during month ${PILOT.decisionMonth}, so the read leaves little room for the claims lag and moves later if claims are not in`],
  [`$${TARGET} a month`, `A proposed fee, set above a $${FLOOR.toFixed(2)} break-even floor computed from assumed costs`],
  [`${Math.round(100 * PILOT.oneSided)}% confidence`, 'The level used in the stop rule. A design choice to agree with the buyer'],
];
const STEP1 = [
  'With approved access, replay eligible employer or PBM starts by first-fill store. Use enough claims runout for week 24, the same maintenance and 30-day gap rules, and adverse missing-outcome scenarios',
  'Replace the assumed 40% baseline, 0.02 within-store correlation and five eligible starts per store per month with measured values. Check volume, fixable failures and power before recruiting stores',
  'Time four stores and central delivery, with at least 10 observations per task and channel. Include retries, missed contacts and intake. Record why treatment breaks, and reprice labor',
  'Obtain signed coverage-program fit, conditional renewal price, term, spend cap and eligible volume. Check pharmacy NPV at measured minutes and at 10% higher labor',
];
const CARDS = [
  { title: 'One cohort, two denominators', lines: [
    'Months 5 to 10: 92 matched stores, 46 per arm, with five eligible starts per store per month. That is 1,380 eligible starts in each arm',
    'Assumed 80% take-up in service stores: 1,104 enrolled, three paid months each, 3,312 paid months. Last billing is month 12',
    'Analyze all eligible starts by their first-fill store assignment, including refusals, store switches and prescriber stops. Only enrolled members are billed',
  ] },
  { title: 'Week-24 outcome', lines: [
    'Use settled, non-reversed employer or PBM claims. Fill dates and days supplied identify supply gaps over 30 days. Separately check for a qualifying maintenance dose at week 24. Success requires both maintenance and continuity',
    'Prespecify indication, drug and formulation rules using FDA labeling. This is an employer persistence outcome, not a Medicare Star Ratings measure',
    'Wait for complete claims in month 16 or redate the waves. No rollout before the decision',
  ] },
  { title: 'What the employer would receive', lines: [
    'Pharmacy staff keep the individual encounter log. Each dated entry identifies the case, staff member, contact method and work delivered. Count a recorded fax once as prescriber outreach',
    'The employer would receive aggregate outreach counts, spending and week-24 results for all eligible starts versus usual care. Pharmacies document counseling separately and bill by enrolled member-month',
  ] },
  { title: 'Decision at month 16', lines: [
    'Continue only if follow-up stores beat usual care by at least six percentage points, even when every missing result is counted against follow-up, and signed terms fit the employer spend cap',
    'Use actual net drug-spend differences plus service fees. The illustrative cap is $150 per eligible start. Both test and renewal pricing must fit the signed cap',
    'Require wait and safety guardrails, contracted volume and a pharmacy that at least breaks even over the plan, using actual test cash and signed future prices, at measured labor and at 10% higher labor',
    'Stop on a wait or safety breach, or if the result cannot rule out zero benefit at 80% confidence. Anything in between holds the rollout and changes the test or terms',
  ] },
  { title: 'Guardrails and responsibility', lines: [
    'Proposed wait limits: median no more than two minutes worse than usual care, peak-hour 90th percentile no more than five minutes worse',
    'Any red flag without same-day prescriber contact stops enrollment for clinical review. Every dose decision stays with the prescriber',
    'Both arms retain usual counseling. A pharmacy program lead would own test and rollout decisions with Finance sign-off',
  ] },
];

export default function Pilot() {
  return (
    <div className="page pilot">
      <section className="hero small">
        <p className="eyebrow">Proposed test, no outcome evidence yet</p>
        <h1>Start with a baseline replay. <span className="hl">Fund the test separately.</span></h1>
        <p className="lede">Reserve {REPLAY.hours} hours within the existing budget, about {money(REPLAY.budget)} at the loaded pharmacist rate. Finance checks the staffing mix. The replay can stop the idea before a {money(PLAN_AT_TARGET.cashToDecision)} net test commitment.</p>
        <StatementLink />
      </section>
      <section className="assumed" aria-labelledby="assumed-title">
        <h2 id="assumed-title">Five planning assumptions, not results</h2>
        <dl className="a-chart-notes">{ASSUMED.map(([n, why]) => <div key={n}><dt>{n}</dt><dd>{why}.</dd></div>)}</dl>
        <p className="a-note">Step 1 replaces each one with a measured value or a signed term.</p>
      </section>
      <section className="step1" aria-label="Step 1">
        <div className="s1head">
          <p className="a-label">Months 1 to 3, within existing budget</p>
          <h2>Step 1: check the baseline, work and terms</h2>
        </div>
        <ul className="plist">{STEP1.map((l) => <li key={l}>{l}</li>)}</ul>
        <details>
          <summary>When the replay stops</summary>
          <p className="sub">Stop if data or time-study coverage is incomplete at the hours cap, volume averages fewer than 30 eligible starts per store over six months, power falls below 80% at an eight-point true lift, or fewer than six failures per 100 starts appear fixable. Stop for unsigned terms, negative dated NPV in either labor case, or workload above staffed capacity or wait limits. The {MINUTES.pharmacist} pharmacist and {MINUTES.technician} technician minutes per paid month are assumptions to measure, not proven capacity.</p>
        </details>
      </section>
      <p className="a-label thenlabel">If step 1 passes, seek separate test funding</p>
      <div className="calcout">
        <div><span className="big mono">{money(PLAN_AT_TARGET.cashToDecision)}</span><span className="sub">net cash through month 16, about {money(COHORT.grossCost)} gross before fees</span></div>
        <div><span className="big mono">{money(COHORT.fees)}</span><span className="sub">test fees at {money(TARGET)} per paid month. Without renewal, NPV is {money(PLAN_AT_TARGET.noRenewalNpv)}</span></div>
        <div><span className="big mono">{money(COHORT.employerSpend)}</span><span className="sub">illustrative added employer spend at six points, {money(COHORT.spendPerEligible)} per eligible start</span></div>
      </div>
      <p className="sub">The employer illustration adds {money(COHORT.extraDrug)} for two extra net fills per additional success to service fees. Extra successes are about {Math.round(COHORT.extraSuccesses)}. Actual claims differences determine the contract check.</p>
      <ol className="pflow" aria-label="Pilot design">
        <li className="pstep"><span className="mono">Match</span><strong>{PILOT.stores} stores on eligible starts and staffing</strong></li>
        <li className="parrow" aria-hidden="true">→</li>
        <li className="pstep"><span className="mono">Randomize</span><strong>Within pairs, {PILOT.perArm} stores per arm</strong></li>
        <li className="parrow" aria-hidden="true">→</li>
        <li className="parms">
          <div className="pstep arm"><span className="mono">Usual care</span><strong>Existing counseling</strong></div>
          <div className="pstep arm hot"><span className="mono">Service</span><strong>The desk, faxes and calls</strong></div>
        </li>
        <li className="parrow" aria-hidden="true">→</li>
        <li className="pstep"><span className="mono">Week {PILOT.outcomeWeek}</span><strong>Maintenance and supply gaps, by assigned arm</strong></li>
      </ol>
      <div className="pcards">
        {CARDS.map((c) => <article key={c.title} className="mcard"><h3>{c.title}</h3><ul className="plist">{c.lines.map((l) => <li key={l}>{l}</li>)}</ul></article>)}
      </div>
      <section className="checked" aria-label="Size and timing">
        <h2>What the size can and cannot tell us</h2>
        <ul>
          <li><span className="tick-mark" aria-hidden="true">✓</span><span>At 30 eligible starts per store: {P.n.toLocaleString('en-US')} per arm, design effect {P.de.toFixed(2)}, standard error {(100 * P.se).toFixed(2)} points near the six-point bar. The baseline and correlation are planning assumptions</span></li>
          <li><span className="tick-mark" aria-hidden="true">✓</span><span>A true six-point lift clears the six-point observed bar {pct(P.pScale)} of the time. At a true eight-point lift it clears {pct(P8.pScale)}, falling to {pct(THIN.pScale)} at 24 informative starts per store. These are normal approximations, not the full probability of continuation</span></li>
          <li><span className="tick-mark" aria-hidden="true">✓</span><span>Month 4 setup, months 5 to 10 enroll, month 16 claims decision. Release {CASH.waveStores} stores for new starts in month {CASH.waveMonth}, then recheck before adding 400 in month {CASH.scaleMonth}</span></li>
          <li><span className="tick-mark" aria-hidden="true">✓</span><span>Rollout assumes five paid starts per store per month, or 6.25 eligible at 80% take-up. That exceeds the test's five eligible. Sign at least 7,500 eligible starts a year for 100 stores and 37,500 for 500, then enforce paid-start commitments</span></li>
        </ul>
        <p className="a-note">The six-point threshold is a proposed minimum effect for expanding the service. Week 24 allows time after the initial 12 weeks of support to check whether maintenance and refill continuity last. The 30-day gap and wait-time limits are proposed design choices to agree with the buyer and participating pharmacies before enrollment. The synthetic desk illustrates the first 12 weeks. The proposed outcome is at week 24, using product-specific maintenance rules. Neither the desk nor this planning arithmetic has been clinically validated.</p>
      </section>
    </div>
  );
}
