# Phase 4 - frontend notes

Test/build: vitest 163/163, build OK. Not run in a browser or against the live backend. Overall audit, workflow matrix, unresolved items and the per-role acceptance checklist are in the backend zip's PHASE_4_NOTES.md (copied here as PHASE_4_NOTES_BACKEND_SUMMARY.md).

**[Update 2026-12-30]** The test count is historical. `PHASE_4_NOTES_BACKEND_SUMMARY.md` was moved to the local archive; the identical tracked copy is `PHASE_4_NOTES.md` in the backend repository.

## Remaining modules (lab, warehouse, registration, admin)

## Files changed / added (reason)
- NEW components/testing/LabBookingFlow.jsx – lab request details → review → success; used by TestingPage and ProductDetailPage. No "pay" wording, indicative fee (lib/labFee.js), Idempotency-Key, shows server `requestNumber`/fee.
- pages/TestingPage.jsx, pages/ProductDetailPage.jsx – use LabBookingFlow. Product page bug fixed: services (were uncontrolled), date (was unwired) now sent; "Confirm & Pay" removed.
  - **[Update 2026-12-30]** `LabBookingFlow` is now used only by `TestingPage`. `ProductDetailPage` uses `components/testing/ProductTestRequestFlow.jsx`.
- pages/ServicePages.jsx – now re-exports TestingPage + TransportPage (split so workers don't collide).
- components/warehouse/BankLienModal (form→review→success), InsuranceModal (quote→review with commitment/Back→success; says premium is not collected by AgriConnect), CancelBookingModal (consequences + success).
- components/warehouse-operator/IssueReceiptModal (review), RejectBookingModal (reason required, success), RegisterWarehouseForm (review + "awaiting verification").
- pages/WarehouseOperatorDashboard – accept-booking confirmation + success; payment confirmation shows booking/invoice/amount and says it only records a payment received; gate-out request success; dialogs refresh on close.
- pages/WarehousePage – gate-out reject needs a reason; success screens; refresh after insurance/cancel.
- pages/TestingAgencyDashboard – lab registration review + awaiting-verification; report submit is form→review→success.
- components/auth/AuthModals – registration review (password never shown) before OTP is requested; sequence unchanged.
- components/admin/CreateUserModal (review, password hidden, warns for staff roles), DisputeModal (review/success).
- NEW lib/notify.js + components/ui/NoticeHost.jsx (mounted in App.jsx) replace native alert(); NEW components/ui/useConfirm.jsx for one-click admin confirmations.
- Confirmations added: user suspend/reactivate, listing approve/restore, listing-detail approve, KYC approve, deactivate unit/city/category. Existing ones kept (pricing remove, media remove, reject reasons).
- lib/api.js – optional idemKey on apiApplyLien, apiBuyInsurance, apiIssueReceipt, apiRegisterWarehouse.
  - **[Update 2026-12-30]** The frontend sends these keys, but the backend still does not honour them for lien, insurance, receipt or warehouse registration. Duplicate-submit protection there is UI-only.
- Tests: components/phase4b.test.jsx (5), components/auth/AuthReview.test.jsx (1).

## Manual acceptance checklist
- Buyer/seller: book a lab test from /testing and from a product page → review shows services/product/date/estimated fee, "no payment taken"; success shows TST- reference (once backend provides it); double-click sends once. Apply for a loan → review then success. Insure goods → review then success. Cancel booking → consequences + confirmation. Approve/reject gate-out (reason required to reject). Register → review shows no password, then OTP.
- Warehouse operator: register warehouse → review → "awaiting verification"; accept booking confirm; decline needs reason; issue receipt review; confirm payment shows invoice/amount/reference; gate-out request success.
- Laboratory: register lab → review → awaiting verification; submit report review before completing.
- Admin: create user review; suspend/reactivate, approve/restore listing, KYC approve confirmations; dispute resolution review; errors appear as dismissible banners, not alert().

## Transport UI (Phase 4)

Frontend for the Phase 4 transport contract: richer requests, itemised quotes with payment terms, explicit acceptance, TRO- transport order numbers, delivery evidence. No backend changes; no native confirm/alert/prompt.

### Files changed / added
- lib/api.js – `apiCreateTransportRequest` (providerId, deliveryDeadline, commodity, cargoType, specialHandling, contactName, contactPhone; blanks dropped), `apiQuoteTransport` / `apiCounterTransportQuote` (price, additionalCharges, estimatedPickup/Arrival, vehicleDetails, paymentTerms, conditions, validHours, note, roundId; never sends a total), `apiAcceptTransportQuote(requestId, roundId, acceptTerms = true)` sends `{roundId, acceptTerms}`, `apiUpdateTracking` (DELIVERED requires receiverName; deliveryNote / deliveredQuantityTons).
- lib/adapters.js – `adaptTransportRequest` adds transportOrderRef (falls back to orderNumber), paymentTermsSnapshot, agreedCharges, agreedConditions, deliveryReceiverName, deliveryNote, deliveredQuantityTons.
- NEW components/transport/CreateTransportRequestFlow.jsx – details -> review -> success (shows TRQ ref). Sends providerId in the create call; the separate `apiBookTransport` step is no longer used by the page.
- pages/TransportPage.jsx – uses the flow instead of the old one-step modal.
- NEW components/transport/charges.js + ChargesEditor.jsx – charge rows editor with live total; `chargesTotal`, `roundTotal`, `validateCharges`.
- NEW components/transport/RoundDetails.jsx – base / charges / total / dates / vehicle / PaymentTermsView / conditions (review, accept, history).
- components/transport/QuoteRoundFlow.jsx – full form (charges, pickup/arrival, vehicle, PaymentTermsEditor, conditions, validity hours), review step, counters prefilled from the current round (must change something).
- NEW components/transport/AcceptTransportDialog.jsx – accept review; confirm disabled until "I accept the price, payment terms and conditions" is ticked; success shows the TRO number.
- components/ui/ConfirmDialog.jsx – new optional `confirmDisabled(state, reason)` prop (existing behaviour unchanged).
- components/transport/QuoteRoundTimeline.jsx – shows total, charges, pickup/arrival, vehicle, terms, conditions.
- components/transport/TrackingUpdateModal.jsx – delivery evidence fields (receiver required, note, quantity) and a confirm step before DELIVERED.
- components/TransportRequestCard.jsx – "Transport order" (TRO) prominent, "Request ref" (TRQ) separate, marketplace order labelled "Marketplace order"; agreed terms/conditions/charges; delivery evidence; acknowledge review shows evidence; accept via the new dialog.
- components/transport/TransportInvoicePanel.jsx – Transport order + payment terms; "Per payment terms" when dueDate is null.
- components/transport/TransportDisputePanel.jsx, pages/TrackingPage.jsx – show Transport order / Request ref.
- Tests: NEW components/transport/transport-phase4.test.jsx (17); updated TransportRequestCard.test.jsx (accept needs the tick, new labels), lib/api.test.js (acceptTerms), pages/TrackingPage.test.jsx ("Request ref"). Total 163 pass; `npm run build` OK.

### Not done / assumptions
- Not run in a browser or against the real backend; the accept success screen reads the TRO from `transportOrderRef` / `orderNumber` of the accept response and falls back to a generic message if absent.
- Provider card for REQUESTED/QUOTED shows no TRO (none exists until acceptance). The public tracking page shows the TRO only if the backend returns it (it does in shapePublicTracking).
- "Save details" in the tracking modal does not send receiver evidence; evidence is sent only with "Mark Delivered".
- Admin screens (AdminLogistics etc.) were not changed to show TRO.
  - **[Update 2026-12-30]** Still true: nothing under `components/admin/` references the TRO number.
