/**
 * src/lib/api.js
 * Central API client for AgriConnect Pakistan
 * Base URL from VITE_API_URL env var, falls back to localhost
 *
 * SECURITY NOTE: the access token lives in memory only (this module-level
 * variable), never in localStorage/sessionStorage. It is lost on hard page
 * reload by design — apiGetMe() + the httpOnly refresh cookie silently
 * re-establishes the session (see AuthContext's rehydrate-on-load effect).
 * The refresh token itself is an httpOnly, sameSite cookie set by the
 * server — JavaScript never touches it, which closes the XSS token-theft
 * gap that localStorage-based storage has.
 */

import { API_BASE as BASE } from './config';

// Uploaded files (product photos, KYC docs, listing media, etc.) are stored
// with paths relative to the API's origin (e.g. "/uploads/products/x.jpg"),
// served by a static file handler that sits outside the "/api/v1" prefix.
// Turn one of those into a URL a browser can actually load.
export function resolveMediaUrl(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  try {
    const origin = new URL(BASE).origin;
    return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
  } catch {
    return url;
  }
}

// KYC document signed-url paths (e.g. "/auth/kyc/documents/file/<token>")
// are regular API routes — unlike static /uploads paths, they DO live
// under the "/api/v1" prefix, so they resolve against the full BASE, not
// just its origin. Kept separate from resolveMediaUrl() to avoid silently
// stripping that prefix off a path that actually needs it.
export function resolveApiFileUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return `${BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

// ─── IN-MEMORY ACCESS TOKEN ────────────────────────────────────────────────────
let accessToken = null;
export const getToken = () => accessToken;
export const setAccessToken = (token) => { accessToken = token; };
export const clearTokens = () => { accessToken = null; };
// Kept for backward-compat call sites; refresh token is cookie-only now.
export const setTokens = (access) => setAccessToken(access);

// ─── IN-MEMORY REGISTRATION TOKEN ──────────────────────────────────────────────
// Short-lived token issued by verify-otp, used ONLY for the KYC submit/status
// calls a not-yet-approved user makes mid-registration (see backend
// RegistrationTokenGuard). Same in-memory-only pattern as the access token —
// never persisted, lost on reload by design (a reload mid-registration just
// means re-verifying OTP, which is an acceptable tradeoff for not persisting
// a bearer token in storage).
//
// Round 3 M4: the token (2h, scoped to document upload only) is now ALSO kept
// in sessionStorage so a refresh during the "upload documents" step doesn't
// strand the person. sessionStorage is per-tab and cleared when the tab
// closes; storage can be unavailable, so every access is guarded.
const REG_KEY = 'agri_reg_token';
const readStored = () => { try { return sessionStorage.getItem(REG_KEY); } catch { return null; } };
let registrationToken = readStored();
export const getRegistrationToken = () => registrationToken || (registrationToken = readStored());
export const setRegistrationToken = (token) => {
  registrationToken = token;
  try { token ? sessionStorage.setItem(REG_KEY, token) : sessionStorage.removeItem(REG_KEY); } catch { /* ignore */ }
};
export const clearRegistrationToken = () => setRegistrationToken(null);

// ─── CORE FETCH ───────────────────────────────────────────────────────────────
// Errors thrown from here carry machine-readable fields so screens can tell a
// signed-out session (status 401) from a permission problem (403) from a
// dead network (isNetwork) - see lib/errors.js. The message stays the same
// human-readable string callers have always shown.
function apiError(message, extra = {}) {
  return Object.assign(new Error(message), extra);
}

async function apiFetch(path, options = {}) {
  // multipart bodies must NOT get a JSON Content-Type: the browser has to
  // add the multipart boundary itself.
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include', // sends the httpOnly refresh cookie automatically
    });
  } catch {
    throw apiError('Network problem — please check your connection and try again.', { isNetwork: true });
  }

  // Try to refresh token on 401 (cookie-based — no token passed manually)
  if (res.status === 401 && !options._retry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiFetch(path, { ...options, _retry: true });
    }
    clearTokens();
    // NOTE: previously this did a hard `window.location.href = '/'` here,
    // which force-navigated the *entire app* to the home page any time any
    // 401 happened — including optional/authenticated calls made from
    // public pages (e.g. WarehousePage calling apiGetMyReceipts() for a
    // guest). That's what caused "click Warehouses -> flashes -> bounced
    // to Home": the page mounted fine, then its receipts call 401'd, the
    // refresh failed (no session), and this line yanked the user away.
    // Real auth gating is already handled by <ProtectedRoute> in App.jsx
    // and by AuthContext's own silent-refresh-on-boot effect, so we just
    // throw here and let each call site's existing .catch() decide what
    // to do (WarehousePage already falls back to mock data, for example).
    throw apiError('Unauthorized', { status: 401 });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data?.error?.message ||
      (Array.isArray(data?.message) ? data.message[0] : data?.message) ||
      `Request failed (${res.status})`;
    throw apiError(message, { status: res.status });
  }
  return data;
}

// Single-flight: when several requests 401 at once (dashboards fire many in
// parallel when the access token expires) they must share ONE refresh call.
// The refresh token rotates on every use, so a second parallel call would
// present the already-used token, fail, and wrongly sign the user out.
let refreshInFlight = null;

function tryRefresh() {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

async function doRefresh() {
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // sends the httpOnly refresh cookie
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data.accessToken) return false;
    setAccessToken(data.accessToken);
    return true;
  } catch {
    return false;
  }
}

// ─── AUTH ──────────────────────────────────────────────────────────────────────
export async function apiRegister({ phoneNumber, email, password, role, fullName }) {
  return apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ phoneNumber: phoneNumber || undefined, email: email || undefined, password, role, fullName }),
  });
}

export async function apiResendOtp(identifier) {
  return apiFetch('/auth/resend-otp', { method: 'POST', body: JSON.stringify({ identifier }) });
}

export async function apiVerifyOtp({ identifier, otp, purpose = 'phone_verify' }) {
  // No longer auto-logs the user in — verifying OTP moves the account to
  // "pending admin approval," it does not grant login tokens. It DOES
  // return a short-lived registrationToken, scoped only to the KYC
  // submit/status endpoints, so the next step (document upload) has
  // something valid to authenticate with. Stash it the same way the login
  // access token is stashed — in memory only.
  const data = await apiFetch('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ identifier, otp, purpose }),
  });
  if (data?.registrationToken) setRegistrationToken(data.registrationToken);
  return data;
}

export async function apiLogin({ identifier, password }) {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  if (data?.accessToken) setAccessToken(data.accessToken);
  return data;
}

export async function apiLogout() {
  await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
  clearTokens();
}

export async function apiGetMe() {
  return apiFetch('/auth/me');
}

export async function apiGetKycStatus() {
  return apiFetch('/auth/kyc/status');
}

export async function apiGetKycDocumentSignedUrl(docId) {
  return apiFetch(`/auth/kyc/documents/${docId}/signed-url`);
}

export async function apiSubmitKyc(formData) {
  // Prefer the registration token (mid-registration, not logged in yet).
  // Falls back to a normal access token for an already-approved user
  // re-uploading/replacing a document from My Portal -> Documents — the
  // backend's KycAuthGuard accepts either.
  const token = getRegistrationToken() || getToken();
  const res = await fetch(`${BASE}/auth/kyc/submit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData, // multipart — don't set Content-Type manually
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || (Array.isArray(data?.message) ? data.message[0] : data?.message) || 'KYC submission failed');
  return data;
}

export async function apiForgotPassword(identifier) {
  return apiFetch('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ identifier }),
  });
}

export async function apiResetPassword({ identifier, otp, newPassword }) {
  return apiFetch('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ identifier, otp, newPassword }),
  });
}

// ─── SELF-SERVICE ───────────────────────────────────────────────────────────
export async function apiChangePassword({ currentPassword, newPassword }) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function apiDeactivateSelf() {
  return apiFetch('/auth/deactivate-self', { method: 'POST' });
}

export async function apiGetMyDocuments() {
  return apiFetch('/auth/my-documents');
}

export async function apiGetMyActivity() {
  return apiFetch('/auth/my-activity');
}

// ─── USERS ─────────────────────────────────────────────────────────────────────
export async function apiGetProfile() {
  return apiFetch('/users/profile');
}

export async function apiUpdateProfile(data) {
  return apiFetch('/users/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function apiGetPublicProfile(userId) {
  return apiFetch(`/users/${userId}`);
}

// ─── PRODUCTS ──────────────────────────────────────────────────────────────────
export async function apiGetProducts(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'All'))
  ).toString();
  return apiFetch(`/products${qs ? `?${qs}` : ''}`);
}

// Milestone 7: stage options for the marketplace filter, with live listing counts.
export async function apiGetStageOptions(category) {
  const qs = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  return apiFetch(`/products/stage-options${qs}`);
}

export async function apiGetProduct(id, displayUnit) {
  const qs = displayUnit ? `?displayUnit=${encodeURIComponent(displayUnit)}` : '';
  return apiFetch(`/products/${id}${qs}`);
}

export async function apiGetSellerProfile(sellerId) {
  return apiFetch(`/products/seller/${sellerId}`);
}

export async function apiGetMyProducts() {
  return apiFetch('/products/my');
}

export async function apiGetSavedProducts() {
  return apiFetch('/products/saved');
}

export async function apiCreateProduct(data) {
  return apiFetch('/products', { method: 'POST', body: JSON.stringify(data) });
}

export async function apiUpdateProduct(id, data) {
  return apiFetch(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export async function apiChangeProductStatus(id, status) {
  return apiFetch(`/products/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function apiDeleteProduct(id) {
  return apiFetch(`/products/${id}`, { method: 'DELETE' });
}

// ─── PRODUCT MEDIA (display picture + docs on a marketplace listing) ───────────
// apiUploadProductMedia / apiSetProductMediaPrimary are defined further down
// in this file (kept there from when the backend endpoints were first
// scaffolded) — see the "PRODUCT MEDIA" note near apiToggleSaveProduct.

export async function apiToggleSaveProduct(id) {
  return apiFetch(`/products/${id}/save`, { method: 'POST' });
}

export async function apiUploadProductMedia(productId, files, type = 'image') {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  formData.append('type', type);
  // Through apiFetch so an expired token is refreshed and errors are uniform.
  return apiFetch(`/products/${productId}/media`, { method: 'POST', body: formData });
}

export async function apiDeleteProductMedia(mediaId) {
  return apiFetch(`/products/media/${mediaId}`, { method: 'DELETE' });
}

// ─── OFFERS ────────────────────────────────────────────────────────────────────
// requestId: one id per "Send" intent (Idempotency-Key) so a retry can never create a second offer.
export async function apiSubmitOffer({ productId, offeredPrice, quantity, message, paymentTerms, acceptTerms }, requestId) {
  return apiFetch('/offers', {
    method: 'POST',
    headers: requestId ? { 'Idempotency-Key': requestId } : {},
    body: JSON.stringify({ productId, offeredPrice, quantity, message, paymentTerms, acceptTerms }),
  });
}

// Validate terms on the server and get the canonical form + summary + schedule.
export async function apiPreviewPaymentTerms(paymentTerms, totalAmount) {
  return apiFetch('/offers/terms/preview', { method: 'POST', body: JSON.stringify({ paymentTerms, totalAmount }) });
}

// Negotiation: either party answers the current round with a new proposal.
export async function apiProposeRound(offerId, { price, quantity, paymentTerms, message, roundId }, requestId) {
  return apiFetch(`/offers/${offerId}/rounds`, {
    method: 'POST',
    headers: requestId ? { 'Idempotency-Key': requestId } : {},
    body: JSON.stringify({ price, quantity, paymentTerms, message, roundId }),
  });
}
export async function apiGetOfferRounds(offerId) {
  return apiFetch(`/offers/${offerId}/rounds`);
}

export async function apiGetReceivedOffers() {
  return apiFetch('/offers/received');
}

export async function apiGetOfferMessages(offerId) {
  return apiFetch(`/offers/${offerId}/messages`);
}
export async function apiPostOfferMessage(offerId, body) {
  return apiFetch(`/offers/${offerId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
}

export async function apiGetSentOffers() {
  return apiFetch('/offers/sent');
}

// body: { acceptTerms: true, roundId } - roundId is the round the person reviewed;
// the server answers 409 if a newer round replaced it in the meantime.
export async function apiAcceptOffer(offerId, body = {}) {
  return apiFetch(`/offers/${offerId}/accept`, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function apiRejectOffer(offerId, reason) {
  return apiFetch(`/offers/${offerId}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

// Buyer side of a negotiation: accept the seller's counter (order is created
// at the counter price) or withdraw an open offer / decline a counter.
export async function apiAcceptCounter(offerId, body = {}) {
  return apiFetch(`/offers/${offerId}/accept-counter`, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function apiWithdrawOffer(offerId) {
  return apiFetch(`/offers/${offerId}/withdraw`, { method: 'PATCH' });
}

export async function apiCounterOffer(offerId, { counterPrice, counterMessage }) {
  return apiFetch(`/offers/${offerId}/counter`, {
    method: 'PATCH',
    body: JSON.stringify({ counterPrice, counterMessage }),
  });
}

// ─── SELLER INVOICES ───────────────────────────────────────────────────────────
export async function apiSaleGetMyInvoices() { return apiFetch('/invoices/my'); }          // buyer: invoices addressed to me
export async function apiGetIssuedInvoices() { return apiFetch('/invoices/issued'); }  // seller: invoices I issued
export async function apiSaleGetInvoice(id) { return apiFetch(`/invoices/${id}`); }
export async function apiGetInvoicePreview(orderId) { return apiFetch(`/invoices/order/${orderId}/preview`); }
// The seller has reviewed the preview and confirms; previewToken ties the confirmation to what was shown.
export async function apiIssueInvoice(orderId, { previewToken } = {}) {
  return apiFetch(`/invoices/order/${orderId}`, { method: 'POST', body: JSON.stringify({ confirm: true, previewToken }) });
}
export async function apiSubmitInvoicePayment(id, { reference, note }) {
  return apiFetch(`/invoices/${id}/submit-payment`, { method: 'POST', body: JSON.stringify({ reference, note }) });
}
// Chronological order activity trail (Milestone 5): { orderId, events: [{ id, at, area, title, detail, actor, outcome }] }
export async function apiGetOrderActivity(orderId) { return apiFetch(`/orders/${orderId}/activity`); }

// Proof of payment (Milestone 3B): one multipart request, field name 'files'.
export async function apiUploadInvoiceEvidence(invoiceId, files) {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  return apiFetch(`/invoices/${invoiceId}/evidence`, { method: 'POST', body: formData });
}
export async function apiGetInvoiceEvidence(invoiceId) { return apiFetch(`/invoices/${invoiceId}/evidence`); }
export async function apiGetInvoiceEvidenceUrl(invoiceId, evidenceId) { return apiFetch(`/invoices/${invoiceId}/evidence/${evidenceId}/url`); }
export async function apiRemoveInvoiceEvidence(invoiceId, evidenceId) { return apiFetch(`/invoices/${invoiceId}/evidence/${evidenceId}`, { method: 'DELETE' }); }
export async function apiSaleConfirmInvoicePayment(id) { return apiFetch(`/invoices/${id}/confirm-payment`, { method: 'POST' }); }
export async function apiRejectInvoicePayment(id, reason) {
  return apiFetch(`/invoices/${id}/reject-payment`, { method: 'POST', body: JSON.stringify({ reason }) });
}
export async function apiVoidInvoice(id, reason) {
  return apiFetch(`/invoices/${id}/void`, { method: 'POST', body: JSON.stringify({ reason }) });
}
export async function apiReplaceInvoice(id, reason) {
  return apiFetch(`/invoices/${id}/replace`, { method: 'POST', body: JSON.stringify({ reason }) });
}

// ─── ORDERS ────────────────────────────────────────────────────────────────────
export async function apiGetOrders(role = 'buyer', status) {
  const qs = new URLSearchParams({ role, ...(status ? { status } : {}) }).toString();
  return apiFetch(`/orders?${qs}`);
}

export async function apiGetOrder(id) {
  return apiFetch(`/orders/${id}`);
}

// Seller acceptance of an order that is awaiting it (only when the platform's acceptance step is on).
export async function apiAcceptOrder(id) { return apiFetch(`/orders/${id}/accept`, { method: 'POST' }); }
export async function apiDeclineOrder(id, reason) { return apiFetch(`/orders/${id}/decline`, { method: 'POST', body: JSON.stringify({ reason }) }); }

export async function apiUpdateOrderStatus(id, status, note) {
  return apiFetch(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
  });
}

// ─── WAREHOUSE ─────────────────────────────────────────────────────────────────
export async function apiGetWarehouses(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'All'))
  ).toString();
  const res = await apiFetch(`/warehouse${qs ? `?${qs}` : ''}`);
  // Backend now paginates ({ data, meta }) — unwrap so existing callers
  // that expect a plain array keep working unchanged. Use
  // apiGetWarehousesPaged() below if you need the meta (totalPages etc).
  return Array.isArray(res) ? res : res?.data || [];
}

export async function apiGetWarehousesPaged(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'All'))
  ).toString();
  return apiFetch(`/warehouse${qs ? `?${qs}` : ''}`);
}

export async function apiGetWarehouse(id) {
  return apiFetch(`/warehouse/${id}`);
}

export async function apiBookStorage(data) {
  return apiFetch('/warehouse/book', { method: 'POST', body: JSON.stringify(data) });
}

export async function apiGetMyBookings() {
  return apiFetch('/warehouse/bookings/my');
}

export async function apiGetBooking(id) {
  return apiFetch(`/warehouse/bookings/${id}`);
}

export async function apiAcceptBooking(id) {
  return apiFetch(`/warehouse/bookings/${id}/accept`, { method: 'PATCH' });
}

export async function apiRejectBooking(id, reason) {
  return apiFetch(`/warehouse/bookings/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

export async function apiCancelBooking(id, reason) {
  return apiFetch(`/warehouse/bookings/${id}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

export async function apiCompleteBooking(id) {
  return apiFetch(`/warehouse/bookings/${id}/complete`, { method: 'PATCH' });
}

export async function apiGetMyReceipts() {
  return apiFetch('/warehouse/receipts/my');
}

export async function apiGetReceipt(id) {
  return apiFetch(`/warehouse/receipts/${id}`);
}

export async function apiApplyLien(data, idemKey) {
  return apiFetch('/warehouse/lien/apply', { method: 'POST', headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined, body: JSON.stringify(data) });
}

export async function apiReleaseLien(lienId, note) {
  return apiFetch(`/warehouse/lien/${lienId}/release`, {
    method: 'PATCH',
    body: JSON.stringify({ note }),
  });
}

export async function apiWithdrawLien(lienId) {
  return apiFetch(`/warehouse/lien/${lienId}/withdraw`, { method: 'PATCH' });
}

// Admin / moderator: loan-application queue
export async function apiAdminGetLiens(status) {
  return apiFetch(`/warehouse/admin/liens${status ? `?status=${status}` : ''}`);
}
export async function apiAdminConfirmLien(lienId, data) {
  return apiFetch(`/warehouse/admin/liens/${lienId}/confirm`, { method: 'PATCH', body: JSON.stringify(data) });
}
export async function apiAdminRejectLien(lienId, note) {
  return apiFetch(`/warehouse/admin/liens/${lienId}/reject`, { method: 'PATCH', body: JSON.stringify({ note }) });
}

// Admin: platform settings (fee + commodity price table) and order totals
export async function apiAdminGetSettings() {
  return apiFetch('/settings/admin');
}
export async function apiAdminSetPlatformFee(platformFeePct) {
  return apiFetch('/settings/admin/platform-fee', { method: 'PUT', body: JSON.stringify({ platformFeePct }) });
}
export async function apiAdminSetOrderAcceptance(required) {
  return apiFetch('/settings/admin/order-acceptance', { method: 'PUT', body: JSON.stringify({ required }) });
}
export async function apiAdminSetCommodityPrice(commodity, pricePerTon) {
  return apiFetch('/settings/admin/commodity-prices', { method: 'PUT', body: JSON.stringify({ commodity, pricePerTon }) });
}
export async function apiAdminDeleteCommodityPrice(commodity) {
  return apiFetch(`/settings/admin/commodity-prices/${encodeURIComponent(commodity)}`, { method: 'DELETE' });
}
export async function apiAdminGetOrderSummary() {
  return apiFetch('/orders/admin/summary');
}

// ─── NOTIFICATIONS ──────────────────────────────────────────────────────────
export async function apiGetNotifications(limit = 30) {
  return apiFetch(`/notifications?limit=${limit}`);
}
export async function apiGetUnreadNotificationCount() {
  return apiFetch('/notifications/unread-count');
}
export async function apiMarkNotificationRead(id) {
  return apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
}
// Milestone 8: notifications centre
export async function apiGetNotificationCentre({ unreadOnly, type, page = 1, limit = 20 } = {}) {
  const qs = new URLSearchParams({ page, limit, ...(unreadOnly && { unreadOnly: 'true' }), ...(type && type !== 'All' && { type }) });
  return apiFetch(`/notifications/centre?${qs}`);
}
export async function apiMarkNotificationUnread(id) { return apiFetch(`/notifications/${id}/unread`, { method: 'PATCH' }); }
export async function apiDeleteNotification(id) { return apiFetch(`/notifications/${id}`, { method: 'DELETE' }); }
export async function apiClearReadNotifications() { return apiFetch('/notifications/read', { method: 'DELETE' }); }
export async function apiGetNotificationPrefs() { return apiFetch('/notifications/preferences'); }
export async function apiSetNotificationPref(type, muted) {
  return apiFetch('/notifications/preferences', { method: 'PUT', body: JSON.stringify({ type, muted }) });
}
export async function apiMarkAllNotificationsRead() {
  return apiFetch('/notifications/read-all', { method: 'PATCH' });
}

// ─── ADMIN: COMPLETE LISTING DETAIL ─────────────────────────────────────────
// type: warehouse | testing_agency | transport | product
export async function apiAdminGetListingDetail(type, id) {
  return apiFetch(`/admin-review/${type}/${id}`);
}

export async function apiBuyInsurance(data, idemKey) {
  return apiFetch('/warehouse/insurance/buy', { method: 'POST', headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined, body: JSON.stringify(data) });
}

export async function apiGetWarehouseDashboard(warehouseId) {
  return apiFetch(`/warehouse/dashboard/operator${warehouseId ? `?warehouseId=${warehouseId}` : ''}`);
}

export async function apiRegisterWarehouse(data, idemKey) {
  return apiFetch('/warehouse/register', { method: 'POST', headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined, body: JSON.stringify(data) });
}

export async function apiUpdateWarehouse(id, data) {
  return apiFetch(`/warehouse/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export async function apiQuoteWarehouseRate(id, { commodity, quantityTons, durationDays, includeInsurance }) {
  const qs = new URLSearchParams({
    commodity: commodity || '',
    quantityTons: String(quantityTons || 0),
    durationDays: String(durationDays || 0),
    includeInsurance: includeInsurance ? 'true' : 'false',
  }).toString();
  return apiFetch(`/warehouse/${id}/quote?${qs}`);
}

export async function apiIssueReceipt(bookingId, { qualityMetrics, actualQuantityTons }, idemKey) {
  return apiFetch(`/warehouse/receipts/issue/${bookingId}`, {
    method: 'POST',
    headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined,
    body: JSON.stringify({ qualityMetrics, actualQuantityTons }),
  });
}

// ─── INVOICE / GRN / GATE-OUT PASS (NEW_Changes item 10) ──────────────────────
export async function apiGenerateInvoice(bookingId) {
  return apiFetch(`/warehouse/bookings/${bookingId}/invoice`, { method: 'POST' });
}
export async function apiGetInvoice(id) {
  return apiFetch(`/warehouse/invoices/${id}`);
}
export async function apiGetMyInvoices() {
  return apiFetch('/warehouse/invoices/my');
}
export async function apiGetOperatorInvoices() {
  return apiFetch('/warehouse/invoices/operator');
}
export async function apiConfirmInvoicePayment(id, paymentReference) {
  return apiFetch(`/warehouse/invoices/${id}/confirm-payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentReference }),
  });
}
export async function apiGetBookingMessages(bookingId) {
  return apiFetch(`/warehouse/bookings/${bookingId}/messages`);
}
export async function apiPostBookingMessage(bookingId, body, kind = 'MESSAGE') {
  return apiFetch(`/warehouse/bookings/${bookingId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body, kind }),
  });
}
export async function apiGetGrn(id) {
  return apiFetch(`/warehouse/grn/${id}`);
}
export async function apiRequestGateOut(bookingId, { quantityTons, requestNote, auctionAwardId } = {}) {
  return apiFetch(`/warehouse/bookings/${bookingId}/gate-out-request`, {
    method: 'POST',
    body: JSON.stringify({ quantityTons, requestNote, auctionAwardId }),
  });
}
export async function apiGetGateOutPass(id) {
  return apiFetch(`/warehouse/gate-out/${id}`);
}
export async function apiGetMyGateOutPasses() {
  return apiFetch('/warehouse/gate-out/my');
}
export async function apiGetOperatorGateOutPasses() {
  return apiFetch('/warehouse/gate-out/operator');
}
export async function apiApproveGateOut(id) {
  return apiFetch(`/warehouse/gate-out/${id}/approve`, { method: 'PATCH' });
}
export async function apiRejectGateOut(id, rejectionNote) {
  return apiFetch(`/warehouse/gate-out/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ rejectionNote }),
  });
}

// ─── MEDIA — GENERIC LISTINGS (warehouse / testing_agency / transport) ────────
// apiGetListingMedia / apiUploadListingMedia / apiSetListingMediaPrimary /
// apiDeleteListingMedia are defined further down in this file, near the
// admin warehouse/transport/testing endpoints (kept there from when the
// backend media endpoints were first scaffolded).

// ─── TESTING ───────────────────────────────────────────────────────────────────
export async function apiGetAgencies(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v))
  ).toString();
  const res = await apiFetch(`/testing/agencies${qs ? `?${qs}` : ''}`);
  return Array.isArray(res) ? res : res?.data || [];
}

// idemKey: one Idempotency-Key per submit intent (a retry can never create a second request).
export async function apiBookTesting(data, idemKey) {
  return apiFetch('/testing/requests', {
    method: 'POST',
    headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined,
    body: JSON.stringify(data),
  });
}

export async function apiGetMyTestingRequests(role = 'requester') {
  return apiFetch(`/testing/requests/my?role=${role}`);
}

export async function apiUpdateTestingStatus(requestId, status, note) {
  return apiFetch(`/testing/requests/${requestId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note: note || undefined }),
  });
}

export async function apiSubmitTestingReport(requestId, { reportUrl, reportData }) {
  return apiFetch(`/testing/requests/${requestId}/report`, {
    method: 'POST',
    body: JSON.stringify({ reportUrl, reportData }),
  });
}

// ─── TESTING AGENCY — OPERATOR SELF-SERVICE ────────────────────────────────
export async function apiRegisterAgency(data) {
  return apiFetch('/testing/register', { method: 'POST', body: JSON.stringify(data) });
}

export async function apiGetMyAgency() {
  return apiFetch('/testing/my-agency');
}

export async function apiUpdateMyAgency(data) {
  return apiFetch('/testing/my-agency', { method: 'PATCH', body: JSON.stringify(data) });
}

// ─── TRANSPORT ─────────────────────────────────────────────────────────────────
// Public pages; the id is the account (user) id.
export async function apiGetAgencyProfile(userId) {
  return apiFetch(`/testing/agencies/${encodeURIComponent(userId)}`);
}
export async function apiGetTransporterProfile(userId) {
  return apiFetch(`/transport/providers/${encodeURIComponent(userId)}`);
}

export async function apiGetTransporters(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v))
  ).toString();
  const res = await apiFetch(`/transport/providers${qs ? `?${qs}` : ''}`);
  return Array.isArray(res) ? res : res?.data || [];
}

// Optional new fields: providerId (send straight to a transporter), deliveryDeadline, commodity, cargoType,
// specialHandling, contactName, contactPhone (the server defaults contact to the requester's profile).
// Empty values are dropped. Response carries requestRef (TRQ-).
export async function apiCreateTransportRequest(data, requestId) {
  const body = {};
  Object.entries(data || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && !(typeof v === 'string' && !v.trim())) body[k] = typeof v === 'string' ? v.trim() : v; });
  return apiFetch('/transport/requests', { method: 'POST', headers: requestId ? { 'Idempotency-Key': requestId } : {}, body: JSON.stringify(body) });
}

export async function apiBookTransport({ requestId, providerId, agreedPrice }) {
  return apiFetch('/transport/book', {
    method: 'POST',
    body: JSON.stringify({ requestId, providerId, agreedPrice }),
  });
}

export async function apiGetMyTransportRequests(role = 'requester') {
  return apiFetch(`/transport/requests/my?role=${role}`);
}

export async function apiTrackShipment(requestId) {
  return apiFetch(`/transport/track/${requestId}`);
}

// DELIVERED requires receiverName (delivery evidence); deliveryNote / deliveredQuantityTons are optional.
export async function apiUpdateTracking(requestId, data = {}) {
  const body = { ...data };
  if (body.status === 'DELIVERED') {
    body.receiverName = (body.receiverName || '').trim();
    if (!body.receiverName) throw new Error('Enter who received the goods before marking the shipment delivered.');
    if (body.deliveryNote !== undefined) { body.deliveryNote = String(body.deliveryNote).trim() || undefined; }
    if (body.deliveredQuantityTons !== undefined && body.deliveredQuantityTons !== '') body.deliveredQuantityTons = Number(body.deliveredQuantityTons);
    else delete body.deliveredQuantityTons;
  }
  return apiFetch(`/transport/requests/${requestId}/tracking`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

// ─── TRANSPORT PROVIDER — OPERATOR SELF-SERVICE ────────────────────────────
export async function apiRegisterProvider(data) {
  return apiFetch('/transport/register', { method: 'POST', body: JSON.stringify(data) });
}

export async function apiGetMyProvider() {
  return apiFetch('/transport/my-provider');
}

export async function apiUpdateMyProvider(data) {
  return apiFetch('/transport/my-provider', { method: 'PATCH', body: JSON.stringify(data) });
}

// ─── ADMIN ─────────────────────────────────────────────────────────────────────
export async function apiAdminGetUsers(params = {}) {
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v))).toString();
  return apiFetch(`/users/admin/list${qs ? `?${qs}` : ''}`);
}

export async function apiAdminGetUserDetail(userId) {
  return apiFetch(`/users/admin/${userId}/detail`);
}

export async function apiAdminUpdateKyc(userId, status, note) {
  return apiFetch(`/users/admin/${userId}/kyc`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
  });
}

// ─── KYC CLARIFICATION THREAD (Round 2 Milestone 3) ────────────────────────
// Reusable request/respond/resolve workflow — see ReviewClarification in
// the backend schema. Round 2 Milestone 6 reuses this same workflow for
// provider profile review (warehouse/testing agency/transport listings)
// — see the PROVIDER LISTING CLARIFICATION section further down.
export async function apiGetMyKycClarifications() {
  return apiFetch('/review/clarifications/my/kyc');
}

// Generic: opens a new clarification request against any supported
// subjectType (USER_KYC has its own specialized wrapper —
// apiAdminUpdateKyc with status 'INFO_REQUESTED' — since that one also
// needs to flip kycStatus; provider profile types have no such side
// effect, so they go through this generic endpoint directly).
export async function apiRequestClarification(subjectType, subjectId, requestMessage) {
  return apiFetch('/review/clarifications', {
    method: 'POST',
    body: JSON.stringify({ subjectType, subjectId, requestMessage }),
  });
}

export async function apiGetClarifications(subjectType, subjectId) {
  const qs = new URLSearchParams({ subjectType, subjectId }).toString();
  return apiFetch(`/review/clarifications?${qs}`);
}

// files: array of File objects (optional)
// clientRequestId: one id per "Send" intent. The server stores at most one
// message per (clarification, id), so a retry or double-click can never
// create a duplicate. Goes through apiFetch so an expired access token is
// refreshed and the call retried exactly like every other request (the old
// raw fetch skipped that, which is how a single reply could surface as an
// "Unauthorized" error).
export async function apiRespondToClarification(clarificationId, responseMessage, files = [], clientRequestId) {
  const formData = new FormData();
  formData.append('responseMessage', responseMessage);
  files.forEach(f => formData.append('attachments', f));
  return apiFetch(`/review/clarifications/${clarificationId}/respond`, {
    method: 'POST',
    headers: clientRequestId ? { 'Idempotency-Key': clientRequestId } : {},
    body: formData, // multipart — apiFetch leaves Content-Type to the browser
  });
}

export async function apiResolveClarification(clarificationId) {
  return apiFetch(`/review/clarifications/${clarificationId}/resolve`, { method: 'PATCH' });
}

export async function apiGetClarificationAttachmentUrl(clarificationId, attachmentId) {
  return apiFetch(`/review/clarifications/${clarificationId}/attachments/${attachmentId}/signed-url`);
}

// ─── PROVIDER LISTING CLARIFICATION (Round 2 Milestone 6) ──────────────────
// Convenience for a provider operator's own listing thread — mirrors
// apiGetMyKycClarifications above. subjectType is one of
// 'WAREHOUSE_PROFILE' | 'TESTING_AGENCY_PROFILE' | 'TRANSPORT_PROFILE'.
export async function apiGetMyProviderClarifications(subjectType) {
  return apiFetch(`/review/clarifications/my/provider/${subjectType}`);
}

export async function apiAdminSetUserActive(userId, isActive) {
  return apiFetch(`/users/admin/${userId}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function apiAdminGetProducts(params = {}) {
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v))).toString();
  return apiFetch(`/products/admin/all${qs ? `?${qs}` : ''}`);
}

export async function apiAdminApproveProduct(productId) {
  return apiFetch(`/products/admin/${productId}/approve`, { method: 'PATCH' });
}

export async function apiAdminRejectProduct(productId, reason) {
  return apiFetch(`/products/admin/${productId}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

export async function apiAdminRemoveProduct(productId, reason) {
  return apiFetch(`/products/admin/${productId}/remove`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

export async function apiAdminRestoreProduct(productId) {
  return apiFetch(`/products/admin/${productId}/restore`, { method: 'PATCH' });
}

export async function apiAdminGetOrders(params = {}) {
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v))).toString();
  return apiFetch(`/orders/admin${qs ? `?${qs}` : ''}`);
}

export async function apiAdminResolveDispute(orderId, resolution, note) {
  return apiFetch(`/orders/admin/${orderId}/resolve-dispute`, {
    method: 'PATCH',
    body: JSON.stringify({ resolution, note }),
  });
}

export async function apiAdminGetWarehouses() {
  return apiFetch('/warehouse/admin/all');
}

export async function apiAdminVerifyWarehouse(warehouseId, verified) {
  return apiFetch(`/warehouse/admin/${warehouseId}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ verified }),
  });
}

// ─── CATEGORIES ─────────────────────────────────────────────────────────────────
export async function apiGetCategories() {
  return apiFetch('/categories');
}

export async function apiAdminGetCategories() {
  return apiFetch('/categories/admin/all');
}

export async function apiAdminCreateCategory({ name, icon, description, sortOrder }) {
  return apiFetch('/categories/admin', {
    method: 'POST',
    body: JSON.stringify({ name, icon, description, sortOrder }),
  });
}

export async function apiAdminUpdateCategory(id, data) {
  return apiFetch(`/categories/admin/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function apiAdminDeactivateCategory(id) {
  return apiFetch(`/categories/admin/${id}/deactivate`, { method: 'PATCH' });
}

export async function apiAdminReactivateCategory(id) {
  return apiFetch(`/categories/admin/${id}/reactivate`, { method: 'PATCH' });
}

// ─── CITIES ─────────────────────────────────────────────────────────────────────
export async function apiGetCities(province) {
  const qs = province ? `?province=${encodeURIComponent(province)}` : '';
  return apiFetch(`/cities${qs}`);
}

export async function apiAdminGetCities() {
  return apiFetch('/cities/admin/all');
}

export async function apiAdminCreateCity({ name, province, sortOrder }) {
  return apiFetch('/cities/admin', { method: 'POST', body: JSON.stringify({ name, province, sortOrder }) });
}

export async function apiAdminUpdateCity(id, data) {
  return apiFetch(`/cities/admin/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export async function apiAdminDeactivateCity(id) {
  return apiFetch(`/cities/admin/${id}/deactivate`, { method: 'PATCH' });
}

export async function apiAdminReactivateCity(id) {
  return apiFetch(`/cities/admin/${id}/reactivate`, { method: 'PATCH' });
}

// ─── UNITS ──────────────────────────────────────────────────────────────────────
export async function apiGetUnits(categorySlug) {
  const qs = categorySlug ? `?category=${encodeURIComponent(categorySlug)}` : '';
  return apiFetch(`/units${qs}`);
}

export async function apiAdminGetUnits() {
  return apiFetch('/units/admin/all');
}

// Units a buyer may view/search in (active, buyer-selectable, convertible).
export async function apiGetBuyerUnits(categorySlug) {
  const qs = categorySlug ? `?category=${encodeURIComponent(categorySlug)}` : '';
  return apiFetch(`/units/buyer${qs}`);
}

// Server-side conversion (the single source of truth for factors).
export async function apiConvertUnits({ value, from, to, category }) {
  const qs = new URLSearchParams({ value: String(value), from, to, ...(category ? { category } : {}) });
  return apiFetch(`/units/convert?${qs}`);
}

// Accepts name, categoryId, sortOrder + the Milestone 2A conversion fields
// (symbol, dimension, isBase, factorToBase | relativeToUnitId + relativeQuantity,
// sellerSelectable, buyerSelectable).
export async function apiAdminCreateUnit(data) {
  return apiFetch('/units/admin', { method: 'POST', body: JSON.stringify(data) });
}

export async function apiAdminMakeBaseUnit(id) {
  return apiFetch(`/units/admin/${id}/make-base`, { method: 'PATCH' });
}

export async function apiAdminUpdateUnit(id, data) {
  return apiFetch(`/units/admin/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export async function apiAdminDeactivateUnit(id) {
  return apiFetch(`/units/admin/${id}/deactivate`, { method: 'PATCH' });
}

export async function apiAdminReactivateUnit(id) {
  return apiFetch(`/units/admin/${id}/reactivate`, { method: 'PATCH' });
}

// ─── ADMIN: USER MANAGEMENT ──────────────────────────────────────────────────
export async function apiAdminCreateUser({ phoneNumber, email, fullName, role, password }) {
  return apiFetch('/auth/admin/create-user', {
    method: 'POST',
    body: JSON.stringify({ phoneNumber: phoneNumber || undefined, email: email || undefined, fullName, role, password: password || undefined }),
  });
}

export async function apiAdminResetUserPassword(userId, newPassword) {
  return apiFetch(`/auth/admin/${userId}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ newPassword: newPassword || undefined }),
  });
}

// ─── MODERATOR (delegated staff) ────────────────────────────────────────────
export async function apiModeratorRecommend(userId, note) {
  return apiFetch(`/auth/moderator/${userId}/recommend`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

// ─── ADMIN: DELIST SERVICE LISTINGS ─────────────────────────────────────────
export async function apiAdminSetTestingAgencyActive(id, isActive) {
  return apiFetch(`/testing/admin/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
}

// Round 2, Milestone 6 — mirrors apiAdminVerifyWarehouse below (which
// previously had no equivalent for testing agencies/transport providers).
export async function apiAdminVerifyTestingAgency(id, verified) {
  return apiFetch(`/testing/admin/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) });
}

export async function apiAdminGetAllAgencies() {
  return apiFetch('/testing/admin/all');
}

export async function apiAdminSetTransportActive(id, isActive) {
  return apiFetch(`/transport/admin/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
}

// Round 2, Milestone 6.
export async function apiAdminVerifyTransport(id, verified) {
  return apiFetch(`/transport/admin/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) });
}

export async function apiAdminGetAllTransporters() {
  return apiFetch('/transport/admin/all');
}

export async function apiAdminSetWarehouseActive(id, isActive) {
  return apiFetch(`/warehouse/admin/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
}

// ─── LISTING MEDIA (warehouse / testing agency / transport) ────────────────
export async function apiGetListingMedia(entityType, entityId) {
  return apiFetch(`/media/${entityType}/${entityId}`);
}

export async function apiUploadListingMedia(entityType, entityId, files, type = 'image') {
  const token = getToken();
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  const res = await fetch(`${BASE}/media/${entityType}/${entityId}?type=${type}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'include',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Upload failed');
  return data;
}

export async function apiSetListingMediaPrimary(mediaId) {
  return apiFetch(`/media/${mediaId}/set-primary`, { method: 'PATCH' });
}

export async function apiDeleteListingMedia(mediaId) {
  return apiFetch(`/media/${mediaId}`, { method: 'DELETE' });
}

export async function apiSetProductMediaPrimary(mediaId) {
  return apiFetch(`/products/media/${mediaId}/set-primary`, { method: 'PATCH' });
}

// ─── ROUND 3 · M5 ──────────────────────────────────────────────────────────────
export async function apiGetPublicStats() {
  return apiFetch('/public/stats');
}

// Transport: quote rounds → accept → driver/tracking → acknowledge / dispute / invoice (Phase 3)
const idem = (requestId) => (requestId ? { 'Idempotency-Key': requestId } : {});
const tpath = (id, tail) => `/transport/requests/${id}/${tail}`;
const send = (path, method, body, requestId) => apiFetch(path, { method, headers: idem(requestId), ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// Body for quote / counter rounds. Server computes totalPrice (base + charges); never send a total.
function quoteBody({ price, additionalCharges, estimatedPickup, estimatedArrival, vehicleDetails, paymentTerms, conditions, validHours, note, roundId }) {
  const charges = (additionalCharges || []).filter(c => c && String(c.label || '').trim() && Number(c.amount) > 0)
    .map(c => ({ label: String(c.label).trim(), amount: Number(c.amount) }));
  return {
    price: Number(price),
    additionalCharges: charges.length ? charges : undefined,
    estimatedPickup: estimatedPickup || undefined,
    estimatedArrival: estimatedArrival || undefined,
    vehicleDetails: vehicleDetails || undefined,
    paymentTerms: paymentTerms || undefined,
    conditions: conditions || undefined,
    validHours: validHours ? Number(validHours) : undefined,
    note: note || undefined,
    roundId: roundId || undefined,
  };
}
// Provider sends / revises a quote. requestId = one Idempotency-Key per send intent.
export async function apiQuoteTransport(requestId, body, idemKey) {
  return send(tpath(requestId, 'quote'), 'PATCH', quoteBody(body), idemKey);
}
// Requester counters the provider's quote.
export async function apiCounterTransportQuote(requestId, body, idemKey) {
  return send(tpath(requestId, 'counter'), 'PATCH', quoteBody(body), idemKey);
}
// Either party accepts the OTHER party's CURRENT round. roundId is required (stale => 409);
// acceptTerms must be true (the user ticked "I accept the price, payment terms and conditions").
export async function apiAcceptTransportQuote(requestId, roundId, acceptTerms = true) {
  return send(tpath(requestId, 'accept'), 'PATCH', { roundId, acceptTerms });
}
export async function apiRejectTransportQuote(requestId, reason) {
  return send(tpath(requestId, 'reject-quote'), 'PATCH', { reason });
}
export async function apiDeclineTransportRequest(requestId, reason) {
  return send(tpath(requestId, 'decline'), 'PATCH', { reason });
}
export async function apiCancelTransportRequest(requestId, reason) {
  return send(tpath(requestId, 'cancel'), 'PATCH', reason ? { reason } : {});
}
export async function apiAcknowledgeTransportDelivery(requestId, note) {
  return send(tpath(requestId, 'acknowledge'), 'POST', note ? { note } : {});
}
export async function apiGetTransportRequest(requestId) { return apiFetch(`/transport/requests/${requestId}`); }

// Disputes
export async function apiRaiseTransportDispute(requestId, { category, description, claimAmount }, idemKey) {
  return send(`/transport/disputes/request/${requestId}`, 'POST', { category, description, claimAmount: claimAmount ? Number(claimAmount) : undefined }, idemKey);
}
export async function apiRespondTransportDispute(id, response) { return send(`/transport/disputes/${id}/respond`, 'POST', { response }); }
export async function apiWithdrawTransportDispute(id) { return send(`/transport/disputes/${id}/withdraw`, 'POST', {}); }
export async function apiAdminGetTransportDisputes() { return apiFetch('/transport/admin/disputes'); }
export async function apiAdminResolveTransportDispute(id, { outcome, note }) {
  return send(`/transport/admin/disputes/${id}/resolve`, 'POST', { outcome, note });
}

// Transport invoices (provider -> requester)
export async function apiTransportInvoicesMine() { return apiFetch('/transport-invoices/my'); }
export async function apiTransportInvoicesIssued() { return apiFetch('/transport-invoices/issued'); }
export async function apiTransportInvoicesForRequest(requestId) { return apiFetch(`/transport-invoices/request/${requestId}`); }
export async function apiGetTransportInvoice(id) { return apiFetch(`/transport-invoices/${id}`); }
export async function apiIssueTransportInvoice(requestId) { return send(`/transport-invoices/request/${requestId}`, 'POST', {}); }
export async function apiSubmitTransportInvoicePayment(id, { reference, note }) {
  return send(`/transport-invoices/${id}/submit-payment`, 'POST', { reference, note });
}
export async function apiConfirmTransportInvoicePayment(id) { return send(`/transport-invoices/${id}/confirm-payment`, 'POST', {}); }
export async function apiRejectTransportInvoicePayment(id, reason) { return send(`/transport-invoices/${id}/reject-payment`, 'POST', { reason }); }
export async function apiVoidTransportInvoice(id, reason) { return send(`/transport-invoices/${id}/void`, 'POST', { reason }); }
export async function apiReplaceTransportInvoice(id, reason) { return send(`/transport-invoices/${id}/replace`, 'POST', { reason }); }

// Lab report file (permanent storage; a fresh signed link is minted per download)
export async function apiUploadTestingReportFile(requestId, file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE}/testing/requests/${requestId}/report-file`, {
    method: 'POST',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    credentials: 'include',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || (Array.isArray(data?.message) ? data.message[0] : data?.message) || `Upload failed (${res.status})`);
  return data;
}
// Every submitted version of a report, newest first. Versions are permanent; a correction adds one.
export const apiGetTestReports = (id) => apiFetch(`/testing/requests/${id}/reports`);
export const apiGetTestReportVersionFile = (id, version) => apiFetch(`/testing/requests/${id}/reports/${version}/file`);
export const apiCorrectTestReport = (id, data, file) => {
  const body = new FormData();
  body.append('data', JSON.stringify(data));
  if (file) body.append('file', file);
  return apiFetch(`/testing/lab/requests/${id}/report/corrections`, { method: 'POST', body });
};
// The latest report file (the only one a seller can open, once the buyer shares the results)
export async function apiGetTestingReportFile(requestId) {
  return apiFetch(`/testing/requests/${requestId}/report-file`);
}

// Insurance: server-priced quote
export async function apiGetInsuranceQuote(receiptId) {
  return apiFetch(`/warehouse/insurance/quote/${receiptId}`);
}

// Admin audit trail
export async function apiAdminGetAuditLog(params = {}) {
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v))).toString();
  return apiFetch(`/audit/admin${qs ? `?${qs}` : ''}`);
}

// ─── QUALITY CATALOGUE & LAB TEST SERVICES (Milestone 6A) ─────────────────────
const j = (method, body) => ({ method, body: JSON.stringify(body ?? {}) });
export const apiGetQualityCrops = () => apiFetch('/quality/crops');
export const apiGetCropMetrics = (slug) => apiFetch(`/quality/crops/${encodeURIComponent(slug)}/metrics`);
// laboratory (these carry indicative prices; only the owning lab can call them)
export const apiLabGetServices = () => apiFetch('/quality/lab/services');
export const apiLabGetCatalogue = (slug) => apiFetch(`/quality/lab/catalogue/${encodeURIComponent(slug)}`);
export const apiLabSaveService = (data) => apiFetch('/quality/lab/services', j('PUT', data));
export const apiLabUpdateService = (id, data) => apiFetch(`/quality/lab/services/${id}`, j('PATCH', data));
export const apiLabRemoveService = (id) => apiFetch(`/quality/lab/services/${id}`, { method: 'DELETE' });
export const apiLabGetMetrics = () => apiFetch('/quality/lab/metrics');
export const apiLabSubmitMetric = (data) => apiFetch('/quality/lab/metrics', j('POST', data));
export const apiLabAmendMetric = (id, data) => apiFetch(`/quality/lab/metrics/${id}`, j('PATCH', data));
// admin
export const apiAdminGetCrops = () => apiFetch('/quality/admin/crops');
export const apiAdminCreateCrop = (d) => apiFetch('/quality/admin/crops', j('POST', d));
export const apiAdminUpdateCrop = (id, d) => apiFetch(`/quality/admin/crops/${id}`, j('PATCH', d));
export const apiAdminCreateStage = (cropId, d) => apiFetch(`/quality/admin/crops/${cropId}/stages`, j('POST', d));
export const apiAdminUpdateStage = (id, d) => apiFetch(`/quality/admin/stages/${id}`, j('PATCH', d));
export const apiAdminSetCropMetrics = (cropId, metricIds) => apiFetch(`/quality/admin/crops/${cropId}/metrics`, j('PUT', { metricIds }));
export const apiAdminGetMetrics = (status) => apiFetch(`/quality/admin/metrics${status ? `?status=${status}` : ''}`);
export const apiAdminCreateMetric = (d) => apiFetch('/quality/admin/metrics', j('POST', d));
export const apiAdminUpdateMetric = (id, d) => apiFetch(`/quality/admin/metrics/${id}`, j('PATCH', d));
export const apiAdminMergeMetric = (id, targetMetricId, note) => apiFetch(`/quality/admin/metrics/${id}/merge`, j('POST', { targetMetricId, note: note || undefined }));
export const apiAdminReviewMetric = (id, action, d) => apiFetch(`/quality/admin/metrics/${id}/${action}`, j('POST', d));
export const apiAdminSeedQuality = () => apiFetch('/quality/admin/seed-defaults', j('POST', {}));

// ─── SELLER-CONFIRMED TEST REQUESTS (Milestone 3) ─────────────────────────────
export const apiGetTestOptions = (productId, cropId, stageId) => {
  const qs = new URLSearchParams(); if (cropId) qs.set('cropId', cropId); if (stageId) qs.set('stageId', stageId);
  const q = qs.toString();
  return apiFetch(`/testing/product-options/${productId}${q ? `?${q}` : ''}`);
};
export const apiRequestProductTest = (data, idemKey) => apiFetch('/testing/requests/for-product', {
  method: 'POST', body: JSON.stringify(data), headers: idemKey ? { 'Idempotency-Key': idemKey } : undefined,
});
export const apiCancelTestRequest = (id, comment) => apiFetch(`/testing/requests/${id}/cancel`, { method: 'POST', body: JSON.stringify({ comment }) });
export const apiGetTestHistory = (id) => apiFetch(`/testing/requests/${id}/history`);
export const apiSellerGetTestRequests = () => apiFetch('/testing/seller/requests');
export const apiSellerAcceptTest = (id, data) => apiFetch(`/testing/seller/requests/${id}/accept`, { method: 'POST', body: JSON.stringify(data) });
export const apiSellerRejectTest = (id, reason) => apiFetch(`/testing/seller/requests/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });

// ─── LAB QUOTATION + BUYER APPROVAL (Milestone 4A) ────────────────────────────
export const apiLabQuoteDraft = (id) => apiFetch(`/testing/lab/requests/${id}/quote-draft`);
export const apiLabSendQuote = (id, data) => apiFetch(`/testing/lab/requests/${id}/quote`, { method: 'POST', body: JSON.stringify(data) });
export const apiLabDeclineTest = (id, reason) => apiFetch(`/testing/lab/requests/${id}/decline`, { method: 'POST', body: JSON.stringify({ reason }) });
// quoteId = the version on screen; the server answers 409 when the laboratory has sent a newer one
export const apiApproveTestQuote = (id, quoteId, note) => apiFetch(`/testing/requests/${id}/quote/approve`, { method: 'POST', body: JSON.stringify({ quoteId, note }) });
export const apiRejectTestQuote = (id, quoteId, reason) => apiFetch(`/testing/requests/${id}/quote/reject`, { method: 'POST', body: JSON.stringify({ quoteId, reason }) });
export const apiGetTestQuotes = (id) => apiFetch(`/testing/requests/${id}/quotes`);

// ─── LAB RESULTS + SHARING (Milestone 4B) ─────────────────────────────────────
export const apiLabSaveResults = (id, results) => apiFetch(`/testing/lab/requests/${id}/results`, { method: 'POST', body: JSON.stringify({ results }) });
export const apiShareTestResults = (id, share) => apiFetch(`/testing/requests/${id}/share`, { method: 'POST', body: JSON.stringify({ share }) });

// ─── WEBSITE CONTENT / CMS (Milestone 7) ──────────────────────────────────────
// Public: published text only (drafts are never served here).
export const apiGetCmsBundle = (opts = {}) => apiFetch('/public/cms/bundle', opts);
// Admin only (the API refuses moderators and everyone else).
export const apiCmsListPages = () => apiFetch('/cms/admin/pages');
export const apiCmsGetPage = (key) => apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}`);
export const apiCmsPreview = (key) => apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/preview`);
export const apiCmsSaveDraft = (key, { content, baseVersion, note }) =>
  apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/draft`, { method: 'PUT', body: JSON.stringify({ content, baseVersion, note: note || undefined }) });
export const apiCmsRevisions = (key) => apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/revisions`);
export const apiCmsRevision = (key, id) => apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/revisions/${encodeURIComponent(id)}`);
export const apiCmsPublish = (key, revisionId) =>
  apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/publish`, { method: 'POST', body: JSON.stringify({ revisionId, confirm: true }) });
export const apiCmsRestore = (key, revisionId) =>
  apiFetch(`/cms/admin/pages/${encodeURIComponent(key)}/restore/${encodeURIComponent(revisionId)}`, { method: 'POST' });

// Laboratory: how it collects a sample it arranges (SELF | TRANSPORT)
export async function apiSetSampleMethod(requestId, method) { return send(`/testing/lab/requests/${requestId}/sample-method`, 'POST', { method }); }

// Laboratory invoices (laboratory -> requester)
export async function apiLabInvoicesForRequest(requestId) { return apiFetch(`/lab-invoices/request/${requestId}`); }
export async function apiGetLabInvoice(id) { return apiFetch(`/lab-invoices/${id}`); }
export async function apiIssueLabInvoice(requestId, { dueDate } = {}) { return send(`/lab-invoices/request/${requestId}`, 'POST', { dueDate: dueDate || undefined }); }
export async function apiSubmitLabInvoicePayment(id, { reference, note }) { return send(`/lab-invoices/${id}/submit-payment`, 'POST', { reference, note }); }
export async function apiConfirmLabInvoicePayment(id) { return send(`/lab-invoices/${id}/confirm-payment`, 'POST', {}); }
export async function apiRejectLabInvoicePayment(id, reason) { return send(`/lab-invoices/${id}/reject-payment`, 'POST', { reason }); }
export async function apiVoidLabInvoice(id, reason) { return send(`/lab-invoices/${id}/void`, 'POST', { reason }); }
export async function apiReplaceLabInvoice(id, reason) { return send(`/lab-invoices/${id}/replace`, 'POST', { reason }); }

// Warehouse invoices: the depositor reports a payment, the operator can send it back
export async function apiSubmitWarehousePayment(id, { reference, note }) { return send(`/warehouse/invoices/${id}/submit-payment`, 'POST', { reference, note }); }
export async function apiRejectWarehousePayment(id, reason) { return send(`/warehouse/invoices/${id}/reject-payment`, 'POST', { reason }); }

// Payment receipts; kind = transport | lab | warehouse (seller invoices use the evidence routes above)
export async function apiUploadPaymentProof(kind, invoiceId, files) {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  return apiFetch(`/payment-proofs/${kind}/${invoiceId}`, { method: 'POST', body: formData });
}
export async function apiGetPaymentProofs(kind, invoiceId) { return apiFetch(`/payment-proofs/${kind}/${invoiceId}`); }
export async function apiGetPaymentProofUrl(kind, invoiceId, proofId) { return apiFetch(`/payment-proofs/${kind}/${invoiceId}/${proofId}/url`); }
export async function apiRemovePaymentProof(kind, invoiceId, proofId) { return apiFetch(`/payment-proofs/${kind}/${invoiceId}/${proofId}`, { method: 'DELETE' }); }

// ─── eLOAN ────────────────────────────────────────────────────────────────────
// The bank lends and is repaid outside AgriConnect; these calls only record what happened.
function form(fields, file) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') fd.append(k, v); });
  if (file) fd.append('file', file);
  return fd;
}
// borrower
export async function apiGetLoanProducts() { return apiFetch('/loans/products'); }
export async function apiGetMyLoans() { return apiFetch('/loans/my'); }
export async function apiCheckLoanEligibility(productId, receiptId) { return send('/loans/eligibility', 'POST', { productId, receiptId }); }
export async function apiCreateLoanApplication(data, key) { return apiFetch('/loans/applications', { method: 'POST', headers: idem(key), body: JSON.stringify(data) }); }
export async function apiUpdateLoanApplication(id, data) { return send(`/loans/applications/${id}`, 'PUT', data); }
export async function apiGetLoanApplication(id) { return apiFetch(`/loans/applications/${id}`); }
export async function apiSubmitLoanApplication(id) { return send(`/loans/applications/${id}/submit`, 'POST', { declaration: true, kycConsent: true }); }
export async function apiWithdrawLoanApplication(id) { return send(`/loans/applications/${id}/withdraw`, 'POST', {}); }
export async function apiRespondLoanApplication(id, note) { return send(`/loans/applications/${id}/respond`, 'POST', { note }); }
export async function apiAcceptLoanAgreement(id, agreementDocumentId) { return send(`/loans/applications/${id}/accept`, 'POST', { agreementDocumentId, accept: true }); }
export async function apiAddLoanDocument(id, label, file) { return apiFetch(`/loans/applications/${id}/documents`, { method: 'POST', body: form({ label }, file) }); }
export async function apiRemoveLoanDocument(id, docId) { return apiFetch(`/loans/applications/${id}/documents/${docId}`, { method: 'DELETE' }); }
export async function apiGetLoanDocumentUrl(id, docId) { return apiFetch(`/loans/applications/${id}/documents/${docId}/url`); }
export async function apiGetLoan(id) { return apiFetch(`/loans/${id}`); }
export async function apiConfirmLoanReceived(id) { return send(`/loans/${id}/confirm-receipt`, 'POST', {}); }
export async function apiReportLoanPayment(id, data, file, key) { return apiFetch(`/loans/${id}/payments`, { method: 'POST', headers: idem(key), body: form(data, file) }); }
export async function apiRaiseLoanDispute(id, data) { return send(`/loans/${id}/disputes`, 'POST', data); }
export async function apiGetLoanStatementUrl(id) { return apiFetch(`/loans/${id}/statement`); }
// institution (bank profile, licence documents, staff)
export async function apiGetMyInstitution() { return apiFetch('/institutions/my'); }
export async function apiCreateInstitution(data) { return send('/institutions/my', 'POST', data); }
export async function apiUpdateInstitution(data) { return send('/institutions/my', 'PUT', data); }
export async function apiSubmitInstitution() { return send('/institutions/my/submit', 'POST', {}); }
export async function apiAddInstitutionDocument(data, file) { return apiFetch('/institutions/my/documents', { method: 'POST', body: form(data, file) }); }
export async function apiRemoveInstitutionDocument(id) { return apiFetch(`/institutions/my/documents/${id}`, { method: 'DELETE' }); }
export async function apiGetInstitutionDocumentUrl(id) { return apiFetch(`/institutions/documents/${id}/url`); }
export async function apiAddInstitutionMember(identifier, memberRole) { return send('/institutions/my/members', 'POST', { identifier, memberRole }); }
export async function apiUpdateInstitutionMember(id, data) { return send(`/institutions/my/members/${id}`, 'PATCH', data); }
// bank
export async function apiBankCommodities() { return apiFetch('/bank/commodities'); }
export async function apiBankProducts() { return apiFetch('/bank/products'); }
export async function apiBankSaveProduct(data, id) { return send(id ? `/bank/products/${id}` : '/bank/products', id ? 'PUT' : 'POST', data); }
export async function apiBankProductStatus(id, status) { return send(`/bank/products/${id}/status`, 'PATCH', { status }); }
export async function apiBankApplications() { return apiFetch('/bank/applications'); }
export async function apiBankApplication(id) { return apiFetch(`/bank/applications/${id}`); }
export async function apiBankApplicationKyc(id) { return apiFetch(`/bank/applications/${id}/kyc`); }
export async function apiBankKycDocumentUrl(id, docId) { return apiFetch(`/bank/applications/${id}/kyc/${docId}/url`); }
// action = review | request-info | approve | reject
export async function apiBankApplicationAction(id, action, data = {}) { return send(`/bank/applications/${id}/${action}`, 'POST', data); }
export async function apiBankAddDocument(id, data, file) { return apiFetch(`/bank/applications/${id}/documents`, { method: 'POST', body: form(data, file) }); }
export async function apiBankLoans() { return apiFetch('/bank/loans'); }
export async function apiBankLoan(id) { return apiFetch(`/bank/loans/${id}`); }
export async function apiBankDraftSchedule(id, date) { return apiFetch(`/bank/loans/${id}/draft-schedule?date=${encodeURIComponent(date)}`); }
// action = disbursement | disbursement/confirm | cancel | charges | waivers | default | default/clear | partial-release | settlement | settlement/confirm | disputes
export async function apiBankLoanAction(id, action, data = {}) { return send(`/bank/loans/${id}/${action}`, 'POST', data); }
export async function apiBankRecordPayment(id, data, file, key) { return apiFetch(`/bank/loans/${id}/payments`, { method: 'POST', headers: idem(key), body: form(data, file) }); }
export async function apiBankPaymentAction(id, paymentId, action, data = {}) { return send(`/bank/loans/${id}/payments/${paymentId}/${action}`, 'POST', data); }
// warehouse: goods pledged to a bank
export async function apiGetWarehousePledges() { return apiFetch('/warehouse-pledges'); }
export async function apiConfirmPledge(id) { return send(`/warehouse-pledges/${id}/acknowledge`, 'POST', {}); }
export async function apiConfirmPledgeRelease(id, releaseId) { return send(`/warehouse-pledges/${id}/releases/${releaseId}/acknowledge`, 'POST', {}); }
export async function apiReportPledgeProblem(id, data) { return send(`/warehouse-pledges/${id}/problem`, 'POST', data); }
export async function apiSetReceiptEwr(receiptId, externalEwrNumber) { return send(`/warehouse-pledges/receipts/${receiptId}/ewr`, 'PUT', { externalEwrNumber }); }
// admin
export async function apiAdminSetEloan(enabled) { return send('/settings/admin/eloan', 'PUT', { enabled }); }
export async function apiAdminInstitutions() { return apiFetch('/institutions/admin/list'); }
export async function apiAdminInstitution(id) { return apiFetch(`/institutions/admin/${id}`); }
export async function apiAdminDecideInstitution(id, action, note) { return send(`/institutions/admin/${id}/decision`, 'POST', { action, note: note || undefined }); }
export async function apiAdminRenewLicence(id, licenceExpiresAt) { return send(`/institutions/admin/${id}/licence`, 'PUT', { licenceExpiresAt }); }
export async function apiAdminReviewInstitutionDocument(docId, status, note) { return send(`/institutions/admin/documents/${docId}`, 'PATCH', { status, note: note || undefined }); }
export async function apiAdminLoanOverview() { return apiFetch('/loans-admin/overview'); }
export async function apiAdminLoanApplication(id) { return apiFetch(`/loans-admin/applications/${id}`); }
export async function apiAdminResolveLoanDispute(id, note) { return send(`/loans-admin/disputes/${id}/resolve`, 'POST', { note }); }
export async function apiAdminLoanWarehouses() { return apiFetch('/loans-admin/warehouses'); }
export async function apiAdminSetAccreditation(id, data) { return send(`/loans-admin/warehouses/${id}/accreditation`, 'PUT', data); }
export async function apiAdminStockProblems() { return apiFetch('/stock/admin/inconsistencies'); }
export async function apiGetReceiptStock(id) { return apiFetch(`/stock/receipts/${id}`); }

// ─── eAUCTION (M2) ──────────────────────────────────────────────────────────
const query = (q = {}) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString(); return s ? `?${s}` : ''; };
export async function apiGetAuctions(q) { return apiFetch(`/auctions${query(q)}`); }
export async function apiGetAuction(id) { return apiFetch(`/auctions/${id}`); }
export async function apiGetAuctionBids(id) { return apiFetch(`/auctions/${id}/bids`); }
export async function apiGetAuctionLive(id) { return apiFetch(`/auctions/${id}/live`); }
export const auctionStreamUrl = (id) => `${BASE}/auctions/${id}/stream`;
export async function apiAuctionDashboard() { return apiFetch('/auctions/dashboard'); }
export async function apiAuctionFormOptions() { return apiFetch('/auctions/form-options'); }
export async function apiCreateAuction(data, key) { return send('/auctions', 'POST', data, key); }
export async function apiUpdateAuction(id, data) { return send(`/auctions/${id}`, 'PUT', data); }
export async function apiSubmitAuction(id) { return send(`/auctions/${id}/submit`, 'POST', {}); }
export async function apiCancelAuction(id, reason) { return send(`/auctions/${id}/cancel`, 'POST', { reason }); }
export async function apiJoinAuction(id) { return send(`/auctions/${id}/join`, 'POST', { acceptRules: true }); }
export async function apiPlaceBid(id, data, key) { return send(`/auctions/${id}/bids`, 'POST', data, key); }
export async function apiGetAuctionOffers(id) { return apiFetch(`/auctions/${id}/offers`); }
export async function apiAwardAuction(id, awards, reason) { return send(`/auctions/${id}/award`, 'POST', { awards, reason }); }
export async function apiDeclineAuctionOffers(id, reason) { return send(`/auctions/${id}/decline-offers`, 'POST', { reason }); }
export async function apiGetAuctionDepositInfo(id) { return apiFetch(`/auctions/${id}/deposit`); }
export async function apiReportAuctionDeposit(id, data, file) { return apiFetch(`/auctions/${id}/deposit`, { method: 'POST', body: form(data, file) }); }
export async function apiGetDepositProof(id) { return apiFetch(`/auctions/deposits/${id}/proof`); }
// awards and quality cases
export async function apiGetAward(id) { return apiFetch(`/auctions/awards/${id}`); }
export async function apiGetAwardContract(id) { return apiFetch(`/auctions/awards/${id}/contract`); }
export async function apiReportAwardProblem(id, reason) { return send(`/auctions/awards/${id}/problem`, 'POST', { reason }); }
export async function apiGetInspectionLabs(awardId) { return apiFetch(`/auctions/awards/${awardId}/labs`); }
export async function apiOrderInspection(awardId, data) { return send(`/auctions/awards/${awardId}/inspection`, 'POST', data); }
export async function apiGetQualityCase(id) { return apiFetch(`/auctions/cases/${id}`); }
export async function apiChangeCaseLab(id, data) { return send(`/auctions/cases/${id}/lab`, 'POST', data); }
export async function apiWithdrawCase(id) { return send(`/auctions/cases/${id}/withdraw`, 'POST', {}); }
export async function apiRespondCase(id, note) { return send(`/auctions/cases/${id}/respond`, 'POST', { note }); }
export async function apiVerifyCase(id, data) { return send(`/auctions/cases/${id}/verification`, 'POST', data); }
export async function apiProposeReduction(id, amount) { return send(`/auctions/cases/${id}/adjustment`, 'POST', { amount }); }
export async function apiAddCaseEvidence(id, label, file) { return apiFetch(`/auctions/cases/${id}/evidence`, { method: 'POST', body: form({ label }, file) }); }
export async function apiGetCaseEvidence(id, evidenceId) { return apiFetch(`/auctions/cases/${id}/evidence/${evidenceId}/url`); }
// lot certificates
export async function apiMyCertificates() { return apiFetch('/lot-certificates/mine'); }
export async function apiGetCertificateLabs(cropId) { return apiFetch(`/lot-certificates/labs/${cropId}`); }
export async function apiRequestLotTest(data, key) { return send('/lot-certificates/tests', 'POST', data, key); }
export async function apiLabCertificates() { return apiFetch('/lot-certificates/lab'); }
export async function apiIssueCertificate(data) { return send('/lot-certificates', 'POST', data); }
export async function apiSetCertificateStatus(id, status, reason) { return send(`/lot-certificates/${id}/status`, 'PATCH', { status, reason }); }
export async function apiGetCertificateDocument(id) { return apiFetch(`/lot-certificates/${id}/document`); }
// bank and warehouse
export async function apiBankDeposits() { return apiFetch('/auctions/deposits/bank'); }
export async function apiVerifyDeposit(id, action, note) { return send(`/auctions/deposits/${id}/verify`, 'POST', { action, note: note || undefined }); }
export async function apiDepositOutcome(id, outcome, reference) { return send(`/auctions/deposits/${id}/outcome`, 'POST', { outcome, reference }); }
export async function apiWarehouseAuctionReleases() { return apiFetch('/warehouse/gate-out/auction-awards'); }
// administrators
export async function apiAdminServicesSummary() { return apiFetch('/admin/services/summary'); }
export async function apiAdminAuctions(status) { return apiFetch(`/auctions/admin${query({ status })}`); }
export async function apiAdminAuction(id) { return apiFetch(`/auctions/admin/${id}`); }
export async function apiAdminReviewAuction(id, action, note) { return send(`/auctions/admin/${id}/review`, 'POST', { action, note: note || undefined }); }
export async function apiAdminCancelAuction(id, reason) { return send(`/auctions/admin/${id}/cancel`, 'POST', { reason }); }
export async function apiAdminVoidBid(id, bidId, reason) { return send(`/auctions/admin/${id}/bids/${bidId}/void`, 'POST', { reason }); }
export async function apiAdminVoidAward(id, data) { return send(`/auctions/admin/awards/${id}/void`, 'POST', data); }
export async function apiAdminAuctionConfig() { return apiFetch('/auctions/admin/config'); }
export async function apiAdminSaveAuctionConfig(data) { return send('/auctions/admin/config', 'PUT', data); }
export async function apiAdminSetEauction(enabled) { return send('/auctions/admin/enabled', 'PUT', { enabled }); }
export async function apiAdminSetAuctionMetrics(cropId, metricIds) { return send(`/auctions/admin/crops/${cropId}/required-metrics`, 'PUT', { metricIds }); }
export async function apiAdminQualityCases() { return apiFetch('/auctions/admin/cases'); }
export async function apiAdminDecideCase(id, data) { return send(`/auctions/admin/cases/${id}/decide`, 'POST', data); }
export async function apiAdminAuctionSuspensions() { return apiFetch('/auctions/admin/suspensions'); }
export async function apiAdminSuspendBidder(userId, reason) { return send(`/auctions/admin/suspensions/${userId}`, 'PUT', { reason }); }
export async function apiAdminRestoreBidder(userId) { return send(`/auctions/admin/suspensions/${userId}`, 'DELETE'); }

// ─── eINSURANCE ───────────────────────────────────────────────────────────────
// Premiums and claims are paid directly between people and insurers; these calls only record what happened.
export async function apiGetInsuranceProducts() { return apiFetch('/insurance/products'); }
export async function apiGetMyInsurance() { return apiFetch('/insurance/my'); }
export async function apiInsuranceSubjects(category) { return apiFetch(`/insurance/subjects/${category}`); }
export async function apiGetPlots() { return apiFetch('/insurance/plots'); }
export async function apiSavePlot(data, id) { return send(id ? `/insurance/plots/${id}` : '/insurance/plots', id ? 'PUT' : 'POST', data); }
export async function apiRemovePlot(id) { return apiFetch(`/insurance/plots/${id}`, { method: 'DELETE' }); }
export async function apiRequestQuotes(data, key) { return send('/insurance/requests', 'POST', data, key); }
export async function apiGetInsuranceRequest(id) { return apiFetch(`/insurance/requests/${id}`); }
export async function apiAddInsuranceRequestDocument(id, label, file) { return apiFetch(`/insurance/requests/${id}/documents`, { method: 'POST', body: form({ label }, file) }); }
export async function apiWithdrawInsuranceRequest(id) { return send(`/insurance/requests/${id}/withdraw`, 'POST', {}); }
export async function apiRespondQuote(id, note) { return send(`/insurance/quotes/${id}/respond`, 'POST', { note }); }
export async function apiSelectQuote(id, data) { return send(`/insurance/quotes/${id}/select`, 'POST', { ...data, acceptTerms: true }); }
export async function apiGetPolicy(id) { return apiFetch(`/insurance/policies/${id}`); }
export async function apiReportPremium(id, data, file, key) { return apiFetch(`/insurance/policies/${id}/payments`, { method: 'POST', headers: idem(key), body: form(data, file) }); }
export async function apiAddPolicyDocument(id, label, file) { return apiFetch(`/insurance/policies/${id}/documents`, { method: 'POST', body: form({ label }, file) }); }
// action = respond | cancel | loan | fee | complaints
export async function apiPolicyAction(id, action, data) { return send(`/insurance/policies/${id}/${action}`, 'POST', data); }
export async function apiSubmitClaim(policyId, data, key) { return send(`/insurance/policies/${policyId}/claims`, 'POST', data, key); }
export async function apiGetClaim(id) { return apiFetch(`/insurance/claims/${id}`); }
export async function apiAddClaimDocument(id, kind, label, file) { return apiFetch(`/insurance/claims/${id}/documents`, { method: 'POST', body: form({ kind, label }, file) }); }
// action = respond | withdraw | received
export async function apiClaimAction(id, action, data = {}) { return send(`/insurance/claims/${id}/${action}`, 'POST', data); }
export async function apiGetInsuranceDocumentUrl(id) { return apiFetch(`/insurance/documents/${id}/url`); }
// insurer
export async function apiInsurerOverview() { return apiFetch('/insurer/overview'); }
export async function apiInsurerProducts() { return apiFetch('/insurer/products'); }
export async function apiInsurerSaveProduct(data, id) { return send(id ? `/insurer/products/${id}` : '/insurer/products', id ? 'PUT' : 'POST', data); }
export async function apiInsurerProductStatus(id, status) { return send(`/insurer/products/${id}/status`, 'POST', { status }); }
export async function apiInsurerQuotes() { return apiFetch('/insurer/quotes'); }
export async function apiInsurerQuote(id) { return apiFetch(`/insurer/quotes/${id}`); }
// action = request-info | quote | decline
export async function apiInsurerQuoteAction(id, action, data) { return send(`/insurer/quotes/${id}/${action}`, 'POST', data); }
export async function apiInsurerPolicies() { return apiFetch('/insurer/policies'); }
export async function apiInsurerPolicy(id) { return apiFetch(`/insurer/policies/${id}`); }
// action = request-info | accept | reject | payments/:id | cancel
export async function apiInsurerPolicyAction(id, action, data) { return send(`/insurer/policies/${id}/${action}`, 'POST', data); }
export async function apiInsurerIssuePolicy(id, data, file) { return apiFetch(`/insurer/policies/${id}/issue`, { method: 'POST', body: form(data, file) }); }
export async function apiInsurerAddDocument(id, label, file) { return apiFetch(`/insurer/policies/${id}/documents`, { method: 'POST', body: form({ label }, file) }); }
export async function apiInsurerClaims() { return apiFetch('/insurer/claims'); }
export async function apiInsurerClaim(id) { return apiFetch(`/insurer/claims/${id}`); }
// action = review | request-info | inspection | decision | reopen | settle
export async function apiInsurerClaimAction(id, action, data = {}) { return send(`/insurer/claims/${id}/${action}`, 'POST', data); }
export async function apiInsurerAssessClaim(id, data, file) { return apiFetch(`/insurer/claims/${id}/assessment`, { method: 'POST', body: form(data, file) }); }
export async function apiInsurerComplaints() { return apiFetch('/insurer/complaints'); }
export async function apiInsurerReplyComplaint(id, note) { return send(`/insurer/complaints/${id}/reply`, 'POST', { note }); }
// bank: replace the cover recorded on a running loan
export async function apiBankSetInsurance(id, data) { return send(`/bank/loans/${id}/insurance`, 'PUT', data); }
// admin
export async function apiAdminSetEinsurance(enabled) { return send('/settings/admin/einsurance', 'PUT', { enabled }); }
export async function apiAdminInsuranceOverview() { return apiFetch('/insurance/admin/overview'); }
export async function apiAdminInsuranceConfig() { return apiFetch('/insurance/admin/config'); }
export async function apiAdminSaveInsuranceConfig(data) { return send('/insurance/admin/config', 'PUT', data); }
export async function apiAdminPolicy(id) { return apiFetch(`/insurance/admin/policies/${id}`); }
export async function apiAdminDecideFee(id, outcome, note) { return send(`/insurance/admin/policies/${id}/fee`, 'POST', { outcome, note: note || undefined }); }
export async function apiAdminClaim(id) { return apiFetch(`/insurance/admin/claims/${id}`); }
export async function apiAdminCloseComplaint(id, note) { return send(`/insurance/admin/complaints/${id}/resolve`, 'POST', { note }); }

// ─── e-RICE ANALYZER ──────────────────────────────────────────────────────────
// Indicative photo assessments. The backend talks to Claude; no key is ever in this app.
export async function apiRiceInfo() { return apiFetch('/rice-scans/info'); }
export async function apiMyRiceScans(page = 1) { return apiFetch(`/rice-scans/my?page=${page}`); }
export async function apiCreateRiceScan(data, photo, key) { return apiFetch('/rice-scans', { method: 'POST', headers: idem(key), body: form(data, photo) }); }
export async function apiGetRiceScan(id) { return apiFetch(`/rice-scans/${id}`); }
export async function apiRiceScanImage(id) { return apiFetch(`/rice-scans/${id}/image`); }
export async function apiDeleteRiceScanImage(id) { return apiFetch(`/rice-scans/${id}/image`, { method: 'DELETE' }); }
export async function apiRiceScanReport(id, format = 'pdf') { return apiFetch(`/rice-scans/${id}/report?format=${format}`); }
export async function apiCompareRiceScans(ids, format) { return apiFetch(`/rice-scans/compare?ids=${ids.join(',')}${format ? `&format=${format}` : ''}`); }
export async function apiRiceLinkOptions() { return apiFetch('/rice-scans/link-options'); }
export async function apiLinkRiceScan(id, target) { return send(`/rice-scans/${id}/links`, 'POST', target); }
export async function apiUnlinkRiceScan(linkId) { return apiFetch(`/rice-scans/links/${linkId}`, { method: 'DELETE' }); }
// kind = listing | auction
export async function apiRiceScansFor(kind, id) { return apiFetch(`/rice-scans/for/${kind}/${id}`); }
export async function apiAdminRiceOverview() { return apiFetch('/rice-scans/admin/overview'); }
export async function apiAdminRiceConfig() { return apiFetch('/rice-scans/admin/config'); }
export async function apiAdminSaveRiceConfig(data) { return send('/rice-scans/admin/config', 'PUT', data); }
