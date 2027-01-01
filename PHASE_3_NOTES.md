# Phase 3 — Transport lifecycle (FRONTEND part)

Backend contract: quote rounds, request refs (TRQ-), driver details (D4), delivery acknowledgement, transport invoices (TINV-), disputes (TDS-). See the backend PHASE_3_NOTES.md.

## What changed
- **One card, two roles** — `components/TransportRequestCard.jsx` takes `role="REQUESTER"` (default) or `"PROVIDER"`. The provider dashboard now renders the same card for every shipment (it loads shaped requests with `apiGetMyTransportRequests('provider')`), so both sides see the same rounds, driver, invoice and dispute state.
- **Quote rounds** — `transport/QuoteRoundFlow.jsx` (RequestFlowModal: price → review → success with the server's TRQ- reference; one Idempotency-Key per payload via `useRequestId`), `transport/QuoteRoundTimeline.jsx`. Requester: accept / counter / reject quote. Provider: send / revise quote, accept / reject the requester's counter, decline the request. Accept always sends the `roundId` shown on screen; a 409 becomes “the price changed — review the latest round” and refreshes the list (`staleAware`).
- **Driver + tracking** — `transport/TrackingUpdateModal.jsx`: name, phone, vehicle plate, location, ETA. Client-side mirror of the server rule: name + phone are required before “Mark Picked Up”.
- **Acknowledge / dispute** — requester gets “Acknowledge delivery” on DELIVERED; either party can raise a dispute on DELIVERED/COMPLETED (`transport/TransportDisputePanel.jsx`, respond / withdraw). DISPUTED shows a banner and hides acknowledge / pay buttons.
- **Invoice** — `transport/TransportInvoicePanel.jsx`: provider issues (amount = agreed price, not editable), confirms / sends back a payment, voids, replaces; requester submits a payment reference and downloads the PDF. No platform fee anywhere. Payment submission is hidden while DISPUTED.
- **Public tracking (D4)** — `TrackingPage` shows the shipment ref, a masked driver name (“Ali K.”) and an explicit note that full driver name / phone / plate are for the signed-in buyer and transporter. The page never renders a phone, plate or price.
- **Admin** — `components/admin/AdminTransportDisputes.jsx` (rendered at the bottom of the Logistics section): list, open first, resolve with outcome + note.
- **Create request** (`ServicePages.jsx`) now sends an Idempotency-Key and shows the real TRQ- reference on the success screen.
- `lib/api.js`: new `apiTransport…` / invoice / dispute helpers; `apiAcceptTransportQuote(id, roundId)`, `apiCancelTransportRequest(id, reason?)`, `apiQuoteTransport(id, body, idemKey)` (signatures extended; names kept). `lib/adapters.js`: `adaptTransportRequest` gained requestRef, orderRef, rounds, currentRound, turn, vehicleRegNo, invoice, dispute(s), canAcknowledge (old payloads still adapt).
- Status vocabulary moved to `transport/transportStatus.js` (adds COMPLETED “Delivery acknowledged” and DISPUTED); `TRANSPORT_STATUS` / `StatusPill` are still exported from `TransportRequestCard`.
- Deep links unchanged: every transport event uses `entityType: 'transport'` (buyer: `/buyer?tab=transport`, provider: `/transport-portal`), the card carries `data-focus-id`.
- No native `alert/confirm/prompt` in any new code.

## Tests
`npm test`: **140 passed / 0 failed** (20 files; was 113). New/rewritten: `TransportRequestCard.test.jsx` (17, replaces 5), `transport/transport-flows.test.jsx` (13), `pages/TrackingPage.test.jsx` (3), adapters (+2), api (+1). `npm run build`: OK.

## Not done / known gaps
- No browser / manual UI run (see DEPLOY_PHASE_3.md checklist). No end-to-end run against the real backend — the UI was only tested against mocked API responses matching the contract.
  - **[Update 2026-12-30]** `DEPLOY_PHASE_3.md` (frontend version) is now in the local archive `Desktop\agriconnect-archive\Frontend`.
- Provider dashboard has no deep-link tab handling (its route has no tabs); notifications land on `/transport-portal?type=transport&id=…` and the card has `data-focus-id` but `useDeepLink` isn't wired into that page.
  - **[Update 2026-12-30]** Partly outdated: the page now has tabs (Shipments, and Listing Review when there are review questions). `useDeepLink` is still not wired in, so the deep-link gap remains.
- Provider stats tiles still come from `GET /transport/my-provider`; the shipment list comes from `/transport/requests/my?role=provider`.
- Buyer dashboard Orders tab has no “request transport for this order” shortcut; `orderRef` is shown on the card only when the backend returns it.
  - **[Update 2026-12-30]** Done. Accepted, still-open orders offer "Request transport" and "Request warehouse" (`components/OrderActions.jsx`, `components/orders/OrderLogisticsDialog.jsx`).
- Remaining `alert()` calls in `AdminLogisticsSection` (listing verify/delist) are untouched — Phase 4.
  - **[Update 2026-12-30]** Done. `AdminLogisticsSection` uses `notify()`; no native `alert()` calls remain in `src/`.
- Admin dispute list assumes `GET /transport/admin/disputes` returns an array (or `{data: []}`) of the dispute shape.
