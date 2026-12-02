import { StatementLink } from './EmployerStatement.jsx';
import React, { useState } from 'react';
import { DANA_REQUEST } from './deskState.js';
import { STOP_STUDY } from '../engine/sources.js';
import { ANCHORS, COVERAGE } from '../engine/payer.js';
import { BILLED_MONTHS, CASH, COHORT, FLOOR, LIFT, MEDICARE, MINUTES, NET_SEMAGLUTIDE_PER_YEAR, PLAN_AT_TARGET, PRICES, REQUIRED_PROGRAM, REPLAY, SRC, TARGET, WASTED_MONTHS, cashScenario, laborPerMember, wasteMath } from '../engine/employerCase.js';

const BUNDLE = [
  'Start visit before the first dose',
  'Check-in a few days after each new strength',
  'Every step request to the prescriber, 3 days before the supply ends',
  'Refill, cost and stock follow-up before a gap opens',
  'Red flags held and sent to the prescriber the same day',
];
const RECORD = [
  'Share of enrolled members on a working dose, and the week they got there',
  'Days covered since the first fill',
  'Side effects and the decisions made, counted',
  'Prescriber requests, replies and days to reply',
  'Reasons for stopping, counted',
  'Pharmacist and technician minutes',
];
const NOT = [
  'No prescribing. Every dose change is the prescriber\'s call, unless a collaborative practice agreement says otherwise',
  'No assumed medical savings. Prime found no offset in its matched observational study',
  'No outcome promise before the test reads out',
];

const money0 = (x) => `${x < 0 ? '-' : ''}$${Math.round(Math.abs(x)).toLocaleString('en-US')}`;
const money2 = (x) => (Number.isInteger(x) ? `$${x}` : `$${x.toFixed(2)}`);
const ext = { target: '_blank', rel: 'noreferrer' };

// Total cost of care above matched controls, obesity without diabetes, intent to treat.
const OFFSET = [{ y: 'Year 1', v: 7071 }, { y: 'Year 2', v: 4777 }, { y: 'Year 3', v: 4490 }];
const OFFSET_SOURCE = { text: 'Prime Therapeutics, 3-year cost study, April 2026. 10,094 treated members and 29,570 matched control observations (29,234 distinct people)', url: 'https://www.primetherapeutics.com/documents/d/primetherapeutics/pt_glp-1-obesity-treatment-3-year-cost-offset-study-with-non-glp1-pb-trends' };

const AT_TARGET_LIFT = wasteMath({ price: TARGET, liftPts: LIFT.pilotTarget });
const LADDER_MAX = 70;
const LADDER = [
  { key: 'labor', v: laborPerMember(), label: 'Store labor', note: `${MINUTES.pharmacist} pharmacist and ${MINUTES.technician} technician minutes, at public median wages plus benefits`, kind: 'cost', exact: true },
  { key: 'waste', v: AT_TARGET_LIFT.maxFee, label: 'Reclassified spend, at a 6-point lift', note: 'A proxy per paid month, not savings or a willingness-to-pay estimate', kind: 'value' },
  { key: 'floor', v: FLOOR, label: 'Floor', note: 'Where the 3-year net present value reaches zero, with setup and rollout costs', kind: 'cost', exact: true },
  { key: 'target', v: TARGET, label: 'Target', note: `Pays back in month ${PLAN_AT_TARGET.paybackMonth}`, kind: 'cost', exact: true },
  { key: 'required', v: REQUIRED_PROGRAM, label: 'Higher fee, hypothetical', note: `Different service and billing base. This fee would need ${wasteMath({ price: REQUIRED_PROGRAM, liftPts: 0 }).liftNeeded.toFixed(2)} points on the proxy`, kind: 'quiet', exact: true },
];

function verdict(price, lift, w) {
  const p = money2(price);
  if (w.liftNeeded > LIFT.ceiling) return `At ${p}, matching the fee on this proxy needs ${w.liftNeeded.toFixed(2)} points of lift, above the assumed ${LIFT.ceiling}-point planning ceiling. That price has no support from this proxy.`;
  return `At ${p} and a ${lift}-point lift, the proxy is ${money2(Math.round(w.maxFee * 100) / 100)} per paid month. ${lift >= w.liftNeeded ? 'It exceeds the fee.' : 'It is below the fee.'} This reclassifies drug spend. It does not save that amount or establish a renewal price.`;
}

export function feeLine() {
  const estimate = Math.round(AT_TARGET_LIFT.maxFee * 100) / 100;
  return estimate > TARGET
    ? `At ${money0(TARGET)} a month the value must exceed the fee. The current estimate is ${money2(estimate)}, so it clears on this proxy.`
    : `At ${money0(TARGET)} a month the value must exceed the fee. The current estimate is ${money2(estimate)}, so the pilot tests whether it clears.`;
}

function Ladder() {
  return (
    <section className="ladder" aria-label="The price from both sides">
      <h2>The price, from both sides</h2>
      <p className="sub">Per paid service month. Dark bars show pharmacy costs and prices. The red bar is a drug-spend proxy, not savings.</p>
      <ol>
        {LADDER.map((r, i) => (
          <li key={r.key} className={r.kind}>
            <span className="lname"><b>{r.label}</b><small>{r.note}</small></span>
            <span className="ltrack"><i style={{ width: `${(r.v / LADDER_MAX) * 100}%`, animationDelay: `${100 + i * 90}ms` }} /></span>
            <span className="lval">{r.exact ? money2(Math.round(r.v * 100) / 100) : `about ${money0(r.v)}`}</span>
          </li>
        ))}
      </ol>
      {/* The estimate against the fee in one plain line (Kevin, 2 Dec 2026). Both numbers come from the model, untuned. */}
      <p className="verdict plain-verdict">{feeLine()}</p>
      <dl className="a-chart-notes">
        <div><dt>Labor cost</dt><dd>Median hourly pay is divided by 0.70 using the private-industry average wage share as a benefits allowance.
          <div className="a-wage-sources"><a href={SRC.rph.url} {...ext}>{SRC.rph.text}</a><a href={SRC.tech.url} {...ext}>{SRC.tech.text}</a><a href={SRC.ecec.url} {...ext}>{SRC.ecec.text}</a></div>
        </dd></div>
        <div><dt>Model assumptions</dt><dd>The 36-month model includes setup and rollout costs in its price floor and payback. Volume, staffing minutes and effects are assumptions. The baseline replay times the work in four stores.</dd></div>
      </dl>
    </section>
  );
}

function Calculator() {
  const [price, setPrice] = useState(TARGET);
  const [lift, setLift] = useState(LIFT.pilotTarget);
  const w = wasteMath({ price, liftPts: lift });
  const cash = cashScenario(price);
  const employerSpend = COHORT.paidMonths * price + COHORT.eligiblePerArm * lift / 100 * 2 * w.drugMonth;
  return (
    <section className="calc" aria-label="What must be true">
      <h2>Check the fee against both sides</h2>
      <p className="sub">Planning arithmetic, not a forecast. Lift means the difference in outcome rates across all eligible starts in each arm. Take-up is assumed at 80%, with three paid months per enrollee.</p>
      <details className="a-method">
        <summary>How the proposal is priced</summary>
        <p><strong>Fee and enrollment.</strong> {money0(TARGET)} is a round offer to test above the modeled cost floor. {money0(REQUIRED_PROGRAM)} tests a higher price. Neither is a signed rate. Three paid months cover the proposed first 12 weeks of support. The 80% enrollment assumption determines how many eligible starts generate fees. Measure actual enrollment before pricing a contract.</p>
        <p><strong>Effect and spend.</strong> The proposed decision threshold is six additional successes per 100 eligible starts. The slider tests other outcomes, including zero. Both two-fill assumptions are examples. One assigns value to earlier fills. The other adds future drug spend. Claims in both arms would replace those quantities.</p>
        <p><strong>Pharmacy cash.</strong> The 36-month example includes {money0(CASH.setup)} for setup and monthly central staffing of {money0(CASH.pilotCentralMonthly)}, {money0(CASH.waveCentralMonthly)} and {money0(CASH.scaleCentralMonthly)} as the pilot grows to {CASH.waveStores} and then {CASH.scaleStores} stores. It discounts monthly cash at {100 * CASH.annualDiscount}% annually divided by 12. Replace these budgets, volumes and discount rate with finance estimates and signed terms.</p>
      </details>
      <div className="calcgrid">
        <fieldset className="a-choice" role="radiogroup">
          <legend>Price per paid service month</legend>
          <div className="seg">
            {PRICES.map((p) => (
              <label key={p.key} className={price === p.value ? 'segbtn on' : 'segbtn'}>
                <input type="radio" name="monthly-fee" checked={price === p.value} onChange={() => setPrice(p.value)} />
                {money2(p.value)} {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label>Lift in week-24 maintenance without a gap over 30 days, across all eligible starts, in points
          <span className="inrow"><input type="range" min="0" max={LIFT.ceiling} step="0.5" value={lift} onChange={(e) => setLift(+e.target.value)} /><b className="mono">{lift}</b></span>
        </label>
      </div>
      <div className="calcout">
        <div><span className="big mono">{money2(Math.round(w.valuePerEligible * 100) / 100)}</span><span className="sub">reclassified drug spend per eligible start, not savings</span></div>
        <div><span className="big mono">{money2(Math.round(w.maxFee * 100) / 100)}</span><span className="sub">proxy per paid month, at 80% take-up and {BILLED_MONTHS} months per enrollee</span></div>
        <div className="hotout"><span className="big mono">{w.liftNeeded.toFixed(2)}</span><span className="sub">points needed to match {money2(price)} on the proxy. Assumed ceiling: {LIFT.ceiling}</span></div>
      </div>
      <p className="verdict" aria-live="polite">{verdict(price, lift, w)}</p>
      <p className="sub">Assume {WASTED_MONTHS} prior fills are reclassified for each additional success: {money0(w.perConverted)} at {money0(w.drugMonth)} per month. That monthly value is one twelfth of {money0(NET_SEMAGLUTIDE_PER_YEAR)}, an aggregate annual net-price estimate for injectable semaglutide from Q1 2025. Actual employer prices vary. <a href={SRC.icer.url} {...ext}>{SRC.icer.text}</a>. Neither the fill assumption nor the {LIFT.ceiling}-point ceiling is measured. At a 40% baseline, 60 in 100 miss the outcome. Assuming one in five of those could be helped gives a 12-point upper scenario. Step 1 replaces these assumptions.</p>
      <div className="calcout">
        <div><span className="big mono">{money0(employerSpend / COHORT.eligiblePerArm)}</span><span className="sub">illustrative added employer spend per eligible start, including fees and two extra fills per success</span></div>
        <div><span className="big mono">{money0(cash.npv3yr)}</span><span className="sub">36-month pharmacy NPV, assuming the staged rollout and signed volume</span></div>
        <div><span className="big mono">{cash.paybackMonth ? `Month ${cash.paybackMonth}` : 'Beyond 36 months'}</span><span className="sub">modeled payback. Employer cap example: {money0(CASH.employerCapPerEligible)} per eligible start</span></div>
      </div>
      <p className="sub">The contract check uses the actual net drug-spend difference plus fees, not this two-fill illustration. Renewal price, volume, term and spend cap must be signed. Pharmacy NPV must also stay nonnegative at measured minutes and 10% higher labor.</p>
    </section>
  );
}

function Coverage() {
  return (
    <div className="cover">
      <p className="a-label">Fewer employers cover GLP-1s for weight</p>
      <ul>
        {COVERAGE.map((c) => (
          <li key={c.key}>
            <span className="cwho">{c.who}</span>
            <span className="ctrack" aria-hidden="true">
              <i className="cline" style={{ left: `${c.to}%`, width: `${c.from - c.to}%` }} />
              <i className="cdot was" style={{ left: `${c.from}%` }} />
              <i className="cdot now" style={{ left: `${c.to}%` }} />
            </span>
            <span className="cval mono">{c.from}% to {c.to}%</span>
            <a className="csrc" href={c.url} {...ext}>{c.source}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Plans() {
  return (
    <div className="page plans">
      <section className="planlead">
        <p className="eyebrow">For employers</p>
        <h1>Would 12 weeks of <span className="hl">pharmacist follow-up</span> earn renewal?</h1>
        <p className="lede">A self-insured employer that already covers GLP-1s for weight pays for every start, including those that stop before a maintenance dose. It could pay pharmacies to follow up with members starting treatment. In one fictional case, the pharmacist faxes the prescriber about <a href={DANA_REQUEST}>Dana’s missing prescription</a> before her refill is due.</p>
        <p>The <a href="#/pilot">proposed pilot</a> would compare follow-up with usual care across all eligible starts. To renew, the share on a maintenance dose at week 24 with no supply gap over 30 days must be at least {LIFT.pilotTarget} percentage points higher with follow-up. Signed terms must fit the employer’s spend cap, and safety and pharmacy finances must pass review.</p>
        <StatementLink />
        <div className="calcout">
          <div><span className="big mono">{money0(TARGET)}</span><span className="sub">proposed price per paid month, with three months per enrollee</span></div>
          <div><span className="big mono">{money0(PLAN_AT_TARGET.cashToDecision)}</span><span className="sub">separate net test commitment if step 1 passes, about {money0(COHORT.grossCost)} gross before fees</span></div>
          <div><span className="big mono">{REPLAY.hours} hours</span><span className="sub">within the existing budget for the baseline review, about {money0(REPLAY.budget)}</span></div>
        </div>
        <h2>Before funding the test</h2>
        <p>A pharmacy program lead and Finance would review prior claims, time the work and agree on terms with a self-insured employer or its PBM. The fees, volumes and effects are planning assumptions. The service has no measured outcomes.</p>
        <p>More starts reaching maintenance may mean more drug spend. Test the proposed fee against the employer’s coverage rules and spend cap. Lower medical costs are not assumed.</p>
        <div className="offset">
          <p className="sub">Estimated difference in annual total cost growth from baseline, GLP-1 starters versus matched controls (2025 dollars per member)</p>
          <ol>
            {OFFSET.map((o, i) => (
              <li key={o.y}><span className="oy">{o.y}</span><span className="otrack"><i style={{ width: `${(o.v / 7071) * 100}%`, animationDelay: `${120 + i * 120}ms` }} /></span><span className="mono ov">+{money0(o.v)}</span></li>
            ))}
          </ol>
          <div className="a-study-source">
            <p>Total costs grew more in each year for GLP-1 starters than for matched controls. The researchers found no significant medical-spending offset in the adherent subgroup. This observational study did not test the proposed service.</p>
            <a href={OFFSET_SOURCE.url} {...ext}>{OFFSET_SOURCE.text}</a>
          </div>
        </div>
        <a href="#/pilot">See the baseline replay and test design.</a>
      </section>

      <Ladder />
      <Calculator />

      <section className="whopays" aria-label="Who pays">
        <article className="mcard">
          <h3>Lead buyer: employers</h3>
          <p>Self-insured employers that already cover GLP-1s for weight, buying through their PBM, and testing whether pharmacist support helps more eligible starts reach maintenance. Coverage-program fit and renewal terms must be agreed in advance.</p>
          <p className="sub">The stop reasons on the Insight page come from 288 adults with overweight or obesity and without type 2 diabetes, 221 of 288 privately insured (<a href={STOP_STUDY.url} {...ext}>{STOP_STUDY.title}</a>). This is context for weight-management support. It does not measure this proposed service.</p>
          <Coverage />
        </article>
        <article className="mcard">
          <h3>Why not a Medicare plan</h3>
          <p>CMS measures days covered by qualifying diabetes medicines. For D08, eligible members need at least two fills on different dates and a treatment period of at least 91 days, subject to CMS exclusions. At least 80% of days must be covered to count as adherent. <a href={SRC.cmsNotes.url} {...ext}>{SRC.cmsNotes.text}, pp. 101–102</a>.</p>
          <p><strong>A denominator example.</strong> Suppose {MEDICARE.eligible} members receive support and {MEDICARE.liftPoints} percentage points more meet that standard. That would be {MEDICARE.extraAdherent} additional adherent members. In a contract with {MEDICARE.measureDenominator.toLocaleString('en-US')} measure-eligible members, {MEDICARE.extraAdherent} divided by {MEDICARE.measureDenominator.toLocaleString('en-US')} would raise the contract rate by {MEDICARE.d08Points} percentage points.</p>
          <p className="sub">The group sizes and improvement are hypothetical. A Star rating depends on other measures and cut points. We have no contract-specific bonus estimate.</p>
        </article>
      </section>

      <div className="pcards">
        <article className="mcard">
          <h3>What the employer buys</h3>
          <ul className="plist">{BUNDLE.map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="sub">Three paid months per enrollee. At 80% take-up: 1,380 eligible starts, 1,104 enrolled, 3,312 paid months and $99,360 in fees at $30.</p>
        </article>
        <article className="mcard">
          <h3>What it gets every month</h3>
          <ul className="plist">{RECORD.map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="sub">Aggregate and de-identified. No member-level data.</p>
        </article>
        <article className="mcard">
          <h3>Who is enrolled</h3>
          <ul className="plist">
            <li>Employer-paid, commercially insured members only</li>
            <li>Medicare, Medicaid and other federal program members are not enrolled, and never get a manufacturer copay coupon (<a href={SRC.oig.url} {...ext}>HHS OIG</a>)</li>
            <li>No manufacturer funding unless Legal separately approves it</li>
          </ul>
          <p className="sub">The synthetic work list illustrates a broader store workflow. It is not the employer test cohort. No real patients are enrolled.</p>
        </article>
        <article className="mcard">
          <h3>What it does not get</h3>
          <ul className="plist">{NOT.map((l) => <li key={l}>{l}</li>)}</ul>
        </article>
      </div>

      <section className="anchors">
        <h2>Market context, not a price for this service</h2>
        <ul>
          {ANCHORS.map((x) => (
            <li key={x.key}>
              <span className="big mono">{x.value}</span>
              <span className="sub">{x.unit}</span>
              <span>{x.text}. <a href={x.url} {...ext}>{x.source}</a></span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
