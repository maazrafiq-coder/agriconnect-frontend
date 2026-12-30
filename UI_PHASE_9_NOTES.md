# UI Phase 9 — responsive refinement, keyboard/accessibility, regression

## Changed
- **Admin tables on phones:** users, payments, orders, warehouses/labs/transporters and the audit log now render as labelled cards at ≤640 px (new `StackedTable`) instead of scrolling sideways.
- **Dialogs (shared `Modal`):** pinned title/close button; sticky action bar (`ModalFooter`) in every confirm / review dialog and request flow, so the buttons never scroll out of reach on a phone; background page no longer scrolls behind a dialog; mobile sheet uses `dvh` and safe-area padding; **nested dialogs: Escape/Tab now affect only the top one** (previously a confirm opened inside another dialog closed both).
- Docs: `DESIGN_SYSTEM.md` (Phase 7–9 additions), `HANDOFF_UI.md`, this file.

## Files modified
src/components/ui/index.jsx, ConfirmDialog.jsx, RequestFlowModal.jsx · src/components/admin/AdminUsersSection.jsx, AdminPaymentsSection.jsx, AdminMarketplaceSection.jsx, AdminLogisticsSection.jsx, AdminAuditLog.jsx · src/styles/global.css · DESIGN_SYSTEM.md, HANDOFF_UI.md
New: src/components/ui/StackedTable.jsx (+test)

## Verification
- eslint: 0 problems. vitest: 32 files / 186 tests pass. `vite build` OK (with VITE_API_URL set).
- Mocked browser audit (signed-in sessions): 19 routes/roles × 5 widths (360/390/768/1024/1360) = 95 loads — no horizontal overflow, no console/page errors, no visible error states, no redirects away from the requested page, axe at 390/1360 no violations.
- Dialog behaviour checked in a real browser at 390 and 1024 px (throwaway harness, removed): header and footer stay pinned while the body scrolls; with a nested dialog the first Escape closes only the top one, the second closes the other; page scroll lock is restored.
- Keyboard-only pass (Playwright, scripted): home, marketplace and buyer portal — every Tab stop shows a visible focus indicator; skip link is the first stop; login dialog opens with Enter, focus stays trapped after 12 Tabs, Escape closes and returns focus to "Log in"; registration role cards select with Enter and Space; marketplace quality filters reachable.

## Not done / outstanding
- **Real backend never exercised.** No staging URL/accounts were provided; everything above uses mocked API responses. Run the smoke checklist below against staging before release.
- **Screen reader pass not done** (NVDA/VoiceOver) — only automated axe + scripted keyboard checks.
- **Large modals not individually re-laid-out** (warehouse booking, receipt, lien/insurance, transport quote rounds, admin user/listing detail). They gain the shared dialog improvements (pinned head, sticky actions, mobile sheet) but keep their existing section layout and logic.
- Headerless detail tables inside admin modals and Pricing still scroll sideways on phones (small key/value lists).
- Warehouse bookings tab and operator booking cards keep their existing card layouts (they wrap correctly; not converted to `DataTable`).
- Moisture / broken / grain-length marketplace filters wait on `BACKEND_QUALITY_FILTERS.patch` (then set `QUALITY_SPEC_FILTERS_SUPPORTED = true`).
  - **[Update 2026-12-30]** Done. The backend supports these filters (backend commit `345006d`) and the frontend flag is `true`.
- Transport "Action required" has no dedicated test.
  - **[Update 2026-12-30]** Still true: no test file renders `TransportProviderDashboard`.
- ~1,880 inline `style={{}}` blocks and ~195 hard-coded hex values remain; they were not bulk-rewritten (risk vs. benefit) — migrate per file when touching it.
  - **[Update 2026-12-30]** The count has grown: 2,255 `style={{` occurrences in `src/`, against 1,903 at commit `4b52101` using the same search. The hex figure was not re-measured by the original method.

## Staging smoke checklist (needs real accounts)
1. Register each role → OTP → documents → admin approve; confirm role guidance text matches your real requirements.
2. Marketplace: search (one request per pause), filters incl. variety/price, product detail, images with and without photos.
3. Buyer: offer → counter → accept → order → invoice. Seller: list → approve → respond. Check the Action required panel matches reality.
4. Warehouse: booking → accept → receipt → generate invoice (review + success) → confirm payment → lien clearance → gate-out.
5. Transport quote rounds, lab request lifecycle, admin KYC/listing/dispute decisions.
6. Phone-size pass of the same on a real device; keyboard pass on login, offer and booking dialogs.

## Deployment
No new environment variables or dependencies. Build with `VITE_API_URL` set (as before). Optional backend patch: `BACKEND_QUALITY_FILTERS.patch` (needs your approval; run `nest build` + tests on it first).

**[Update 2026-12-30]** The optional backend patch is already incorporated in the backend source; do not apply it again.
