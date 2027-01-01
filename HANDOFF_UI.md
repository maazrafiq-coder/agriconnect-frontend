# AgriConnect frontend revamp — HANDOFF (after Phase 9)

> **[Update 2026-12-30]** Checked against the source at commit `4b153f9`. Original text is kept; corrections are marked with this label. Files named here that are no longer in this folder (`UI_PHASE_1`-`UI_PHASE_8_NOTES.md`, `UI_FINAL_SUMMARY.md`) were moved to the local archive `Desktop\agriconnect-archive\Frontend`. The later milestone commits `f04c4c7` and `4b153f9` added features not covered here (CMS, lab quotations and results, order logistics, payment evidence, notifications page).

Phases 1-9 are complete (Phases 7-9 were driven by the second brief, "Professional Enterprise UI/UX Redesign"). Read `UI_PHASE_9_NOTES.md` first: it lists what is verified, what is not (real backend, screen reader), and the staging smoke checklist. Then `UI_PHASE_8_NOTES.md`, `UI_PHASE_7_NOTES.md`, `DESIGN_SYSTEM.md`.

Baseline after Phase 9: `npm ci`; `npx eslint src --ext js,jsx` 0 problems; `npx vitest run` 32 files / 186 tests; `VITE_API_URL=https://api.example.com npx vite build` OK; `tools/ui-check/audit.py` (mocked, signed-in) 95 loads clean.

**[Update 2026-12-30]** That baseline is historical: the repository had 32 test files then and has 63 now. The suite was not re-run for this correction, so no current pass count is claimed.

Shared building blocks added since Phase 6: `SafeImage`, `ActionRequired`, `DataTable`, `StackedTable`, `ModalFooter`, `useDebouncedValue`, `marketplaceFilters.js`, `statusColors.js`. Pending decisions: apply `BACKEND_QUALITY_FILTERS.patch` then flip `QUALITY_SPEC_FILTERS_SUPPORTED`.

**[Update 2026-12-30]** The pending decision above is closed. The backend supports `maxMoisture`, `minGrainLength` and `maxBroken` (backend commit `345006d`), and `QUALITY_SPEC_FILTERS_SUPPORTED` is `true` in `src/lib/marketplaceFilters.js`. Do not apply the patch again.

---- (earlier handoff, kept for history) ----

# AgriConnect frontend revamp — HANDOFF (after Phase 6 — project complete)

All six phases are complete. If you want further work, start from UI_FINAL_SUMMARY.md 'Not verified / remaining issues'. Paste this file + the latest zip (`agri_frontend_ui_phase5.zip`) + the original brief (`Front_end_revamp.txt`) into a new chat and say **"Continue with UI Phase 6"**.

## Ground rules (from the brief — never break)
Frontend only. Do NOT touch backend, Prisma, API endpoints/request/response shapes, auth/JWT/OTP/permissions. No mock/sample data in the shipped app. Preserve every route, role check, workflow, review/confirm step and test. Do not delete or weaken failing tests. If a UI idea needs a backend capability that does not exist, document it instead of faking it. Don't rewrite — restyle and restructure. Use lucide via `<Icon>` only; no emoji. Report passed/failed/not-run honestly.
Delivery convention: after each phase send a cumulative zip (no `node_modules`/`dist`) named `agri_frontend_ui_phaseN.zip`, plus `UI_PHASE_N_NOTES.md`, and update this handover.

**[Update 2026-12-30]** The zip delivery convention above is historical; work is now tracked in Git.

## Status
| Phase | Scope | State |
|---|---|---|
| 1 | Tokens, global CSS, Icon system, emoji removal, shared UI | Done |
| 2 | Navbar, home, footer, marketplace, product card, product detail | Done |
| 3 | Buyer + seller portals (PortalLayout shell) | Done |
| 4 | Warehouse, transport, testing portals + public service pages | Done (see UI_PHASE_4_NOTES.md; modals/cards in components/warehouse* & transport only restyled) |
| 5 | Admin dashboard + account management (+ auth modals) | Done (see UI_PHASE_5_NOTES.md) |
| 6 | Responsive, accessibility, regression, final polish | Done (UI_PHASE_6_NOTES.md, UI_FINAL_SUMMARY.md) |

Baseline after Phase 5: `npx vitest run` 23 files / 163 tests pass; `npm run lint` 0 errors, 2 warnings (BuyerDashboard `multi`, WarehousePage `setDocBusyId`); `npx vite build` OK. `npm ci` then run.

## Read these first
`DESIGN_SYSTEM.md` (tokens, components, portal pattern), `UI_PHASE_1/2/3_NOTES.md`. Key files: `src/theme.js` (tokens `T`), `src/styles/global.css` (CSS variables + classes `.ac-btn .ac-badge .ac-table .ac-modal .ac-portal*`), `src/components/ui/index.jsx` (Btn, Badge, StatusBadge, Card, Tabs, Modal, PageHeader, StatCard, Alert, Loading/Error/EmptyState, InfoRow), `ui/PortalLayout.jsx`, `ui/Icon.jsx` (add icons to `ICONS`; `name` also resolves legacy emoji), `ui/Logo.jsx`, `ui/RequestFlowModal.jsx` + `ConfirmDialog.jsx` (form→review→confirm→success flows; keep them).

## Conventions
- Colours/sizes from `T` (`T.green`, `T.dangerBg`, `T.fs`). Status colours only for status; always pair with text. Weights ≤ 600 (700 only for key figures). Text ≥ 12px (labels), 13–14px body/tables.
- Buttons: `<Btn variant="primary|secondary|ghost|quiet|danger|gold" size="sm|md|lg">`; legacy `teal/cyan/purple/amber` map to primary. Cancel/Back = `ghost`.
- Page = `PortalLayout` (portals) or `PageHeader` + content (other pages); max width 1200, padding `28px 20px`.
- Lists: prefer `.ac-table-wrap > table.ac-table` for operational data (orders, bookings, receipts, invoices, requests); on phones wrap in horizontal scroll or switch to stacked cards. Row actions on the right, status via `StatusBadge`.
- Forms: label 12–13px/500 above field, input min-height 40px, radius 8, border `T.borderStrong`; nine duplicated `inputStyle` objects exist (warehouse/shared.jsx, admin/shared.jsx, account/shared.jsx, warehouse-operator/shared.jsx, NewListingModal, AuthModals, TransportPage, MarketplacePage, TransportProviderDashboard, TestingAgencyDashboard) — consolidate into one `components/ui/formStyles.js` (inputStyle, labelStyle) when you touch them.
- Deep links: portals read `?tab=` via `useDeepLink({validTabs,…})`; keep tab ids unchanged.
- Don't use emoji anywhere (including `placeholder`/`title`). New icon → `ICONS` map.

## Phase 4 — operational portals (DONE; remaining items below move to Phase 6)
Files: `pages/WarehouseOperatorDashboard.jsx` (347 lines, uses `Tabs` from warehouse/shared), `pages/TestingAgencyDashboard.jsx` (421, 55 inline styles), `pages/TransportProviderDashboard.jsx` (278), `pages/WarehousePage.jsx` (246; public warehouse browse + my bookings/receipts), `pages/TestingPage.jsx`, `pages/TransportPage.jsx`, `pages/TrackingPage.jsx` (public), `components/warehouse/*` (BrowseTab, BookingsTab, ReceiptsTab, DWRCard, modals), `components/warehouse-operator/*`, `components/transport/*` (+ `TransportRequestCard`), `components/testing/LabBookingFlow.jsx`, `components/PortalWarehouseTab.jsx`, `components/invoices/*`.
To do:
1. Move the three operator dashboards to `PortalLayout` (nav ids = existing tab ids; add `badge` for items needing action: bookings awaiting review, quote requests, new lab requests) with StatCards + "Needs your attention" like the buyer/seller pages.
2. Replace card-per-row lists with `.ac-table` where there are many columns (bookings, receipts/DWRs, GRNs, gate-out passes, invoices, transport requests/quotes, lab requests); keep every action button and modal.
3. Standardise detail modals (booking detail, receipt detail, quote rounds, tracking update): header, `InfoRow` blocks, consistent footer buttons; keep review→confirm→success flows exactly as is (`RequestFlowModal`).
4. WarehousePage header/stat strip currently a gradient band with gold stat bar — convert to `PageHeader` + `StatCard` row; warehouse cards use `Card` + `Icon`, quality of info: capacity, price/ton/month, location, commodities, rating.
5. Shipment tracking (TrackingPage + TrackingUpdateModal): vertical timeline component (dot + line + status + time) — keep driver masking behaviour unchanged.
6. Public TestingPage/TransportPage: provider cards consistent with ProductCard styling; filters as on the marketplace.
Verify: run vitest/lint/build; screenshot with `tools/ui-check/shots_portal.py` (roles WAREHOUSE/TESTING_AGENCY/TRANSPORTER; add mock responses for the endpoints you need — dev tool only, never ships data to the app).

## Phase 5 — admin + account (DONE; leftovers listed in UI_PHASE_5_NOTES.md)
`pages/AdminDashboard.jsx` (341; dark sidebar `.ac-admin-sidebar` with NAV_SECTIONS + sub-tabs), `components/admin/*` (Overview, Users, UserDetailModal, Marketplace, Payments, Logistics, LienQueue, TransportDisputes, AuditLog, Categories/Cities/Units/Pricing/Settings panels), `pages/AccountPage.jsx` + `components/account/*`, `components/auth/AuthModals.jsx` (login/register/OTP/KYC upload/forgot — restyle only; keep the multi-step + review flow and `closeOnBackdrop=false`), `pages/InfoPages.jsx` (Help/Disputes/Contact/Terms).
To do: admin shell → `PortalLayout`-style sidebar (keep moderator restrictions `MODERATOR_SECTIONS`, KPI cards clickable/filtering, KYC document visibility, `Pager`), tables for users/listings/payments/audit with filters row (search + selects) and `StatusBadge`; consistent detail modals; settings/pricing panels as form cards; account page tabs → `PortalLayout` or `Tabs`; info pages with a readable 720px column.

## Phase 6 — responsive, a11y, regression, polish
- Mobile: check every route at 390/768/1024/1360; tables → scroll or cards; modals are bottom sheets <560px (CSS ready); buttons ≥44px on touch (CSS ready); no horizontal overflow.
- A11y: label every input (`htmlFor`/`aria-label`), visible focus (global ring), `aria-live` on async status, headings order, contrast of any new colours (≥4.5:1), no colour-only status, skip link exists (`#main`).
- Leftovers to sweep: remaining `fontSize` ≤ 11, `1.5px solid` borders, `'→'` text arrows, `borderRadius: 7/14/20` inconsistencies, old `Tabs` usages in `warehouse/shared.jsx`, `AccountPage`, `WarehouseOperatorDashboard`; fix 4 lint warnings; remove unused code only if clearly dead.
- Regression checklist: all routes in `App.jsx` render; ProtectedRoute/role redirects; login/register/OTP/forgot; marketplace filters (q, category, stage, province→city, maxPrice, verified, sort, load more); offer/counter/accept; order actions; invoices; lab booking; transport quote rounds + delivery; warehouse booking→receipt→lien/insurance→gate-out; admin KYC approve/reject/request info; notifications deep links.
- Final report: files changed, new deps (only `lucide-react@0.468.0`), design system, modules redesigned, preserved functionality, test/build results, remaining issues, backend limitations noted (e.g. product API has no lab-report file list).

## Dev tools
`shots_admin.py <outdir>` (Phase 5) captures admin/account/register-modal. Phase 6 extras: unify remaining legacy `Tabs`/`TabBar` on WarehousePage, polish admin detail modals, decide on PHONE/EMAIL label test (see Phase 5 notes).
`shots_ops.py <outdir>` (Phase 4) screenshots warehouse/testing/transport portals with fixtures. Shared form styles: `components/ui/formStyles.js` — use it for new/touched forms.
`tools/ui-check/shots_public.py <outdir> /,/marketplace,/product/p0` and `shots_portal.py <outdir> BUYER /buyer overview,offers` — Playwright scripts that start nothing themselves: run `npx vite --port 5199` first; they intercept `http://localhost:3000/**` with throw-away fixtures (not part of the app). Chromium + Python playwright are preinstalled in the sandbox.
