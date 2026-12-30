# AgriConnect design system (UI revamp — introduced in Phase 1)

Frontend only. No API, auth, route, or data-contract changes.

## Where things live
| File | Purpose |
|---|---|
| `src/theme.js` | Tokens as JS (`T.green`, `T.border`, `T.dangerBg`, `T.fs`…). Same key names as before, new values. |
| `src/styles/global.css` | Same tokens as CSS variables + shared classes: `.ac-btn`, `.ac-badge`, `.ac-card-click`, `.ac-table`, `.ac-modal`, focus ring, skip link, responsive helpers. |
| `src/components/ui/index.jsx` | `Btn Badge Card Tabs Modal MetricPill Stars SectionTitle PageHeader StatCard Alert LoadingState ErrorState EmptyState InfoRow` (+ `Icon`, `Logo`). |
| `src/components/ui/Icon.jsx` | The only icon entry point (lucide-react). |
| `src/components/ui/Logo.jsx` | Wordmark + mark (`variant="light"` on dark green, `"dark"` on white). |

## Colour
Forest green `#173D2B` (primary) · `#47765B` secondary · `#EAF1EB` muted tint · gold `#B69A58` (rare accent) · page `#F7F8F5` · cards `#FFFFFF` · text `#202923` · secondary text `#66736B` · border `#E5EAE5`.
Status: error `#B3372E`, warning `#B7791F` (text `#8A5A0B`), success `#2E7D5B`, info `#2F5D8A`; each has a tinted bg/border token (`T.dangerBg`, `T.warnBorder`…).
Rules: red/amber/blue only for status; one accent (gold). All text pairs checked ≥ 4.5:1. Legacy Tailwind-style hex values in components were remapped to these tokens; legacy button colours (cyan/teal/purple/amber) now render as primary.

## Type (Inter 400/500/600/700; 800/900 removed)
Page heading 26–32 · section 18–22 · card heading 15–17 · body 14–15 · supporting 13–14 · labels 12–13 · table 13–14. Weights: 600 for headings, 500 for labels, 700 only for key figures. Text smaller than 11px was raised to 11px.

## Icons
`<Icon name="wheat" />` — inline icons scale with text (1.1em); standalone use `size="sm|md|lg|xl"` (16/18/20/24), stroke 1.75. Neutral by default; colour only for status. `name` also accepts a legacy emoji and resolves it to the stroke icon, so API data that still contains emoji (e.g. category icons) never renders as emoji. Add icons in `ICONS` in `Icon.jsx` — never import lucide directly in screens.

## Buttons
`variant`: primary · secondary · ghost (neutral outline, used for Cancel/Back) · quiet · danger · gold (accent). Sizes sm/md/lg; 44px minimum touch target on touch devices; hover/focus/disabled states come from CSS.

## Status must not rely on colour alone
`Badge`, `MetricPill`, `Alert` always include text; `MetricPill`/`Alert` add an icon.

## Portal pattern (added in Phase 3)
`PortalLayout` (`components/ui/PortalLayout.jsx`) is the standard shell for every portal: `PageHeader` (title, description, icon, primary action) + vertical section navigation + content. The navigation is a real ARIA tablist, so existing `?tab=` deep links, `useDeepLink` and tests keep working; below 900px it becomes a horizontally scrollable strip.
```jsx
<PortalLayout title="Buyer Portal" description="…" icon="cart" actions={<Btn>…</Btn>}
  nav={[{ id:'overview', label:'Overview', icon:'dashboard', badge: pendingCount }]}
  active={tab} onChange={setTab} banner={<DeepLinkNotice … />}>
  {tab === 'overview' && …}
</PortalLayout>
```
Inside a portal: `StatCard` grid (`repeat(auto-fit,minmax(170px,1fr))`) → "Needs your attention" `Card` with `PanelTitle` and one row per pending action (icon, sentence, secondary `Btn`) → recent-activity cards. `StatusBadge status="…"` renders any status from `STATUS_COLORS` (text is always shown). Tables: `.ac-table-wrap > table.ac-table` (CSS in `global.css`).

## Added in Phase 7
- `components/ui/SafeImage.jsx` — the only image primitive: lazy-loaded, fixed box (no layout shift), accessible placeholder if the URL is missing or fails. Used by ProductCard, product detail (main + thumbnails), admin listing detail and MediaManager. **[Update 2026-12-30]** Also used by `components/seller/ListingPhotos.jsx`.
- `components/ui/statusColors.js` — `STATUS_COLORS` / `BADGE_TYPE` (moved from `src/data/index.js`, which also holds unused sample listings). **[Update 2026-12-30]** This line used to call `src/data/index.js` "removed"; the file is still tracked in Git, but nothing in `src/` imports it.
- `lib/useDebouncedValue.js` — 350 ms default; use for any text/number filter that triggers an API request.
- `lib/marketplaceFilters.js` — `buildMarketplaceParams()` (pure, tested) and `QUALITY_PARAMS`, the single place that names the backend query params for variety / moisture / grain length / broken %.

## Added in Phase 8
- `components/ui/ActionRequired.jsx` — the single "Action required" panel (count badge, landmark region, calm empty state). Items are `{ key, icon, text, cta, go }` built from data the portal already loaded. Used by Buyer, Seller, Warehouse, Transport, Lab and Admin.
- `components/ui/DataTable.jsx` — one table for every list. Columns `{ key, header, render, align, nowrap, noLabel, hideHeader }`; optional `expandedId` / `renderExpanded` detail row and `rowProps` (e.g. `data-focus-id` for deep links). At ≤640 px each row becomes a labelled card (`.ac-table--stack` in `global.css`).
- Role guidance on registration (`ROLE_GUIDE` in `AuthModals.jsx`): what each account type does and what to have ready.

## Added in Phase 9
- `components/ui/StackedTable.jsx` — drop-in for `<table className="ac-table">` where rows are hand-written JSX: copies header text onto each cell (`data-label`) so the table becomes labelled cards on phones. Used by the admin users, payments, orders, logistics and audit-log tables. For new lists use `DataTable`.
- `Modal` — now: title and close button stay pinned while a long dialog scrolls; the page behind does not scroll; only the top-most dialog reacts to Escape/Tab (a confirm opened inside another dialog no longer closes both).
- `ModalFooter` — sticky action bar for long dialogs (used by `ConfirmDialog` and `RequestFlowModal`; use it in any new long form).
