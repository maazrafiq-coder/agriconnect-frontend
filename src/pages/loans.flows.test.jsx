import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: null, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/api', async (orig) => stubApi(await orig()));
import * as api from '../lib/api';
import LoansPage from './LoansPage';
import BankPortal from './BankPortal';
import MyLoansTab from '../components/loans/MyLoansTab';
import OperatorPledgesTab from '../components/warehouse-operator/OperatorPledgesTab';
import { HowItWorksTab } from '../components/warehouse/HowItWorksTab';
import AdminEloan from '../components/admin/AdminEloan';

const product = { id: 'p1', name: 'Harvest Loan', status: 'ACTIVE', structure: 'CONVENTIONAL', financingPct: 60, minAmount: 50000, maxAmount: 5000000, annualRatePct: 18, minTenureMonths: 3, maxTenureMonths: 9, repaymentType: 'BULLET', processingFeePct: 0, processingFeeFixed: 1000, otherCharges: [], eligibleRoles: ['FARMER'], eligibleCommodities: ['rice'], requiredDocuments: ['Land record'], insuranceRequired: false, institution: { id: 'b1', name: 'Test Bank' } };
const receipt = { id: 'r1', receiptNumber: 'DWR-1', commodity: 'Rice', quantityTons: 10, status: 'ACTIVE', warehouse: { name: 'Multan Store' } };
const eligible = { eligible: true, problems: [], collateralTons: 10, pricePerTon: 100000, collateralValue: 1000000, financingPct: 60, eligibleAmount: 600000, warehouse: { name: 'Multan Store' }, storageEndsOn: '2027-12-01' };
const loan = (o = {}) => ({ id: 'l1', applicationId: 'a1', loanNumber: 'LN-1', status: 'ACTIVE', structure: 'CONVENTIONAL', principal: 500000, disbursedAmount: 500000, totalPaid: 0, tenureMonths: 6, productName: 'Harvest Loan', institution: { name: 'Test Bank' }, borrower: { profile: { fullName: 'Ali Khan' } },
  outstanding: { principal: 500000, markup: 45000, charges: 0, total: 545000 }, nextPayment: { number: 1, dueDate: '2027-06-30', amount: 545000 }, overdueAmount: 0, overdueDays: 0, schedule: [], payments: [], entries: [], disputes: [], terms: { annualRatePct: 18, repaymentType: 'BULLET' }, borrowerConfirmedAt: '2027-01-01', pledge: { status: 'PLEDGED', quantityTons: 10 }, receipt: { ...receipt }, ...o });
const app = (o = {}) => ({ id: 'a1', applicationNumber: 'LAP-1', status: 'SUBMITTED', institution: { name: 'Test Bank' }, requestedAmount: 500000, requestedTenureMonths: 6, collateralTons: 10, assessedPricePerTon: 100000, assessedValue: 1000000, eligibleAmount: 600000, purpose: 'Seed', productSnapshot: product, documents: [], events: [], warnings: [], receipt: { ...receipt, warehouse: { name: 'Multan Store', city: 'Multan', isVerified: true } }, borrower: { role: 'FARMER', profile: { fullName: 'Ali Khan' } }, loan: null, ...o });
const wrap = (ui, at = '/') => render(<MemoryRouter initialEntries={[at]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); auth.user = { id: 'u1', role: 'farmer' }; api.apiGetLoanProducts.mockResolvedValue({ enabled: true, products: [product] }); api.apiGetMyReceipts.mockResolvedValue([receipt]); });

describe('eLoan page', () => {
  it('says so while eLoan is switched off, and offers no products', async () => {
    api.apiGetLoanProducts.mockResolvedValue({ enabled: false, products: [] });
    wrap(<LoansPage />);
    expect(await screen.findByText('eLoan is not open yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply/ })).toBeNull();
  });
  it('does not offer Apply to a buyer', async () => {
    auth.user = { id: 'u2', role: 'buyer' };
    wrap(<LoansPage />);
    expect(await screen.findByText('Harvest Loan')).toBeInTheDocument();
    expect(screen.getByText(/open to farmer and trader accounts/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply for/ })).toBeNull();
  });

  async function fill(user) {
    wrap(<LoansPage />);
    await user.click(await screen.findByRole('button', { name: 'Apply for Harvest Loan' }));
    await screen.findByText(/borrow up to ₨600,000/);
    await user.type(screen.getByLabelText(/Amount you need/), '500000');
    await user.type(screen.getByLabelText(/how many months/), '6');
    await user.type(screen.getByLabelText(/money is for/), 'Seed and fertiliser');
  }
  it('needs the required document and both statements, then submits once and shows the server reference', async () => {
    const user = userEvent.setup();
    api.apiCheckLoanEligibility.mockResolvedValue(eligible);
    const saved = { id: 'a1', requestedAmount: 500000, requestedTenureMonths: 6, productId: 'p1', receiptId: 'r1' };
    api.apiCreateLoanApplication.mockResolvedValue(saved);
    api.apiSubmitLoanApplication.mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValue({ ...saved, applicationNumber: 'LAP-2027-000001' });
    await fill(user);
    const next = screen.getByRole('button', { name: /review/i });
    await user.click(next);
    expect(await screen.findByRole('alert')).toHaveTextContent('Add this document: Land record.');
    await user.upload(screen.getByLabelText('Land record'), new File(['x'], 'land.pdf', { type: 'application/pdf' }));
    await user.click(next);
    expect(screen.getByRole('alert')).toHaveTextContent('Tick both statements');
    await user.click(screen.getByLabelText(/These goods are mine/)); await user.click(screen.getByLabelText(/may see my identity details/));
    await user.click(next);
    expect(api.apiCreateLoanApplication).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Submit application' }));
    await waitFor(() => expect(api.apiSubmitLoanApplication).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Application submitted')).toBeNull(); // it failed: no success screen
    await user.click(await screen.findByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('Application submitted')).toBeInTheDocument();
    expect(screen.getByText(/LAP-2027-000001/)).toBeInTheDocument();
    expect(api.apiCreateLoanApplication).toHaveBeenCalledTimes(1); // the retry reused the same draft and file
    expect(api.apiAddLoanDocument).toHaveBeenCalledTimes(1);
  });
  it('shows why goods cannot be used and blocks the review', async () => {
    const user = userEvent.setup();
    api.apiCheckLoanEligibility.mockResolvedValue({ ...eligible, eligible: false, problems: ['These goods are already pledged.'] });
    wrap(<LoansPage />);
    await user.click(await screen.findByRole('button', { name: 'Apply for Harvest Loan' }));
    expect(await screen.findByText('These goods are already pledged.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(screen.queryByRole('button', { name: 'Submit application' })).toBeNull();
  });
});

describe('My loans', () => {
  it('shows server totals, and a reported payment is described as waiting for the bank', async () => {
    const user = userEvent.setup();
    api.apiGetMyLoans.mockResolvedValue({ totals: { outstanding: 545000, applied: 1, approved: 1, active: 1, settled: 0, borrowed: 500000, repaid: 0, overdue: 0, upcoming: 545000 }, applications: [], loans: [loan()] });
    api.apiGetLoanApplication.mockResolvedValue(app({ status: 'ACCEPTED', loan: { id: 'l1' } })); api.apiGetLoan.mockResolvedValue(loan());
    api.apiReportLoanPayment.mockResolvedValue(loan({ payments: [{ id: 'x', paymentNumber: 'LPY-1', reference: 'TRX-55', amount: 45000, status: 'REPORTED', paidOn: '2027-01-10', documents: [] }] }));
    wrap(<MyLoansTab />);
    await user.click(await screen.findByRole('button', { name: 'Open loan LN-1' }));
    await user.click(await screen.findByRole('button', { name: 'Report a payment' }));
    const amount = screen.getByLabelText(/Amount paid/); await user.clear(amount); await user.type(amount, '45000');
    await user.type(screen.getByLabelText(/receipt reference/), 'TRX-55');
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(screen.getByText(/balance changes once the bank confirms/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send to the bank' }));
    expect(await screen.findByText('Waiting for confirmation')).toBeInTheDocument();
    expect(api.apiReportLoanPayment).toHaveBeenCalledWith('l1', expect.objectContaining({ amount: 45000, reference: 'TRX-55' }), null, expect.any(String));
  });
  it('never presents an approved application as money received', async () => {
    api.apiGetMyLoans.mockResolvedValue({ totals: {}, loans: [], applications: [app({ status: 'APPROVED', approvedAmount: 400000 })] });
    wrap(<MyLoansTab />);
    expect(await screen.findByText('Approved, not disbursed')).toBeInTheDocument();
  });
});

describe('Bank portal', () => {
  const mine = (o = {}, memberRole = 'APPROVER') => ({ memberRole, institution: { id: 'b1', name: 'Test Bank', status: 'APPROVED', licenceExpiresAt: '2099-01-01', documents: [], members: [], offersConventional: true, ...o } });
  beforeEach(() => { auth.user = { id: 'b', role: 'bank' }; api.apiGetMyInstitution.mockResolvedValue(mine()); api.apiBankApplications.mockResolvedValue([app()]); api.apiBankApplication.mockResolvedValue(app()); api.apiBankLoans.mockResolvedValue({ totals: {}, loans: [loan()] }); });
  const openLoan = async (user, l) => { api.apiBankLoans.mockResolvedValue({ totals: {}, loans: [l] }); api.apiBankLoan.mockResolvedValue(l); wrap(<BankPortal />, '/bank-portal?tab=loans'); await user.click(await screen.findByRole('button', { name: 'Open loan LN-1' })); await screen.findByRole('dialog'); };

  it('asks an unregistered bank for its details and shows no lending tabs', async () => {
    api.apiGetMyInstitution.mockResolvedValue({ institution: null, memberRole: null });
    wrap(<BankPortal />);
    expect(await screen.findByRole('heading', { name: 'Register your bank' })).toBeInTheDocument();
    expect(api.apiBankLoans).not.toHaveBeenCalled();
    expect(screen.queryByText('Applications')).toBeNull();
  });
  it('a preparer cannot approve; an approver can, with the terms they entered', async () => {
    const user = userEvent.setup();
    api.apiGetMyInstitution.mockResolvedValue(mine({}, 'PREPARER'));
    const { unmount } = wrap(<BankPortal />, '/bank-portal?tab=applications');
    await user.click(await screen.findByRole('button', { name: 'Open application LAP-1' }));
    expect(await screen.findByText('An approver or manager makes the decision.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    unmount();
    api.apiGetMyInstitution.mockResolvedValue(mine());
    wrap(<BankPortal />, '/bank-portal?tab=applications');
    await user.click(await screen.findByRole('button', { name: 'Open application LAP-1' }));
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialogs = screen.getAllByRole('dialog'); const d = within(dialogs[dialogs.length - 1]);
    await user.click(d.getByRole('button', { name: 'Approve' }));
    expect(await d.findByRole('alert')).toHaveTextContent('Enter the processing fee');
    await user.type(d.getByLabelText(/Processing fee/), '1000');
    await user.click(d.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.apiBankApplicationAction).toHaveBeenCalledWith('a1', 'approve', expect.objectContaining({ approvedAmount: 500000, approvedTenureMonths: 6, annualRatePct: 18, processingFee: 1000 })));
  });
  it('the person who entered a disbursement cannot confirm it; someone else can', async () => {
    const user = userEvent.setup();
    const l = loan({ status: 'DISBURSEMENT_PREPARED', disbursementPreparedAt: '2027-01-01T00:00:00Z', disbursementReference: 'T-1', preparedByMe: true });
    await openLoan(user, l);
    expect(await screen.findByText(/someone else must confirm it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm disbursement' })).toBeNull();
  });
  it('confirms exactly the disbursement that was shown', async () => {
    const user = userEvent.setup();
    await openLoan(user, loan({ status: 'DISBURSEMENT_PREPARED', disbursementPreparedAt: '2027-01-01T00:00:00Z', disbursementReference: 'T-1', preparedByMe: false }));
    await user.click(await screen.findByRole('button', { name: 'Confirm disbursement' }));
    const all = screen.getAllByRole('button', { name: 'Confirm disbursement' });
    await user.click(all[all.length - 1]);
    await waitFor(() => expect(api.apiBankLoanAction).toHaveBeenCalledWith('l1', 'disbursement/confirm', { preparedAt: '2027-01-01T00:00:00Z' }));
  });
  it('warns not to send money before the warehouse has confirmed the goods', async () => {
    await openLoan(userEvent.setup(), loan({ status: 'AWAITING_DISBURSEMENT', pledge: { status: 'HELD', quantityTons: 10 } }));
    expect(await screen.findByText(/Do not send the money yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record disbursement' })).toBeNull();
  });
  it('a suspended bank can still record payments but not lend', async () => {
    api.apiGetMyInstitution.mockResolvedValue(mine({ status: 'SUSPENDED' }, 'MANAGER'));
    api.apiBankProducts.mockResolvedValue([product]);
    const user = userEvent.setup();
    await openLoan(user, loan());
    expect(await screen.findByRole('button', { name: 'Record payment' })).toBeInTheDocument();
    expect(screen.getByText('Your bank is suspended')).toBeInTheDocument();
  });
});

describe('Warehouse and admin', () => {
  it('the warehouse confirms goods without seeing the loan amount', async () => {
    const user = userEvent.setup();
    api.apiGetWarehousePledges.mockResolvedValue([{ id: 'pl1', applicationId: 'a1', status: 'HELD', quantityTons: 10, needsAcknowledgement: true, bank: 'Test Bank', borrower: 'Ali Khan', receipt, warehouse: { name: 'Multan Store' }, releases: [], events: [], loan: { id: 'l1' }, createdAt: '2027-01-01' }]);
    const { container } = wrap(<OperatorPledgesTab />);
    await user.click(await screen.findByRole('button', { name: 'Confirm goods held' }));
    expect(container.textContent).not.toMatch(/₨/);
    const all = screen.getAllByRole('button', { name: 'Confirm goods held' }); await user.click(all[all.length - 1]);
    await waitFor(() => expect(api.apiConfirmPledge).toHaveBeenCalledWith('pl1'));
  });
  it('admin sees loans but gets no control over terms or money', async () => {
    const user = userEvent.setup();
    api.apiAdminLoanOverview.mockResolvedValue({ totals: {}, loans: [loan()], applications: [], disputes: [], pledges: [] });
    api.apiAdminLoanApplication.mockResolvedValue({ application: app({ status: 'ACCEPTED' }), loan: loan() });
    wrap(<AdminEloan />);
    await user.click(await screen.findByRole('button', { name: 'Open LN-1' }));
    await screen.findByText('Repayment schedule');
    expect(screen.queryByRole('button', { name: /approve|verify|waive|settle|charge/i })).toBeNull();
  });
  it('the warehouse guide names no bank, rate or percentage (none is a real partner)', () => {
    const { container } = render(<HowItWorksTab />);
    expect(container.textContent).not.toMatch(/ZTBL|HBL|NBP|MCB|Alfalah|\d+\s?%/);
  });
});
