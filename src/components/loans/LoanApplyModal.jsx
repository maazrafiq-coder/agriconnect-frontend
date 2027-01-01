// Details → review → submitted. The draft is saved and its documents uploaded only on confirm;
// after a dropped connection, trying again continues the same draft instead of making a second one.
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiAddLoanDocument, apiCheckLoanEligibility, apiCreateLoanApplication, apiGetMyReceipts, apiSubmitLoanApplication, apiUpdateLoanApplication } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import useRequestId from '../../lib/useRequestId';
import { describeError } from '../../lib/errors';
import { Alert, LoadingState, RequestFlowModal, SummaryRows } from '../ui';
import { costWord, day, feeLabel, pkr, qualityRows, repaymentLabel, structureLabel, tonnes } from '../../lib/loans';
import { Check, Facts, FileInput, Input, Select, fileProblem } from './shared';

export default function LoanApplyModal({ products, productId: firstProduct, receiptId: firstReceipt, draft, onClose }) {
  const { openLogin } = useAuth();
  const [productId, setProductId] = useState(draft?.productId || firstProduct || products[0]?.id || '');
  const [receipts, setReceipts] = useState(null);
  const [receiptId, setReceiptId] = useState(draft?.receiptId || firstReceipt || '');
  const [check, setCheck] = useState(null); // { loading } | { error } | the server's answer
  const [amount, setAmount] = useState(draft ? String(draft.requestedAmount) : '');
  const [months, setMonths] = useState(draft ? String(draft.requestedTenureMonths) : '');
  const [purpose, setPurpose] = useState(draft?.purpose || '');
  const [files, setFiles] = useState({});
  const [declared, setDeclared] = useState(false);
  const [consent, setConsent] = useState(false);
  const product = products.find((p) => p.id === productId);
  const receipt = (receipts || []).find((r) => r.id === receiptId);
  const saved = useRef({ id: draft?.id || null, uploaded: new Map() });
  const requestKey = useRequestId('loan-draft'); // one draft per dialog; later attempts update it
  const existing = useMemo(() => new Set((draft?.documents || []).filter((d) => d.kind === 'BORROWER_DOCUMENT').map((d) => d.label.toLowerCase())), [draft]);

  useEffect(() => {
    apiGetMyReceipts().then((r) => {
      const list = (Array.isArray(r) ? r : []).filter((x) => x.status !== 'RELEASED');
      setReceipts(list);
      setReceiptId((v) => v || (list.length === 1 ? list[0].id : ''));
    }).catch(() => setReceipts([]));
  }, []);
  useEffect(() => {
    if (!productId || !receiptId) { setCheck(null); return undefined; }
    let stale = false;
    setCheck({ loading: true });
    apiCheckLoanEligibility(productId, receiptId).then((r) => !stale && setCheck(r)).catch((e) => !stale && setCheck({ error: describeError(e).message }));
    return () => { stale = true; };
  }, [productId, receiptId]);

  const needed = product?.requiredDocuments || [];
  const validate = () => {
    if (!product) return 'Choose a financing product.';
    if (!receipt) return 'Choose the goods you want to use.';
    if (!check || check.loading) return 'Wait while we check your goods.';
    if (check.error) return check.error;
    if (!check.eligible) return check.problems[0];
    const a = Number(amount);
    if (!(a >= product.minAmount && a <= check.eligibleAmount)) return `Enter an amount between ${pkr(product.minAmount)} and ${pkr(check.eligibleAmount)}.`;
    const m = Number(months);
    if (!Number.isInteger(m) || m < product.minTenureMonths || m > product.maxTenureMonths) return `Choose between ${product.minTenureMonths} and ${product.maxTenureMonths} months.`;
    if (purpose.trim().length < 3) return 'Say what the money is for.';
    const missing = needed.find((d) => !files[d] && !existing.has(d.toLowerCase()));
    if (missing) return `Add this document: ${missing}.`;
    const bad = Object.values(files).map(fileProblem).find(Boolean);
    if (bad) return bad;
    if (!declared || !consent) return 'Tick both statements to continue.';
    return null;
  };

  const submit = async () => {
    const data = { productId, receiptId, requestedAmount: Number(amount), requestedTenureMonths: Number(months), purpose: purpose.trim() };
    if (saved.current.id) await apiUpdateLoanApplication(saved.current.id, data);
    else {
      const created = await apiCreateLoanApplication(data, requestKey());
      saved.current.id = created.id;
      // The reply to an earlier attempt may have been lost: bring that draft up to date.
      if (Number(created.requestedAmount) !== data.requestedAmount || created.requestedTenureMonths !== data.requestedTenureMonths || created.productId !== productId || created.receiptId !== receiptId) await apiUpdateLoanApplication(created.id, data);
    }
    for (const [label, file] of Object.entries(files)) {
      if (!file || saved.current.uploaded.get(label) === file) continue;
      await apiAddLoanDocument(saved.current.id, label, file);
      saved.current.uploaded.set(label, file);
    }
    return apiSubmitLoanApplication(saved.current.id);
  };

  const form = (
    <div>
      <Select id="loan-product" label="Bank and product" value={productId} onChange={setProductId} options={products.map((p) => [p.id, `${p.institution.name}: ${p.name}`])} />
      {receipts === null ? <LoadingState label="Loading your stored goods…" /> : receipts.length === 0
        ? <Alert tone="warn" title="No stored goods yet">You need goods in an AgriConnect warehouse, with a warehouse receipt, before you can apply.</Alert>
        : <Select id="loan-receipt" label="Goods to use as security" value={receiptId} onChange={setReceiptId}
            options={[['', 'Choose stored goods'], ...receipts.map((r) => [r.id, `${r.commodity}${r.variety ? ` (${r.variety})` : ''}, ${r.quantityTons} tons, ${r.warehouse?.name || 'warehouse'}, ${r.receiptNumber}`])]} />}
      {check?.loading && <div role="status" style={{ fontSize: 13, marginBottom: 12 }}>Checking your goods…</div>}
      {check?.error && <Alert tone="danger" style={{ marginBottom: 12 }}>{check.error}</Alert>}
      {check && !check.loading && !check.error && (check.eligible
        ? (
          <Alert tone="success" title={`You may be able to borrow up to ${pkr(check.eligibleAmount)}`} style={{ marginBottom: 14 }}>
            {tonnes(check.collateralTons)} at {pkr(check.pricePerTon)} a ton is {pkr(check.collateralValue)}. This bank finances {check.financingPct}%. The bank makes the final decision.
          </Alert>
        )
        : <Alert tone="warn" title="These goods cannot be used for this product" style={{ marginBottom: 14 }}><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{check.problems.map((p) => <li key={p}>{p}</li>)}</ul></Alert>)}
      {receipt?.qualityMetrics && Object.keys(receipt.qualityMetrics).length > 0 && (
        <div style={{ marginBottom: 14 }}><Facts rows={qualityRows(receipt.qualityMetrics)} /></div>
      )}
      {product && (
        <>
          <Input id="loan-amount" label="Amount you need (₨)" type="number" min="0" value={amount} onChange={setAmount} hint={check?.eligible ? `From ${pkr(product.minAmount)} to ${pkr(check.eligibleAmount)}` : `Minimum ${pkr(product.minAmount)}`} />
          <Input id="loan-months" label="For how many months" type="number" min={product.minTenureMonths} max={product.maxTenureMonths} value={months} onChange={setMonths} hint={`${product.minTenureMonths} to ${product.maxTenureMonths} months. ${repaymentLabel(product)}.`} />
          <Input id="loan-purpose" label="What the money is for" value={purpose} onChange={setPurpose} maxLength={500} />
          {needed.map((d, i) => <FileInput key={d} id={`loan-doc-${i}`} label={d} file={files[d]} onChange={(f) => setFiles((s) => ({ ...s, [d]: f }))} hint={existing.has(d.toLowerCase()) ? 'Already added. Choose a file only to add another.' : undefined} />)}
          <Check checked={declared} onChange={setDeclared} label="These goods are mine and are not sold, listed for sale or pledged anywhere else." />
          <Check checked={consent} onChange={setConsent} label={`${product.institution.name} may see my identity details and documents to review this application.`} />
        </>
      )}
    </div>
  );

  return (
    <RequestFlowModal
      title="Apply for a loan" width={600} stepLabels={['Details', 'Review', 'Submitted']} form={form} canReview={!!receipts?.length} validate={validate}
      reviewTitle="Check your application" reviewNotice="Your goods go on hold as soon as you submit. You cannot sell or collect them until the bank refuses, you withdraw, or the loan is repaid and released."
      review={product && receipt && check ? (
        <SummaryRows rows={[
          { label: 'Bank', value: product.institution.name }, { label: 'Product', value: product.name }, { label: 'Type', value: structureLabel(product) }, { label: 'Goods', value: `${receipt.commodity}, ${check.collateralTons} tons` },
          { label: 'Warehouse', value: check.warehouse?.name }, { label: 'Receipt', value: receipt.receiptNumber }, { label: 'Assessed value', value: pkr(check.collateralValue) }, { label: 'Amount requested', value: pkr(amount) }, { label: 'Tenure', value: `${months} months` },
          { label: `${costWord(product.structure)} rate`, value: `${product.annualRatePct}% a year (the bank confirms)` }, { label: 'Fees', value: feeLabel(product) }, { label: 'Repayment', value: repaymentLabel(product) },
          { label: 'Insurance', value: product.insuranceRequired ? 'Required by the bank' : 'Not required' }, { label: 'Purpose', value: purpose }, { label: 'Storage ends', value: day(check.storageEndsOn) },
        ]} />
      ) : null}
      confirmLabel="Submit application" confirmingLabel="Submitting…" onSubmit={submit}
      success={(a) => ({
        icon: 'bank', title: 'Application submitted', reference: a.applicationNumber, referenceLabel: 'Application', message: `${product?.institution.name} will review it. No money has been lent yet.`,
        rows: [{ label: 'Amount requested', value: pkr(a.requestedAmount) }], status: 'Waiting for the bank',
        nextSteps: ['The bank may ask for more information.', 'If approved, you read and accept the loan agreement.', 'The bank sends the money to you directly.'],
      })}
      onClose={() => onClose(saved.current.id)} onLogin={openLogin}
    />
  );
}
