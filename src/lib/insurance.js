// Words, dates and amounts for eInsurance. Premiums, totals and cover come from the server; nothing is calculated here.
import { pkr } from './loans';

export { pkr, day, moment, tonnes, todayInput } from './loans';

export const CATEGORY = { CROP: 'Crop', TRANSPORT: 'Transport', WAREHOUSE: 'Stored goods' };
export const RISK = {
  FLOOD: 'Flood', DROUGHT: 'Drought', EXCESS_RAIN: 'Excess rain', HAIL: 'Hail', FROST: 'Frost', WINDSTORM: 'Windstorm', DISEASE: 'Crop disease', PESTS: 'Pests', FIRE: 'Fire', TRANSIT_DAMAGE: 'Damage in transit', ACCIDENTAL_LOSS: 'Accidental loss',
  THEFT: 'Theft', VEHICLE_ACCIDENT: 'Vehicle accident', WATER_DAMAGE: 'Water damage', NATURAL_DISASTER: 'Natural disaster', STRUCTURAL_DAMAGE: 'Damage to the building', OTHER: 'Something else',
};
export const RISKS = {
  CROP: ['FLOOD', 'DROUGHT', 'EXCESS_RAIN', 'HAIL', 'FROST', 'WINDSTORM', 'DISEASE', 'PESTS', 'FIRE'], TRANSPORT: ['TRANSIT_DAMAGE', 'ACCIDENTAL_LOSS', 'THEFT', 'FIRE', 'VEHICLE_ACCIDENT', 'WATER_DAMAGE'], WAREHOUSE: ['FIRE', 'THEFT', 'FLOOD', 'NATURAL_DISASTER', 'STRUCTURAL_DAMAGE', 'PESTS'],
};
export const SEASON = { KHARIF: 'Kharif', RABI: 'Rabi', ZAID: 'Zaid' };
export const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Kashmir'];
export const TENURE = { OWNED: 'Owned', LEASED: 'Leased', SHARED: 'Shared crop' };
export const structureName = (s) => (s === 'ISLAMIC' ? 'Takaful' : 'Conventional');
export const contribution = (s) => (s === 'ISLAMIC' ? 'Contribution' : 'Premium');

// [label, tone]: tones match <Badge type>
export const QUOTE_STATUS = {
  REQUESTED: ['Waiting for a quotation', 'blue'], INFO_REQUESTED: ['More information needed', 'gold'], QUOTED: ['Quotation received', 'green'], SELECTED: ['Chosen', 'green'], DECLINED: ['Declined by insurer', 'red'], CLOSED: ['Closed', 'gray'], EXPIRED: ['Expired', 'gray'],
};
export const POLICY_STATUS = {
  APPLIED: ['Application sent', 'blue'], UNDERWRITING: ['Insurer reviewing', 'blue'], PAYMENT_DUE: ['Payment due', 'gold'], PAYMENT_REPORTED: ['Insurer checking payment', 'gold'], AWAITING_POLICY: ['Paid, waiting for policy', 'gold'],
  ACTIVE: ['Policy issued', 'green'], EXPIRED: ['Ended', 'gray'], REJECTED: ['Refused', 'red'], CANCELLED: ['Cancelled', 'gray'],
};
export const CLAIM_STATUS = {
  SUBMITTED: ['Claim sent', 'blue'], UNDER_REVIEW: ['Insurer reviewing', 'blue'], INFO_REQUESTED: ['More information needed', 'gold'], ASSESSMENT: ['Being assessed', 'blue'], APPROVED: ['Approved, not paid yet', 'gold'],
  PARTIALLY_APPROVED: ['Partly approved, not paid yet', 'gold'], REJECTED: ['Refused', 'red'], SETTLED: ['Paid', 'green'], WITHDRAWN: ['Withdrawn', 'gray'],
};
export const PAY_STATUS = { REPORTED: ['Insurer checking', 'gold'], VERIFIED: ['Confirmed', 'green'], REJECTED: ['Not received', 'red'] };
export const PRODUCT_STATUS = { DRAFT: ['Draft', 'gray'], ACTIVE: ['Published', 'green'], SUSPENDED: ['Paused', 'gold'], WITHDRAWN: ['Withdrawn', 'red'] };
export const FEE_STATUS = { NONE: ['No fee', 'gray'], PENDING: ['Due once the policy is issued', 'gray'], DUE: ['Due', 'gold'], REPORTED: ['AgriConnect checking', 'gold'], PAID: ['Paid', 'green'], WAIVED: ['Waived', 'green'] };
export const COMPLAINT_STATUS = { OPEN: ['Open', 'gold'], RESOLVED: ['Closed', 'green'] };
export const PENDING = ['APPLIED', 'UNDERWRITING', 'PAYMENT_DUE', 'PAYMENT_REPORTED', 'AWAITING_POLICY'];
export const CLAIM_OPEN = ['SUBMITTED', 'UNDER_REVIEW', 'INFO_REQUESTED', 'ASSESSMENT'];

const EVENTS = {
  REQUESTED: 'Quotation requested', QUOTED: 'Quotation sent', DECLINED: 'Request declined', NOT_CHOSEN: 'Another insurer was chosen', APPLIED: 'Application sent', INFO_REQUESTED: 'Insurer asked for information', INFO_PROVIDED: 'Applicant replied', ACCEPTED: 'Application accepted',
  REJECTED: 'Refused', PAYMENT_REPORTED: 'Payment reported', PAYMENT_VERIFIED: 'Payment confirmed by the insurer', PAYMENT_NOT_RECEIVED: 'Payment not received', ISSUED: 'Policy issued', EXPIRED: 'Ended', CANCELLED: 'Cancelled', CANCELLATION_REQUESTED: 'Cancellation requested', LOAN_LINKED: 'Linked to a loan',
  PLATFORM_FEE_REPORTED: 'AgriConnect fee reported', PLATFORM_FEE_PAID: 'AgriConnect fee received', PLATFORM_FEE_WAIVED: 'AgriConnect fee waived', PLATFORM_FEE_NOT_RECEIVED: 'AgriConnect fee not received', SUBMITTED: 'Claim sent', UNDER_REVIEW: 'Review started', ASSESSMENT_ARRANGED: 'Inspection arranged',
  ASSESSED: 'Assessment recorded', APPROVED: 'Claim approved', PARTIALLY_APPROVED: 'Claim partly approved', SETTLED: 'Claim paid', SETTLEMENT_RECEIVED: 'Claimant received the payment', REOPENED: 'Reopened', DOCUMENT_ADDED: 'Document added', COMPLAINT: 'Complaint sent', WITHDRAWN: 'Withdrawn',
};
export const eventName = (t) => EVENTS[t] || t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ');
export const riskNames = (l = [], other) => [...l.map((r) => RISK[r] || r), other].filter(Boolean).join(', ');
export const title = (s = '') => s.replace(/\b\w/g, (c) => c.toUpperCase());
export const list = (l, none = 'Any') => (l?.length ? l.map(title).join(', ') : none);
export const indicative = (p) => [p.indicativeRatePct != null && `about ${p.indicativeRatePct}% of the insured value`, p.minPremium != null && `at least ${pkr(p.minPremium)}`].filter(Boolean).join(', ') || 'In the quotation';
export const daysOf = (from, to) => (from && to ? Math.round((new Date(to) - new Date(from)) / 86400000) + 1 : 0);

/** An early hint only. The server checks every product again. */
export function whyNot(p, f) {
  if (f.commodity && p.commodities.length && !p.commodities.some((c) => c.toLowerCase() === f.commodity.trim().toLowerCase())) return `Does not cover ${f.commodity}`;
  if (f.value > 0 && f.value < p.minSumInsured) return `Starts at a value of ${pkr(p.minSumInsured)}`;
  if (f.value > p.maxSumInsured) return `Covers a value of up to ${pkr(p.maxSumInsured)}`;
  if (f.days > 0 && f.days < p.minDays) return `Needs at least ${p.minDays} days of cover`;
  if (f.days > p.maxDays) return `Covers up to ${p.maxDays} days`;
  if (f.season && p.seasons.length && !p.seasons.includes(f.season)) return 'Does not cover this season';
  return null;
}
