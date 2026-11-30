// The employer case in numbers. Inputs are public figures or labeled assumptions, and every derived
// figure is computed here so a reviewer can rerun it. Cash flows reproduce the 36-month planning
// model. Medicare comparison figures are stated planning inputs, not observed results.
// Sources were read in the primary source on 2026-11-27. Lift figures are inputs to arithmetic,
// never results: the desk has no outcome data until a pilot.

export const SRC = {
  rph: { text: 'BLS, pharmacists, median pay May 2025', url: 'https://www.bls.gov/ooh/healthcare/pharmacists.htm' },
  tech: { text: 'BLS, pharmacy technicians, median pay May 2025', url: 'https://www.bls.gov/ooh/healthcare/pharmacy-technicians.htm' },
  ecec: { text: 'BLS, employer costs for employee compensation, June 2026', url: 'https://www.bls.gov/opub/ted/2026/compensation-costs-for-private-industry-workers-averaged-46-89-per-hour-worked-in-june-2026.htm' },
  icer: { text: 'ICER obesity evidence report, December 2025', url: 'https://icer.org/wp-content/uploads/2025/12/ICER_Obesity_Final-Report_For-Publication_121625-1.pdf' },
  bhi: { text: 'Blue Health Intelligence, May 2024', url: 'https://www.bcbs.com/sites/default/files/BHI_Issue_Brief_GLP1_Trends.pdf' },
  oig: { text: 'HHS OIG special advisory bulletin on copay coupons, Sept 2014', url: 'https://oig.hhs.gov/documents/special-advisory-bulletins/878/SAB_Copayment_Coupons.pdf' },
  cmsNotes: { text: 'CMS 2027 Star Ratings Technical Notes', url: 'https://www.cms.gov/files/document/2027-star-ratings-technical-notes.pdf#page=110' },
};

// Demo assumptions, edition 2026-11-27. Public wages and drug costs are source anchors.
// Every volume, staffing allowance, effect, uptake rate and contract price below is hypothetical.
export const WAGE = { pharmacist: 67.75, technician: 22, wageShare: 0.7 };
export const MINUTES = { pharmacist: 6, technician: 8 };
export const loadedHourly = (median) => median / WAGE.wageShare;
export function laborPerMember(minutes = MINUTES) {
  return (minutes.pharmacist * loadedHourly(WAGE.pharmacist) + minutes.technician * loadedHourly(WAGE.technician)) / 60;
}
export const TARGET = 30;
export const REQUIRED_PROGRAM = 65;
export const NET_SEMAGLUTIDE_PER_YEAR = 6829;
export const WASTED_MONTHS = 2;
export const BILLED_MONTHS = 3;
export const LIFT = { baseline: 40, target: 46, pilotTarget: 6, ceiling: 12 };
export const CEILING_PARTS = { notReaching: 0.6, storeFixable: 0.2 };
export const PILOT = {
  stores: 92, perArm: 46, perStore: 30, icc: 0.02, baseline: 0.4, target: 0.46,
  scaleBar: 0.06, oneSided: 0.8, outcomeWeek: 24, decisionMonth: 16,
  eligiblePerStoreMonth: 5, enrollmentMonths: 6, uptake: 0.8,
};
export const CASH = {
  months: 36, annualDiscount: 0.1, setupMonth: 4, setup: 150000,
  pilotCentralMonthly: 10000, waveCentralMonthly: 25000, scaleCentralMonthly: 60000,
  waveMonth: 17, scaleMonth: 23, waveStores: 100, scaleStores: 500,
  paidStartsPerStoreMonth: 5, laborStress: 0.1, employerCapPerEligible: 150,
};
export const REPLAY = { hours: 120, budget: 120 * loadedHourly(WAGE.pharmacist) };
const activeMonths = (month, first, last) => Math.max(0, Math.min(month, last) - Math.max(first, month - BILLED_MONTHS + 1) + 1);
export const datedRows = Array.from({ length: CASH.months }, (_, i) => {
  const month = i + 1;
  const first = CASH.setupMonth + 1;
  const last = first + PILOT.enrollmentMonths - 1;
  const pilotPaid = PILOT.perArm * PILOT.eligiblePerStoreMonth * PILOT.uptake * activeMonths(month, first, last);
  const renewalPaid = CASH.paidStartsPerStoreMonth * (
    CASH.waveStores * activeMonths(month, CASH.waveMonth, CASH.months)
    + (CASH.scaleStores - CASH.waveStores) * activeMonths(month, CASH.scaleMonth, CASH.months)
  );
  const central = month >= CASH.scaleMonth ? CASH.scaleCentralMonthly : month >= CASH.waveMonth ? CASH.waveCentralMonthly : month >= CASH.setupMonth ? CASH.pilotCentralMonthly : 0;
  return { month, pilotPaid, renewalPaid, paid: pilotPaid + renewalPaid, fixed: central + (month === CASH.setupMonth ? CASH.setup : 0) };
});
const npv = (flows) => flows.reduce((total, cash, i) => total + cash / (1 + CASH.annualDiscount / 12) ** (i + 1), 0);
export const exactFloor = laborPerMember() + npv(datedRows.map((r) => r.fixed)) / npv(datedRows.map((r) => r.paid));
export const FLOOR = Math.ceil(exactFloor * 100) / 100;
export const STRESS_FLOOR = Math.ceil((exactFloor + laborPerMember() * CASH.laborStress) * 100) / 100;
export function cashScenario(price, labor = laborPerMember()) {
  const flows = datedRows.map((r) => r.paid * (price - labor) - r.fixed);
  let total = 0;
  const cumulative = flows.map((cash) => (total += cash));
  const decisionFlows = flows.slice(0, PILOT.decisionMonth);
  const fullPaid = CASH.scaleStores * CASH.paidStartsPerStoreMonth * BILLED_MONTHS;
  return {
    npv3yr: npv(flows), paybackMonth: cumulative.findIndex((c, i) => i + 1 > CASH.setupMonth && c >= 0) + 1 || null,
    cashToDecision: -cumulative[PILOT.decisionMonth - 1], noRenewalNpv: npv(decisionFlows),
    peakFunding: -Math.min(0, ...cumulative), monthlyAtScale: fullPaid * (price - labor) - CASH.scaleCentralMonthly,
    monthlyAt100: CASH.waveStores * CASH.paidStartsPerStoreMonth * BILLED_MONTHS * (price - labor) - CASH.waveCentralMonthly,
  };
}
export const PLAN_AT_TARGET = cashScenario(TARGET);
export const COHORT = (() => {
  const eligiblePerArm = PILOT.perArm * PILOT.eligiblePerStoreMonth * PILOT.enrollmentMonths;
  const enrolled = eligiblePerArm * PILOT.uptake;
  const paidMonths = enrolled * BILLED_MONTHS;
  const fees = paidMonths * TARGET;
  const extraSuccesses = eligiblePerArm * PILOT.scaleBar;
  const extraDrug = extraSuccesses * 2 * NET_SEMAGLUTIDE_PER_YEAR / 12;
  const labor = paidMonths * laborPerMember();
  const central = datedRows.slice(0, PILOT.decisionMonth).reduce((n, r) => n + r.fixed, 0) - CASH.setup;
  return { eligiblePerArm, enrolled, paidMonths, fees, extraSuccesses, extraDrug, labor, central,
    grossCost: CASH.setup + central + labor, employerSpend: fees + extraDrug,
    spendPerEligible: (fees + extraDrug) / eligiblePerArm };
})();

// A reclassification proxy, never cash savings. Lift uses ALL eligible starts (ITT).
// Only the enrolled 80% are billed. Convert eligible-start value to a paid-month denominator.
export function wasteMath({ price, liftPts }) {
  const drugMonth = NET_SEMAGLUTIDE_PER_YEAR / 12;
  const perConverted = WASTED_MONTHS * drugMonth;
  const valuePerEligible = (liftPts / 100) * perConverted;
  return { drugMonth, perConverted, valuePerEligible,
    maxFee: valuePerEligible / (PILOT.uptake * BILLED_MONTHS),
    liftNeeded: 100 * price * PILOT.uptake * BILLED_MONTHS / perConverted };
}
export const PRICES = [
  { key: 'floor', value: FLOOR, label: 'dated floor' },
  { key: 'target', value: TARGET, label: 'target' },
  { key: 'required', value: REQUIRED_PROGRAM, label: 'higher fee, hypothetical' },
];
// Hypothetical measure-eligible service group and full contract denominator.
const medicareServiceGroup = 250;
const medicareAdherenceChange = 0.06;
const medicareContractMembers = 25000;
const extraAdherent = medicareServiceGroup * medicareAdherenceChange;
export const MEDICARE = {
  eligible: medicareServiceGroup, liftPoints: 100 * medicareAdherenceChange,
  measureDenominator: medicareContractMembers, extraAdherent,
  d08Points: 100 * extraAdherent / medicareContractMembers,
};

function erf(x) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
const Z80 = 0.8416212335729143;
// Probability of clearing the observed lift bar alone. Full contract/cash decision probability unknown.
export function power(p = PILOT) {
  const de = 1 + (p.perStore - 1) * p.icc;
  const n = p.perArm * p.perStore;
  const se = Math.sqrt(de * (p.baseline * (1 - p.baseline) + p.target * (1 - p.target)) / n);
  const lift = p.target - p.baseline;
  return { de, n, se, pScale: 1 - phi((p.scaleBar - lift) / se), pStop: phi(Z80 - lift / se) };
}
