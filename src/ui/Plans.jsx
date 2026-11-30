import React, { useState } from 'react';
import { ANCHORS, COVERAGE } from '../engine/payer.js';
import { BILLED_MONTHS, CASH, COHORT, FLOOR, LIFT, MEDICARE, MINUTES, PLAN_AT_TARGET, PRICES, REQUIRED_PROGRAM, REPLAY, SRC, TARGET, WASTED_MONTHS, cashScenario, laborPerMember, wasteMath } from '../engine/employerCase.js';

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
const OFFSET_SOURCE = { text: 'Prime Therapeutics, 3-year cost study, Apr 2026. 10,094 members on GLP-1s against 29,570 matched controls', url: 'https://www.primetherapeutics.com/documents/d/primetherapeutics/pt_glp-1-obesity-treatment-3-year-cost-offset-study-with-non-glp1-pb-trends' };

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
      <dl className="a-chart-notes">
        <div><dt>Labor cost</dt><dd>Median wages are divided by 0.70 because wages account for 70% of employer cost.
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
      <p className="sub">Planning arithmetic, not a forecast. Lift is measured across all eligible starts. Take-up is assumed at 80%, with three paid months per enrollee.</p>
      <div className="calcgrid">
        <div className="seg" role="radiogroup" aria-label="Price per paid service month">
          {PRICES.map((p) => (
            <label key={p.key} className={price === p.value ? 'segbtn on' : 'segbtn'}>
              <input type="radio" name="monthly-fee" checked={price === p.value} onChange={() => setPrice(p.value)} />
              {money2(p.value)} {p.label}
            </label>
          ))}
        </div>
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
      <p className="sub">Assume {WASTED_MONTHS} prior fills are reclassified for each additional success: {money0(w.perConverted)} at {money0(w.drugMonth)} a month (<a href={SRC.phti.url} {...ext}>{SRC.phti.text}</a>). Neither the fill assumption nor the {LIFT.ceiling}-point ceiling is measured. The ceiling assumes a 40% baseline and 20% of failures are fixable. Step 1 replaces these assumptions.</p>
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
        <h1>First check whether pharmacist GLP-1 support <span className="hl">earns a test</span>.</h1>
        <p className="lede">Reserve 120 hours within the existing budget, about {money0(REPLAY.budget)}, to replay claims, time the work and secure employer terms. The head of Pharmacy Evolution would own the decision with Finance. This is a proposal with no outcome evidence. All costs, volumes and effects below are planning assumptions.</p>
        <div className="calcout">
          <div><span className="big mono">{money0(TARGET)}</span><span className="sub">proposed price per paid month, with three months per enrollee</span></div>
          <div><span className="big mono">{money0(PLAN_AT_TARGET.cashToDecision)}</span><span className="sub">separate net test commitment if step 1 passes, about {money0(COHORT.grossCost)} gross before fees</span></div>
          <div><span className="big mono">6 points</span><span className="sub">proposed week-24 continuation bar. Terms, spend, safety and cash must also pass</span></div>
        </div>
        <h2>A service for employers that already cover the drug</h2>
        <p>Self-insured employers, through their PBM if useful. More starts reaching maintenance may mean more drug spend. The buyer must accept the service under its coverage rules and agree to a spend cap. Lower medical costs are not assumed.</p>
        <div className="offset">
          <p className="sub">Total cost of care above matched members not on a GLP-1, per member per year</p>
          <ol>
            {OFFSET.map((o, i) => (
              <li key={o.y}><span className="oy">{o.y}</span><span className="otrack"><i style={{ width: `${(o.v / 7071) * 100}%`, animationDelay: `${120 + i * 120}ms` }} /></span><span className="mono ov">+{money0(o.v)}</span></li>
            ))}
          </ol>
          <div className="a-study-source">
            <p>Prime found higher total costs in each year. Medical spend was not lower, even in adherent members. This matched observational study did not test the proposed service.</p>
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
          <p className="sub">The stop reasons on the Insight page come from 288 adults with overweight or obesity and without type 2 diabetes, about 77% privately insured (<a href={SRC.cleveland.url} {...ext}>{SRC.cleveland.text}</a>). This is context for weight-management support. It does not measure this proposed service.</p>
          <Coverage />
        </article>
        <article className="mcard">
          <h3>Why not a Medicare plan</h3>
          <p>A Medicare plan is an alternate planning scenario, not part of the employer cohort. Per contract, at the {money2(TARGET)} target:</p>
          <ul className="plist">
            <li>About {MEDICARE.extraAdherent} extra adherent members, or +{MEDICARE.d08Points} points on the diabetes adherence measure (D08), which CMS publishes in whole percents</li>
            <li>About {money0(MEDICARE.feePerAdherent)} in fees per extra adherent member, {money0(MEDICARE.costPerAdherentWithDrug)} with the added drug</li>
            <li>About {Math.round(MEDICARE.starts)} starts, {MEDICARE.eligible} enter D08. Fees and extra drug total {money0(MEDICARE.totalCost)}</li>
            <li>Break-even needs an added {MEDICARE.addedChancePoints} percentage-point chance of crossing 4 Stars. The actual chance is unknown, and the bonus is modeled three years later</li>
            <li>About {MEDICARE.contractsFor500Stores} contracts to fill 500 stores</li>
          </ul>
          <p className="sub">From the planning model. Measure rules: <a href={SRC.cmsNotes.url} {...ext}>{SRC.cmsNotes.text}</a>.</p>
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
