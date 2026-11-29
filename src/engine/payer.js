// Public price and evidence anchors for the employer view. Each was read in its primary source:
// the Evernorth, chain, BHI, Prime and Cleveland Clinic items on 2026-11-22, the CNBC, Mercer and
// WTW items on 2026-11-27. No outcome number from an assumed rate appears here.
const CNBC = 'https://www.cnbc.com/2026/10/27/glp1-drug-coverage-weight-loss-options.html';
const MERCER = 'https://www.mercer.com/en-us/insights/us-health-news/2026-survey-employers-doubled-down-on-health-benefit-cost-management/';

export const ANCHORS = [
  { key: 'broker', value: '$65 to $100', unit: 'reported monthly program cost', text: 'Weight programs such as coaching, quoted by Marsh. A different service and billing base from this proposal. $150 or more per participating employee when the vendor also prescribes', source: 'CNBC, Oct 27, 2026', url: CNBC },
  { key: 'required', value: '24%', unit: 'of large employers that cover GLP-1s for weight', text: 'require members to join a formal program, such as lifestyle coaching, to get the drug. Up from 15% in 2025', source: 'Mercer 2026 survey', url: MERCER },
  { key: 'enreach', value: 'Fee paid', unit: 'amount not public', text: 'Evernorth EnReachRx pays participating retail pharmacies a professional service fee for GLP-1 dose and side-effect support', source: 'Evernorth, May 2, 2025', url: 'https://www.evernorth.com/articles/new-evernorth-enreachrx-model-expands-its-suite-glp-1-solutions-works-improve-patient' },
  { key: 'free', value: '$0', unit: 'to the patient today', text: 'A national pharmacy chain offers pharmacist GLP-1 support at no additional cost in about 9,000 stores. The question is who pays for it', source: 'The chain\'s press release, Aug 5, 2026', url: 'https://www.cvshealth.com/news/company-news/cvs-health-enhances-its-direct-to-consumer-weight-management-offerings.html' },
];

// Fewer employers cover GLP-1s for weight. Two surveys, two definitions of employer, both named.
export const COVERAGE = [
  { key: 'wtw', who: 'Employers with more than 100 employees', from: 57, to: 53, source: 'WTW survey, via CNBC, Oct 27, 2026', url: CNBC },
  { key: 'mercer', who: 'Large employers, 500 or more employees', from: 49, to: 41, source: 'Mercer 2026 survey', url: MERCER },
];

export const WHY_STOP = [
  { value: 'More than 30%', text: 'of new starts stopped within 4 weeks, while the dose was still going up. Most did not reach 12 weeks', source: 'Blue Health Intelligence issue brief, May 2024, commercial claims', url: 'https://www.bcbs.com/sites/default/files/BHI_Issue_Brief_GLP1_Trends.pdf' },
  { value: '47.6%', text: 'of stops in one clinic chart review were financial (denial, coupon end, cost). Side effects 14.6%, shortage 11.8%', source: 'Gasoyan et al., Obesity, via Cleveland Clinic, Mar 2026', url: 'https://consultqd.clevelandclinic.org/cost-side-effects-top-reasons-for-quitting-glp-1s-for-obesity' },
  { value: 'No offset', text: 'in medical spend at 3 years, even in adherent members. Total cost of care stayed $4,490 higher in year 3', source: 'Prime Therapeutics 3-year cost study, Apr 2026', url: 'https://www.primetherapeutics.com/documents/d/primetherapeutics/pt_glp-1-obesity-treatment-3-year-cost-offset-study-with-non-glp1-pb-trends' },
];
