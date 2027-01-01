// Words, dates and amounts for eLoan. All figures come from the server; nothing is calculated here.
export const pkr = (n) => `₨${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
export const day = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
// A moment in time (unlike a due date, which is a calendar day).
export const moment = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const todayInput = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10); // Pakistan
export const tonnes = (n) => `${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 3 })} tons`;

// [label, tone]: tones match <Badge type>
export const APPLICATION_STATUS = {
  DRAFT: ['Draft', 'gray'], SUBMITTED: ['Submitted', 'blue'], UNDER_REVIEW: ['Bank reviewing', 'blue'], INFO_REQUESTED: ['More information needed', 'gold'], APPROVED: ['Approved, not disbursed', 'gold'],
  ACCEPTED: ['Agreement accepted', 'green'], REJECTED: ['Not approved', 'red'], WITHDRAWN: ['Withdrawn', 'gray'], EXPIRED: ['Approval expired', 'gray'], CANCELLED: ['Cancelled', 'gray'],
};
export const LOAN_STATUS = {
  AWAITING_DISBURSEMENT: ['Waiting for disbursement', 'gold'], DISBURSEMENT_PREPARED: ['Disbursement to confirm', 'gold'], ACTIVE: ['Active', 'blue'], DEFAULTED: ['In default', 'red'], SETTLED: ['Fully settled', 'green'], CANCELLED: ['Cancelled', 'gray'],
};
export const PAYMENT_STATUS = { REPORTED: ['Waiting for the bank', 'gold'], VERIFIED: ['Confirmed', 'green'], REJECTED: ['Not confirmed', 'red'], REVERSED: ['Reversed', 'red'] };
export const SCHEDULE_STATUS = { PLANNED: ['Planned', 'gray'], PAID: ['Paid', 'green'], OVERDUE: ['Overdue', 'red'], DUE: ['Due today', 'gold'], PART_PAID: ['Part paid', 'gold'], UPCOMING: ['Upcoming', 'gray'] };
export const PRODUCT_STATUS = { DRAFT: ['Draft', 'gray'], ACTIVE: ['Published', 'green'], SUSPENDED: ['Paused', 'gold'], WITHDRAWN: ['Withdrawn', 'gray'] };
export const PLEDGE_STATUS = { HELD: ['On hold', 'gold'], PLEDGED: ['Pledged', 'blue'], RELEASED: ['Released', 'green'] };
export const INSTITUTION_STATUS = { DRAFT: ['Not submitted', 'gray'], SUBMITTED: ['Waiting for approval', 'gold'], INFO_REQUESTED: ['More information needed', 'gold'], APPROVED: ['Approved', 'green'], REJECTED: ['Not approved', 'red'], SUSPENDED: ['Suspended', 'red'] };
export const MEMBER_ROLES = { MANAGER: 'Manager', APPROVER: 'Approver', PREPARER: 'Preparer' };

const EVENTS = {
  SUBMITTED: 'Application submitted', REVIEW_STARTED: 'Bank started its review', INFO_REQUESTED: 'Bank asked for more information', INFO_PROVIDED: 'More information provided', APPROVED: 'Approved by the bank', REJECTED: 'Not approved', WITHDRAWN: 'Withdrawn',
  EXPIRED: 'Approval expired', BANK_DOCUMENT_ADDED: 'Bank added a document', AGREEMENT_ACCEPTED: 'Agreement accepted', PLEDGE_CONFIRMED: 'Warehouse confirmed the goods are held', DISBURSEMENT_PREPARED: 'Disbursement entered, waiting for a second person',
  DISBURSED: 'Disbursement confirmed by the bank', FUNDS_RECEIVED: 'Borrower confirmed the money arrived', LOAN_CANCELLED: 'Loan cancelled before disbursement', PAYMENT_REPORTED: 'Payment reported', PAYMENT_VERIFIED: 'Payment confirmed by the bank',
  PAYMENT_REJECTED: 'Payment not confirmed', PAYMENT_REVERSED: 'Payment reversed', CHARGE_ADDED: 'Charge added', AMOUNT_WAIVED: 'Amount waived', MARKED_DEFAULT: 'Marked as in default', DEFAULT_CLEARED: 'Default cleared', SETTLEMENT_PREPARED: 'Settlement entered, waiting for a second person',
  SETTLED: 'Fully settled', PARTIAL_RELEASE_INSTRUCTED: 'Bank released part of the goods', GOODS_PARTLY_RELEASED: 'Warehouse released part of the goods', GOODS_RELEASED: 'Warehouse released the goods', DISPUTE_RAISED: 'Dispute raised', DISPUTE_RESOLVED: 'Dispute resolved by AgriConnect',
  KYC_VIEWED: 'Bank viewed identity details', KYC_DOCUMENT_OPENED: 'Bank opened an identity document',
};
export const eventLabel = (type) => EVENTS[type] || type.toLowerCase().replace(/_/g, ' ');

// Islamic financing is described as profit, never interest.
// Quality readings taken by the warehouse, with readable names: grainLength -> Grain length
export const qualityRows = (m) => Object.entries(m || {}).filter(([, v]) => v != null && typeof v !== 'object')
  .map(([k, v]) => [k.replace(/([A-Z])/g, (c) => ` ${c.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase()), String(v)]);
export const costWord = (structure) => (structure === 'ISLAMIC' ? 'Profit' : 'Markup');
export const structureLabel = (p) => (p?.structure === 'ISLAMIC' ? `Islamic${p.islamicMode ? ` (${p.islamicMode})` : ''}` : 'Conventional');
export function repaymentLabel(p) {
  if (p?.repaymentType === 'BULLET') return 'One payment at the end';
  if (p?.repaymentType === 'INSTALMENTS') return p.instalmentEveryMonths === 1 ? 'Monthly instalments' : `Instalments every ${p.instalmentEveryMonths} months`;
  return 'Schedule agreed with the bank';
}
export function feeLabel(p) {
  const parts = [p.processingFeePct > 0 && `${p.processingFeePct}% processing fee`, p.processingFeeFixed > 0 && `${pkr(p.processingFeeFixed)} processing fee`, ...(p.otherCharges || []).map((c) => `${c.label} ${pkr(c.amount)}`)].filter(Boolean);
  return parts.join(', ') || 'None';
}
