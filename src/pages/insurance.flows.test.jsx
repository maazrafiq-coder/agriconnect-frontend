import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: null, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/api', async (orig) => stubApi(await orig()));
import * as api from '../lib/api';
import InsurancePage from './InsurancePage';
import InsurerPortal from './InsurerPortal';
import RequestModal from '../components/insurance/RequestModal';
import PolicyModal from '../components/insurance/PolicyModal';
import ClaimModal from '../components/insurance/ClaimModal';
import InsurerPolicyModal from '../components/insurer/InsurerPolicyModal';
import InsurerClaimModal from '../components/insurer/InsurerClaimModal';
import AdminInsurance from '../components/admin/AdminInsurance';
import AdminInstitutions from '../components/admin/AdminInstitutions';
import BankLoanModal from '../components/bank/BankLoanModal';

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const product = (o = {}) => ({
  id: 'p1', category: 'WAREHOUSE', name: 'Stored goods cover', structure: 'CONVENTIONAL', risks: ['FIRE', 'THEFT'], otherRisks: null, coverage: 'Loss by fire or theft.', exclusions: 'Slow spoilage.', commodities: ['Rice'], regions: [], seasons: [], minSumInsured: 1000, maxSumInsured: 5000000, minDays: 1, maxDays: 365,
  indicativeRatePct: 1, minPremium: null, deductible: '5% of each loss', requiredDocuments: ['Stock photograph'], claimsProcess: 'Keep the damaged goods.', claimNoticeDays: 7, areaTrigger: null, institution: { id: 'i1', name: 'Test Insurer', licenceNumber: 'L-1', licenceAuthority: 'Test regulator' }, ...o,
});
const goods = { id: 'r1', receiptNumber: 'DWR-1', label: 'DWR-1', detail: '10 tons, Multan', commodity: 'Rice', quantityTons: 10, value: 1000000, covers: [], loans: [] };
const quote = (o = {}) => ({ id: 'q1', status: 'QUOTED', institution: { id: 'i1', name: 'Test Insurer' }, product: product(), sumInsured: 900000, premium: 9000, tax: 1440, insurerFee: 200, total: 10640, deductible: '5% of each loss', coverFrom: day(0), coverTo: day(59), coverage: 'Loss by fire or theft.', exclusions: 'Slow spoilage.', validUntil: day(0), quotedAt: '2027-01-01T00:00:00.000Z', events: [], ...o });
const request = (o = {}) => ({ id: 'rq1', requestNumber: 'IQR-1', category: 'WAREHOUSE', commodity: 'Rice', quantityTons: 10, declaredValue: 1000000, coverFrom: day(0), coverTo: day(59), risks: [], subject: { receiptNumber: 'DWR-1' }, details: {}, documents: [], quotes: [quote()], platformFee: 500, ...o });
const policy = (o = {}) => ({
  id: 'po1', applicationNumber: 'IPA-1', policyNumber: null, status: 'APPLIED', category: 'WAREHOUSE', insurer: { id: 'i1', name: 'Test Insurer' }, commodity: 'Rice', quantityTons: 10, sumInsured: 900000, premium: 9000, tax: 1440, insurerFee: 200, total: 10640, coverFrom: day(-5), coverTo: day(59), daysLeft: null, coverStarted: true,
  terms: { productName: 'Stored goods cover', structure: 'CONVENTIONAL', risks: ['FIRE'], coverage: 'Loss by fire.', exclusions: 'Slow spoilage.', deductible: '5%', claimsProcess: 'Keep the damaged goods.', claimNoticeDays: 7 }, subject: {}, details: {}, payments: [], documents: [], events: [], claims: [], complaints: [], claimCount: 0, loan: null, platformFee: 500, platformFeeStatus: 'PENDING',
  applicant: { name: 'Ali Khan', role: 'FARMER' }, ...o,
});
const issued = (o = {}) => policy({ status: 'ACTIVE', policyNumber: 'POL-1', issuedAt: day(-5), daysLeft: 59, policyDocumentId: 'd1', platformFeeStatus: 'DUE', platformFeeInstructions: 'AgriConnect account TEST-9', ...o });
const claim = (o = {}) => ({ id: 'c1', claimNumber: 'ICL-1', status: 'SUBMITTED', basis: 'INDIVIDUAL', incidentType: 'FIRE', incidentDate: day(-1), location: 'Multan', description: 'A fire damaged part of the stored rice.', estimatedLoss: 200000, insurer: { name: 'Test Insurer' }, policy: { policyNumber: 'POL-1', risks: ['FIRE'], coverage: 'x', exclusions: 'y' }, documents: [], events: [], riskListed: true, otherClaims: [], applicant: { name: 'Ali Khan' }, ...o });
const wrap = (ui, at = '/insurance') => render(<MemoryRouter initialEntries={[at]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>);
const totals = { policies: 0, active: 0, expired: 0, pending: 0, insuredValue: 0, premiumPaid: 0, endingSoon: 0, claims: 0, claimsOpen: 0, claimsSettled: 0, claimsPaid: 0 };

beforeEach(() => {
  vi.clearAllMocks(); auth.user = { id: 'u1', role: 'farmer' };
  api.apiGetInsuranceProducts.mockResolvedValue({ enabled: true, notice: 'AgriConnect is not an insurer.', platformFee: 500, products: [product()] });
  api.apiInsuranceSubjects.mockResolvedValue([goods]);
  api.apiGetMyInsurance.mockResolvedValue({ totals, requests: [], policies: [], claims: [] });
});

describe('eInsurance page', () => {
  it('says so while eInsurance is off', async () => {
    api.apiGetInsuranceProducts.mockResolvedValue({ enabled: false, products: [] });
    wrap(<InsurancePage />);
    expect(await screen.findByText('eInsurance is not open yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ask for/ })).toBeNull();
  });
  it('sends guests to log in, and offers nothing to a warehouse account', async () => {
    const user = userEvent.setup();
    auth.user = { id: 'w', role: 'warehouse' };
    const { unmount } = wrap(<InsurancePage />);
    expect(await screen.findByText(/open to buyer and seller accounts/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ask for a quotation/ })).toBeNull();
    unmount(); auth.user = null;
    wrap(<InsurancePage />);
    expect(await screen.findByText(/processing fee of ₨500 when a policy is issued/)).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Details of Stored goods cover' }));
    expect(screen.getByText('Slow spoilage.')).toBeInTheDocument();
  });
  it('asks for quotations: details, consent, review, then one request with the document', async () => {
    const user = userEvent.setup();
    api.apiRequestQuotes.mockResolvedValue({ id: 'rq1', requestNumber: 'IQR-2027-000001' });
    wrap(<InsurancePage />);
    await user.click(await screen.findByRole('button', { name: 'Ask for a quotation: Stored goods cover' }));
    await waitFor(() => expect(screen.getByLabelText(/Value of the goods/)).toHaveValue(1000000)); // from the receipt
    const next = screen.getByRole('button', { name: /review/i });
    await user.click(next);
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the last day of cover.');
    await user.type(screen.getByLabelText('Last day of cover'), day(30));
    await user.upload(screen.getByLabelText('Stock photograph'), new File(['x'], 'stock.png', { type: 'image/png' }));
    await user.click(next);
    expect(screen.getByRole('alert')).toHaveTextContent('Tick the statement');
    await user.click(screen.getByLabelText(/These details are true/));
    await user.click(next);
    expect(api.apiRequestQuotes).not.toHaveBeenCalled();
    expect(await screen.findByText(/You are not insured, and nothing is owed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/IQR-2027-000001/)).toBeInTheDocument();
    expect(api.apiRequestQuotes).toHaveBeenCalledTimes(1);
    expect(api.apiRequestQuotes.mock.calls[0][0]).toMatchObject({ category: 'WAREHOUSE', subjectId: 'r1', quantityTons: 10, declaredValue: 1000000, productIds: ['p1'], consent: true });
    expect(api.apiAddInsuranceRequestDocument).toHaveBeenCalledWith('rq1', 'Stock photograph', expect.any(File));
  });
  it('stops early when the insurer does not cover these goods', async () => {
    const user = userEvent.setup();
    api.apiInsuranceSubjects.mockResolvedValue([{ ...goods, commodity: 'Wheat' }]);
    wrap(<InsurancePage />, '/insurance?category=WAREHOUSE&subject=r1');
    expect(await screen.findByText(/Does not cover Wheat/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Last day of cover'), day(30));
    await user.click(screen.getByLabelText(/Test Insurer: Stored goods cover/));
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/does not cover wheat/);
  });
  it('lists what is waiting for the customer', async () => {
    api.apiGetMyInsurance.mockResolvedValue({ totals: { ...totals, active: 1 }, requests: [request()], policies: [policy({ status: 'PAYMENT_DUE', paymentDueBy: day(3) })], claims: [claim({ status: 'SETTLED', settlementAmount: 150000 })] });
    wrap(<InsurancePage />, '/insurance?tab=my');
    expect(await screen.findByText('1 quotation(s) for IQR-1')).toBeInTheDocument();
    expect(screen.getByText(/Pay ₨10,640 to Test Insurer/)).toBeInTheDocument();
    expect(screen.getByText(/Did ₨150,000 for claim ICL-1 arrive/)).toBeInTheDocument();
  });
});

describe('choosing, paying and claiming', () => {
  it('shows premium, tax, fees, total and the AgriConnect fee separately, and needs the cover to be read', async () => {
    const user = userEvent.setup();
    api.apiGetInsuranceRequest.mockResolvedValue(request());
    api.apiSelectQuote.mockResolvedValue({ policyId: 'po1', applicationNumber: 'IPA-1' });
    wrap(<RequestModal id="rq1" onClose={() => {}} onOpenPolicy={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Read cover and apply to Test Insurer' }));
    const box = screen.getByRole('dialog', { name: /Apply to Test Insurer/ });
    for (const t of ['₨9,000', '₨1,440', '₨200', '₨10,640', '₨500']) expect(within(box).getByText(t)).toBeInTheDocument();
    expect(within(box).getByText('AgriConnect processing fee (separate)')).toBeInTheDocument();
    await user.click(within(box).getByRole('button', { name: /review/i }));
    expect(within(box).getByRole('alert')).toHaveTextContent('Tick the box');
    await user.click(within(box).getByLabelText(/I have read what is covered/));
    await user.click(within(box).getByRole('button', { name: /review/i }));
    await user.click(await screen.findByRole('button', { name: 'Send application' }));
    expect(await screen.findByText('You are not insured yet.')).toBeInTheDocument();
    expect(api.apiSelectQuote).toHaveBeenCalledWith('q1', { quotedAt: '2027-01-01T00:00:00.000Z', platformFee: 500 });
  });
  it('reports a payment and never calls it confirmed', async () => {
    const user = userEvent.setup();
    api.apiGetPolicy.mockResolvedValue(policy({ status: 'PAYMENT_DUE', paymentDueBy: day(3), paymentInstructions: 'Test Insurer account TEST-1' }));
    wrap(<PolicyModal id="po1" onClose={() => {}} onOpenClaim={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'I have paid' }));
    await user.type(screen.getByLabelText('Bank reference'), 'TRX-77');
    await user.click(screen.getByRole('button', { name: /review/i }));
    await user.click(await screen.findByRole('button', { name: 'Send to the insurer' }));
    expect(await screen.findByText(/checks that the money arrived. You are not insured yet/)).toBeInTheDocument();
    expect(api.apiReportPremium).toHaveBeenCalledWith('po1', expect.objectContaining({ amount: 10640, reference: 'TRX-77' }), null, expect.any(String));
  });
  it('makes a claim on an issued policy, and refuses a date outside the cover', async () => {
    const user = userEvent.setup();
    api.apiGetPolicy.mockResolvedValue(issued());
    api.apiSubmitClaim.mockResolvedValue({ id: 'c1', claimNumber: 'ICL-2027-000001' });
    wrap(<PolicyModal id="po1" onClose={() => {}} onOpenClaim={() => {}} />);
    expect(await screen.findByText('AgriConnect processing fee: ₨500')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Make a claim' }));
    await user.selectOptions(screen.getByLabelText('What happened?'), 'FIRE');
    const when = screen.getByLabelText('Date it happened');
    await user.type(when, day(-20)); await user.type(screen.getByLabelText('Where?'), 'Multan store'); await user.type(screen.getByLabelText(/Estimated loss/), '200000');
    await user.type(screen.getByLabelText('Describe what happened'), 'A fire damaged part of the stored rice.');
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(await screen.findByText(/This policy covers/)).toBeInTheDocument();
    await user.clear(when); await user.type(when, day(-1));
    await user.click(screen.getByRole('button', { name: /review/i }));
    await user.click(await screen.findByRole('button', { name: 'Send claim' }));
    expect(await screen.findByText(/ICL-2027-000001/)).toBeInTheDocument();
    expect(api.apiSubmitClaim).toHaveBeenCalledTimes(1);
  });
  it('shows a server refusal instead of success', async () => {
    const user = userEvent.setup();
    api.apiGetClaim.mockResolvedValue(claim({ status: 'SETTLED', settlementAmount: 1000, settlementReference: 'S-1', settledOn: day(0) }));
    api.apiClaimAction.mockRejectedValue(new Error('There is no settlement to confirm.'));
    wrap(<ClaimModal id="c1" onClose={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Yes, I received it' }));
    await user.click(await screen.findByRole('button', { name: 'I received it' }));
    expect(await screen.findByText(/no settlement to confirm/)).toBeInTheDocument();
  });
});

describe('insurer', () => {
  beforeEach(() => { auth.user = { id: 'i', role: 'insurance' }; });
  it('asks a new insurer to register the company, in insurance words', async () => {
    api.apiGetMyInstitution.mockResolvedValue({ institution: null });
    wrap(<InsurerPortal />, '/insurer-portal');
    expect(await screen.findByText('Register your company')).toBeInTheDocument();
    expect(screen.getByLabelText('Insurance licence number')).toBeInTheDocument();
    expect(screen.queryByText(/bank/i)).toBeNull();
  });
  it('confirms a payment only as an approver or manager', async () => {
    const user = userEvent.setup();
    const pay = { id: 'pay1', kind: 'PREMIUM', status: 'REPORTED', amount: 10640, paidOn: day(0), reference: 'TRX-77', documents: [] };
    api.apiInsurerPolicy.mockResolvedValue(policy({ status: 'PAYMENT_REPORTED', payments: [pay] }));
    const { unmount } = wrap(<InsurerPolicyModal id="po1" canSell onClose={() => {}} />);
    expect(await screen.findByText(/An approver or manager must confirm it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yes, received' })).toBeNull();
    unmount();
    wrap(<InsurerPolicyModal id="po1" decider canSell onClose={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Yes, received' }));
    await user.click(await screen.findByRole('button', { name: 'Money received' }));
    await waitFor(() => expect(api.apiInsurerPolicyAction).toHaveBeenCalledWith('po1', 'payments/pay1', { outcome: 'RECEIVED' }));
  });
  it('does not let the person who assessed a claim approve it', async () => {
    api.apiInsurerClaim.mockResolvedValue(claim({ status: 'ASSESSMENT', assessedLoss: 150000, assessedByMe: true }));
    const { unmount } = wrap(<InsurerClaimModal id="c1" decider onClose={() => {}} />);
    expect(await screen.findByText(/another approver or manager must approve it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    unmount();
    const user = userEvent.setup();
    api.apiInsurerClaim.mockResolvedValue(claim({ status: 'ASSESSMENT', assessedLoss: 150000, assessedByMe: false }));
    wrap(<InsurerClaimModal id="c1" decider onClose={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    await user.type(screen.getByLabelText(/Reason/), 'Loss confirmed');
    await user.click(screen.getByRole('button', { name: 'Approve claim' }));
    await waitFor(() => expect(api.apiInsurerClaimAction).toHaveBeenCalledWith('c1', 'decision', { decision: 'APPROVE', amount: 150000, reason: 'Loss confirmed' }));
  });
});

describe('administrator and bank', () => {
  const o = { totals: { ...totals, insurers: 1 }, fees: { due: 0, reported: 500, paid: 0, waived: 0 }, byInsurer: [], policies: [issued({ platformFeeStatus: 'REPORTED', platformFeeReference: 'FEE-1' })], claims: [claim()], complaints: [] };
  it('can turn the processing fee off, and must say how to pay it when on', async () => {
    const user = userEvent.setup();
    api.apiAdminInsuranceOverview.mockResolvedValue(o);
    api.apiAdminInsuranceConfig.mockResolvedValue({ enabled: false, config: { feeEnabled: true, feeAmount: 500, feeInstructions: '', valueFlagPct: 25, notice: 'AgriConnect is not an insurer.' } });
    wrap(<AdminInsurance />);
    await user.click(await screen.findByRole('tab', { name: 'Settings' }));
    expect(await screen.findByText('Explain how to pay the fee.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save settings' })).toBeDisabled();
    await user.click(screen.getByLabelText('Charge the processing fee'));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() => expect(api.apiAdminSaveInsuranceConfig).toHaveBeenCalledWith(expect.objectContaining({ feeEnabled: false })));
    await user.click(screen.getByRole('button', { name: 'Turn on eInsurance' }));
    expect(api.apiAdminSetEinsurance).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(api.apiAdminSetEinsurance).toHaveBeenCalledWith(true));
  });
  it('can check a processing fee but has no way to decide a claim', async () => {
    const user = userEvent.setup();
    api.apiAdminInsuranceOverview.mockResolvedValue(o); api.apiAdminPolicy.mockResolvedValue(o.policies[0]); api.apiAdminClaim.mockResolvedValue(claim({ status: 'ASSESSMENT' }));
    wrap(<AdminInsurance />);
    await user.click(await screen.findByRole('button', { name: 'Open POL-1' }));
    expect(await screen.findByRole('button', { name: 'Fee received' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close/i }));
    await user.click(screen.getByRole('tab', { name: 'Claims (1)' }));
    await user.click(screen.getByRole('button', { name: 'Open ICL-1' }));
    expect(await screen.findByText('Only Test Insurer can decide this claim.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve|refuse|settle/i })).toBeNull();
  });
  it('approves an insurer in insurance words', async () => {
    const user = userEvent.setup();
    api.apiAdminInstitution.mockResolvedValue({ id: 'i1', type: 'INSURER', name: 'Test Insurer', status: 'SUBMITTED', documents: [], members: [], history: [], offersConventional: true });
    wrap(<AdminInstitutions focusId="i1" />);
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(screen.getByText('The company can publish products and offer insurance.')).toBeInTheDocument();
  });
  it('lets the bank rely on a linked policy when it updates the insurance', async () => {
    const user = userEvent.setup();
    api.apiBankLoan.mockResolvedValue({ id: 'l1', applicationId: 'a1', loanNumber: 'LN-1', status: 'ACTIVE', structure: 'CONVENTIONAL', principal: 5, tenureMonths: 6, outstanding: { principal: 5, markup: 0, charges: 0, total: 5 }, terms: { insuranceRequired: true }, insuranceMissing: true, insuranceReference: 'OLD-1', insuranceValidUntil: day(-3), insurancePolicies: [{ id: 'po1', policyNumber: 'POL-1', insurer: 'Test Insurer', status: 'ACTIVE', sumInsured: 900000, coverTo: day(59) }], schedule: [], payments: [], entries: [], disputes: [], borrower: { profile: { fullName: 'Ali' } }, pledge: { status: 'PLEDGED', quantityTons: 10 } });
    wrap(<BankLoanModal loanId="l1" decider canLend onClose={() => {}} />);
    expect(await screen.findByText('The required insurance is missing or has ended')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Update insurance' }));
    await user.click(screen.getByRole('button', { name: 'Save insurance' }));
    await waitFor(() => expect(api.apiBankSetInsurance).toHaveBeenCalledWith('l1', { insurancePolicyId: 'po1' }));
  });
});
