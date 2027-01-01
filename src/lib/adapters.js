/**
 * src/lib/adapters.js
 *
 * Converts raw API responses (API v3 field names) into the shape
 * that every frontend component already expects.
 *
 * Rule: components never import from the API directly —
 * they always receive data through these adapters.
 */

import { resolveMediaUrl } from './api';
import { formatUnit } from './units';

// ─── BADGE LOGIC ──────────────────────────────────────────────────────────────
function deriveBadge(product) {
  const v = product.riceDetails?.variety || '';
  if (v.includes('1121') || v.includes('Super Basmati')) return 'Premium';
  if (product.seller?.kycStatus === 'APPROVED' && product.category === 'RICE') return 'Export Grade';
  if (product.seller?.kycStatus === 'APPROVED') return 'Verified';
  if (product.quantity > 1000) return 'Bulk';
  const created = new Date(product.createdAt);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  if (created > weekAgo) return 'New';
  return 'Verified';
}

// ─── PRODUCT ADAPTER ──────────────────────────────────────────────────────────
export function adaptProduct(p) {
  if (!p) return null;

  const ratings = p.seller?.ratingsReceived || [];
  const avgRating =
    ratings.length > 0
      ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length) * 10) / 10
      : p.seller?.avgRating || 4.0;

  const certs = (p.certDocuments || []).map((d) => d.title || d.docType);

  return {
    // Identity
    id:             p.id,
    // Basic listing fields — frontend names
    name:           p.name,
    cat:            p.category,
    stage:          titleCase(p.riceDetails?.stage) || p.stageName || titleCase(p.category),
    variety:        p.riceDetails?.variety || '',
    desc:           p.description || '',
    qty:            p.quantity,
    unit:           formatUnit(p.unit),
    price:          Number(p.askingPrice),
    minOrder:       p.minOrderQty,
    // Milestone 2B: server-converted values in the buyer's display unit (null when none/unconvertible)
    converted:      p.converted ? { ...p.converted, unit: formatUnit(p.converted.unit) } : null,
    harvest:        p.harvestDate
                      ? new Date(p.harvestDate).toLocaleDateString('en-PK', { month: 'short', year: 'numeric' })
                      : '—',
    location:       [p.locationCity, p.locationProvince].filter(Boolean).join(', '),
    locationCity:   p.locationCity,
    locationProvince: p.locationProvince,
    packagingType:  p.packagingType || '',
    deliveryTerms:  p.deliveryTerms || '',
    status:         p.status,
    rejectionNote:  p.rejectionNote || null,
    viewCount:      p.viewCount || 0,
    badge:          deriveBadge(p),
    certs,
    // Seller fields
    seller:         p.seller?.profile?.fullName || p.seller?.profile?.businessName || 'Unknown',
    sellerId:       p.sellerId || p.seller?.id,
    sellerVerified: p.seller?.kycStatus === 'APPROVED',
    sellerRating:   avgRating,
    sellerReviews:  p.seller?.totalReviews || ratings.length || 0,
    sellerCity:     p.seller?.profile?.city || p.locationCity,
    // Quality metrics — flat structure components expect
    metrics: {
      moisture:  p.riceDetails?.moisturePct   ?? null,
      length:    p.riceDetails?.grainLengthMm ?? null,
      width:     p.riceDetails?.grainWidthMm  ?? null,
      broken:    p.riceDetails?.brokenPct     ?? null,
      purity:    p.riceDetails?.purityPct     ?? null,
      whiteness: p.riceDetails?.whitenessIndex ?? null,
      chalk:     p.riceDetails?.chalkinessPct ?? null,
      milling:   p.riceDetails?.millingYieldPct ?? null,
    },
    // Media — primary/display picture always first, regardless of what
    // order the backend returned records in.
    images:         (p.media || [])
                      .filter((m) => m.type === 'image')
                      .sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                      .map((m) => resolveMediaUrl(m.url)),
    // Raw detail for product detail page
    _raw: p,
  };
}

export function adaptProducts(list = []) {
  return list.map(adaptProduct);
}

// ─── WAREHOUSE ADAPTER ────────────────────────────────────────────────────────
export function adaptWarehouse(w) {
  if (!w) return null;
  return {
    id:               w.id,
    name:             w.name,
    type:             titleCase(w.type),
    city:             w.city,
    province:         w.province,
    address:          w.address,
    // Capacity — frontend expects these field names
    capacity:         w.totalCapacityTons,
    available:        w.availableCapacityTons ?? w.totalCapacityTons,
    unit:             'tons',
    // Pricing
    pricePerTon:      Number(w.pricePerTonMonth),
    // Per-commodity overrides ({ commodity: rate }) — see schema comment on
    // WarehouseProfile.ratesByCommodity. Falls back to pricePerTon above
    // for any commodity with no override.
    ratesByCommodity: w.ratesByCommodity || {},
    insurancePricePerTonMonth: w.insurancePricePerTonMonth != null ? Number(w.insurancePricePerTonMonth) : null,
    minDuration:      w.minDurationDays,
    // Commodity & features
    commodities:      w.commoditiesAccepted || [],
    certifications:   w.certifications || [],
    features:         w.features || [],
    bankPartners:     w.bankPartners || [],
    insuranceAvailable: w.insuranceAvailable,
    // Info
    manager:          w.managerName || '',
    phone:            w.managerPhone || '',
    established:      w.establishedYear,
    gps:              w.gpsCoordinates || '',
    desc:             w.description || '',
    // Rating
    rating:           w.rating || 0,
    reviews:          w.reviewCount || 0,
    isVerified:       w.isVerified,
    _raw: w,
  };
}

export function adaptWarehouses(list = []) {
  return list.map(adaptWarehouse);
}

// ─── WAREHOUSE RECEIPT ADAPTER ────────────────────────────────────────────────
export function adaptReceipt(r) {
  if (!r) return null;
  return {
    id:            r.id,
    number:        r.receiptNumber || '',
    warehouseName: r.warehouse?.name || '',
    warehouseCity: r.warehouse?.city || '',
    commodity:     r.commodity,
    variety:       r.variety || '',
    qty:           r.quantityTons,
    unit:          'tons',
    entryDate:     r.entryDate?.slice(0, 10),
    expiryDate:    r.expiryDate?.slice(0, 10),
    status:        r.status === 'UNDER_LIEN' ? 'lien' : r.status?.toLowerCase(),
    owner:         r.owner?.profile?.fullName || '',
    currentValue:  Number(r.marketValue),
    quality:       r.qualityMetrics || {},
    lien:          r.lien
      ? {
          id:          r.lien.id,
          bank:        r.lien.bankName,
          loanRefNo:   r.lien.loanRefNo || '',
          decisionNote: r.lien.decisionNote || '',
          interestRate: r.lien.interestRate != null ? Number(r.lien.interestRate) : null,
          amount:      Number(r.lien.loanAmount),
          placed:      r.lien.placedAt?.slice(0, 10),
          officer:     r.lien.loanOfficer || '',
          contact:     '',
          status:      r.lien.status?.toLowerCase(),
          releaseDate: r.lien.releasedAt?.slice(0, 10) || null,
        }
      : null,
    insurance:     r.insurance
      ? {
          provider:  r.insurance.provider,
          coverage:  Number(r.insurance.coverageAmount),
          expiry:    r.insurance.endDate?.slice(0, 10),
          policy:    r.insurance.policyNumber,
        }
      : null,
    _raw: r,
  };
}

export function adaptReceipts(list = []) {
  return list.map(adaptReceipt);
}

// ─── WAREHOUSE BOOKING ADAPTER ─────────────────────────────────────────────
export function adaptBooking(b) {
  if (!b) return null;
  return {
    id:              b.id,
    reference:       b.bookingReference || '',
    warehouseId:     b.warehouseId,
    warehouseName:   b.warehouse?.name || '',
    warehouseCity:   b.warehouse?.city || '',
    warehousePhone:  b.warehouse?.managerPhone || '',
    depositorName:   b.depositor?.profile?.fullName || '',
    depositorCity:   b.depositor?.profile?.city || '',
    commodity:       b.commodity,
    variety:         b.variety || '',
    qty:             b.quantityTons,
    entryDate:       b.entryDate?.slice(0, 10),
    exitDate:        b.exitDate?.slice(0, 10),
    durationDays:    b.durationDays,
    totalCost:       Number(b.totalCost),
    insuranceCost:   b.insuranceCost != null ? Number(b.insuranceCost) : null,
    includeInsurance: !!b.includeInsurance,
    packagingType:   b.packagingType || '',
    notes:           b.notes || '',
    messageCount:    b._count?.messages ?? 0,
    // Bank lien (or pending loan application) on the stored goods. While set,
    // the warehouse cannot release the goods (gate-out is blocked).
    lien:            b.receipt?.lien && ['ACTIVE', 'PENDING'].includes(b.receipt.lien.status)
      ? { id: b.receipt.lien.id, status: b.receipt.lien.status.toLowerCase(), bank: b.receipt.lien.bankName, amount: Number(b.receipt.lien.loanAmount), placed: b.receipt.lien.placedAt?.slice(0, 10) }
      : null,
    status:          b.status?.toLowerCase(),
    rejectionReason: b.rejectionReason || '',
    cancelReason:    b.cancelReason || '',
    receiptId:       b.receipt?.id || null,
    receiptNumber:   b.receipt?.receiptNumber || null,
    // Paperwork (NEW_Changes item 10)
    invoice:         b.invoice || null,
    grn:             b.goodsReceiptNote || null,
    gatePass:        b.gateOutPasses?.[0] || null,
    createdAt:       b.createdAt,
    _raw: b,
  };
}

export function adaptBookings(list = []) {
  return list.map(adaptBooking);
}

// ─── OFFER ADAPTER ────────────────────────────────────────────────────────────
export function adaptOffer(o) {
  if (!o) return null;
  return {
    id:           o.id,
    productId:    o.productId,
    product:      o.product?.name || '',
    productUnit:  formatUnit(o.product?.unit) || '',
    asking:       Number(o.product?.askingPrice || 0),
    buyer:        o.buyer?.profile?.fullName || '',
    buyerId:      o.buyerId,
    qty:          o.quantity,
    offered:      Number(o.offeredPrice),
    rounds:       o.rounds || [],
    platformFeePct: o.platformFeePct,
    counter:      o.counterPrice ? Number(o.counterPrice) : null,
    message:      o.message || '',
    counterMsg:   o.counterMessage || '',
    status:       o.status?.toLowerCase(),
    expiresAt:    o.expiresAt,
    time:         timeAgo(o.createdAt),
    _raw: o,
  };
}

export function adaptOffers(list = []) {
  return list.map(adaptOffer);
}

// ─── ORDER ADAPTER ────────────────────────────────────────────────────────────
const orderDateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const orderDay = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

// Compact, human-friendly order reference. Uses the order's own number when the API provides
// one (planned ORD-YYYY-nnnnnn), otherwise the first 8 characters of its id, which is the same
// short form already printed on invoices and transport documents.
export function orderReference(o) {
  if (!o) return '';
  if (o.orderNumber) return String(o.orderNumber);
  return o.id ? `#${String(o.id).slice(0, 8).toUpperCase()}` : '';
}

// Delivery information comes only from real shipment data on the order (never invented).
function orderDelivery(o) {
  const t = o.transportRequest;
  if (!t) return { label: 'Not scheduled', kind: 'none', date: null };
  if (t.deliveredAt) return { label: `Delivered ${orderDay(t.deliveredAt)}`, kind: 'delivered', date: t.deliveredAt };
  const when = t.estimatedArrival || t.deliveryDeadline || t.requiredDate;
  if (when) return { label: `${t.estimatedArrival ? 'ETA' : 'By'} ${orderDay(when)}`, kind: 'expected', date: when };
  return { label: 'Not scheduled', kind: 'none', date: null };
}

export function adaptOrder(o) {
  if (!o) return null;
  const qtyNum = o.quantity ?? o.offer?.quantity;
  const unit = formatUnit(o.offer?.product?.unit) || '';
  const totalNum = Number(o.totalAmount);
  const unitPrice = o.unitPrice != null ? Number(o.unitPrice) : (qtyNum ? totalNum / Number(qtyNum) : null);
  return {
    id:          o.id,
    ref:         orderReference(o),
    product:     o.offer?.product?.name || '',
    productUnit: unit,
    qty:         `${qtyNum} ${unit}`.trim(),
    qtyNum,
    unit,
    unitPrice,
    unitPriceLabel: unitPrice != null ? `₨${Number(unitPrice).toLocaleString()}${unit ? ` / ${unit}` : ''}` : '',
    terms:       o.paymentTermsSnapshot || null,
    seller:      o.seller?.profile?.fullName || '',
    buyer:       o.buyer?.profile?.fullName || '',
    sellerCity:  o.seller?.profile?.city || '',
    buyerCity:   o.buyer?.profile?.city || '',
    value:       `₨${Number(o.totalAmount).toLocaleString()}`,
    totalNum,
    // Orders from an auction are binding, and an inspection may have led to an agreed price reduction.
    award:       o.auctionAward ? { id: o.auctionAward.id, number: o.auctionAward.awardNumber, reduction: Number(o.auctionAward.cases?.[0]?.adjustmentAmount || 0) } : null,
    status:      o.status?.toLowerCase(),
    payStatus:   o.paymentStatus?.toLowerCase(),
    date:        o.createdAt?.slice(0, 10),
    createdAtLabel: orderDateTime(o.createdAt),
    delivery:    orderDelivery(o),
    timeline:    (o.statusHistory || []).map((h) => ({
      status: h.status?.toLowerCase(),
      note:   h.note || '',
      date:   h.createdAt?.slice(0, 10),
      at:     h.createdAt,
      dateTime: orderDateTime(h.createdAt),
    })),
    _raw: o,
  };
}

export function adaptOrders(list = []) {
  return list.map(adaptOrder);
}

// ─── TESTING AGENCY ADAPTER ───────────────────────────────────────────────────
export function adaptAgency(a) {
  if (!a) return null;
  return {
    id:          a.id,
    userId:      a.userId,
    name:        a.name,
    city:        a.city,
    province:    a.province,
    rating:      a.rating || 0,
    reviews:     a.reviewCount || 0,
    turnaround:  `${a.turnaroundHours} hr`,
    price:       Number(a.basePrice),
    accred:      a.accreditations || [],
    services:    a.services || [],
    isVerified:  a.isVerified,
    sampleAddress: a.sampleAddress || '',
    gps:         a.gpsCoordinates || '',
    _raw: a,
  };
}

export function adaptAgencies(list = []) {
  return list.map(adaptAgency);
}

// ─── TRANSPORTER ADAPTER ─────────────────────────────────────────────────────
export function adaptTransporter(t) {
  if (!t) return null;
  return {
    id:        t.id,
    userId:    t.userId,
    name:      t.companyName,
    rating:    t.rating || 0,
    reviews:   t.reviewCount || 0,
    vehicles:  (t.vehicleTypes || []).map(titleCase),
    provinces: t.coverageProvinces || [],
    price:     `₨${Number(t.pricePerKm).toFixed(0)}/km`,
    capacity:  `Up to ${t.maxCapacityTons} tons`,
    gps:       t.hasGps,
    insurance: t.hasInsurance,
    isVerified: t.isVerified,
    _raw: t,
  };
}

export function adaptTransporters(list = []) {
  return list.map(adaptTransporter);
}

// ─── BOOKING REQUEST ADAPTER ──────────────────────────────────────────────────
// Converts frontend form values → API request body
export function toBookingRequest(form) {
  return {
    warehouseId:      form.warehouseId,
    commodity:        form.commodity,
    variety:          form.variety || undefined,
    quantityTons:     Number(form.qty),
    packagingType:    form.packagingType || undefined,
    entryDate:        form.entryDate,
    durationDays:     Number(form.duration),
    includeInsurance: form.insurance || false,
    notes:            form.notes || undefined,
    orderId:          form.orderId || undefined,
  };
}

// ─── OFFER REQUEST ADAPTER ────────────────────────────────────────────────────
export function toOfferRequest(form) {
  return {
    productId:    form.productId,
    offeredPrice: Number(form.offeredPrice),
    quantity:     Number(form.quantity),
    message:      form.message || undefined,
    ...(form.paymentTerms ? { paymentTerms: form.paymentTerms } : {}),
    ...(form.acceptTerms !== undefined ? { acceptTerms: form.acceptTerms } : {}),
  };
}

// ─── AUTH ADAPTER ─────────────────────────────────────────────────────────────
// Converts frontend login form → API request body
export function toLoginRequest(form) {
  return {
    // Frontend form may use 'email' or 'phone' — normalise to phoneNumber
    phoneNumber: form.phoneNumber || form.phone || form.email,
    password:    form.password,
  };
}

export function toRegisterRequest(form) {
  return {
    phoneNumber: form.phoneNumber || form.phone,
    email:       form.email || undefined,
    password:    form.password,
    role:        form.role?.toUpperCase(),
    fullName:    form.fullName || form.name,
  };
}

// Converts API user → frontend user shape
export function adaptUser(u) {
  if (!u) return null;
  return {
    id:       u.id,
    agriConnectId: u.agriConnectId || null,
    name:     u.profile?.fullName || u.profile?.businessName || 'User',
    role:     u.role?.toLowerCase(),
    email:    u.email || '',
    phone:    u.phoneNumber,
    verified: u.kycStatus === 'APPROVED',
    kycStatus: u.kycStatus,
  };
}

// ─── UTILITY ──────────────────────────────────────────────────────────────────
// Converts a backend enum like "COLD_STORAGE" -> "Cold Storage"
function titleCase(str) {
  if (!str) return '';
  return str
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

// ─── TESTING REQUEST ADAPTER ─────────────────────────────────────────────────
// This was missing — real API testing requests were rendered directly
// without adaptation, so `t.agency` (a nested object: {name, city, user})
// got passed straight into JSX as a child, which React cannot render and
// throws immediately.
export function adaptTestingRequest(t) {
  if (!t) return null;
  return {
    id:         t.id,
    requestNumber: t.requestNumber || '',
    reportVersion: t.status === 'COMPLETED' ? t.reports?.[0]?.version || 1 : 0, // 0 = nothing submitted yet
    agency:     t.agency?.name || t.agency?.user?.profile?.fullName || 'Testing Agency',
    agencyCity: t.agency?.city || '',
    product:    t._product?.name || t.productSnapshot?.name || 'No listing linked',
    productInfo: [t.productSnapshot?.variety, t.productSnapshot?.category, t.productSnapshot?.listedQuantity ? `${Number(t.productSnapshot.listedQuantity).toLocaleString()} ${t.productSnapshot.unit || ''}`.trim() : ''].filter(Boolean).join(' · '),
    // an older backend sends no `parties`: names still show, without links
    parties:    t.parties || { seller: t.sellerId ? { name: 'Seller', profileId: null } : null, laboratory: { name: t.agency?.name || 'Testing Agency', profileId: null }, transporter: null },
    requestedAt: t.createdAt || null,
    services:   t.servicesRequested || [],
    status:     t.status?.toLowerCase(),
    report:     !!t.reportUrl,
    reportUrl:  t.reportUrl || null,
    hasReportFile: !!t.reportFileKey,
    reportFileName: t.reportFileName || '',
    requester:  t.requester?.profile?.fullName || '',
    fee:        Number(t.fee || 0),
    // Milestone 3
    metrics:        (t.requestedMetrics || []).map(m => m.name),
    productName:    t.productSnapshot?.name || null,
    awaitingSeller: t.status === 'AWAITING_SELLER',
    sellerRejectReason: t.sellerRejectReason || null,
    sellerNote:     t.sellerNote || null,
    // Milestone 4A
    quotes:         (t.quotes || []).map(q => ({ ...q, total: Number(q.total), subtotal: Number(q.subtotal), otherCharges: Number(q.otherCharges || 0) })),
    labRejectReason: t.labRejectReason || null,
    // Milestone 4B
    results:        Array.isArray(t.results) ? t.results : [],
    shareResultsWithSeller: !!t.shareResultsWithSeller,
    hasSeller:      !!t.sellerId,
    location:       t.sampleLocation || '',
    sample:         { by: t.sampleArrangedBy || null, method: t.sampleMethod || null, transporter: t.sampleTransporter?.companyName || '', transport: t.sampleTransport || null },
    preferredTransporterId: t.sampleTransporter?.userId || null,
    labAddress:     t.agency?.sampleAddress || '',
    labGps:         t.agency?.gpsCoordinates || '',
    invoices:       t.invoices || [],
    scheduledAt:    t.scheduledDate || null,
    date:       t.scheduledDate?.slice(0, 10) || t.createdAt?.slice(0, 10) || '',
    _raw: t,
  };
}

export function adaptTestingRequests(list = []) {
  return list.map(adaptTestingRequest);
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── TRANSPORT REQUEST ADAPTER (R3·M5) ───────────────────────────────────────
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export function adaptTransportRequest(r) {
  if (!r) return null;
  return {
    id:           r.id,
    status:       r.status,
    from:         r.pickupCity || r.pickupLocation || '',
    to:           r.deliveryCity || r.deliveryLocation || '',
    pickupLocation: r.pickupLocation, deliveryLocation: r.deliveryLocation,
    cargo:        r.cargoDescription || '',
    weight:       r.cargoWeightTons != null ? Number(r.cargoWeightTons) : null,
    vehicleType:  r.vehicleType || '',
    requiredDate: fmtDate(r.requiredDate),
    provider:     r.provider?.companyName || r.provider?.user?.profile?.fullName || '',
    requester:    r.requesterName || r.requester?.profile?.fullName || '',
    // Phase 3
    requestRef:   r.requestRef || r.requestNumber || '',
    orderRef:     r.orderRef || r.order?.ref || '',
    sampleTest:   r.sampleTest || null, // the lab test whose sample this shipment carries
    // Phase 4: the transport order number (TRO-) is distinct from the request ref (TRQ-) and the marketplace orderRef
    transportOrderRef: r.transportOrderRef || r.orderNumber || '',
    paymentTermsSnapshot: r.paymentTermsSnapshot || null,
    agreedCharges: Array.isArray(r.agreedCharges) ? r.agreedCharges : [],
    agreedConditions: r.agreedConditions || '',
    deliveryReceiverName: r.deliveryReceiverName || '',
    deliveryNote: r.deliveryNote || '',
    deliveredQuantityTons: r.deliveredQuantityTons != null ? Number(r.deliveredQuantityTons) : null,
    orderProduct: r.order?.productName || '',
    rounds:       Array.isArray(r.rounds) ? r.rounds : [],
    currentRound: r.currentRound || null,
    turn:         r.turn || null,
    vehicleRegNo: r.vehicleRegNo || '',
    invoice:      r.invoice || null,
    dispute:      r.dispute || null,
    disputes:     Array.isArray(r.disputes) ? r.disputes : [],
    canAcknowledge: !!r.canAcknowledge,
    acknowledgedAt: fmtDateTime(r.acknowledgedAt),
    quotedPrice:  r.quotedPrice != null ? Number(r.quotedPrice) : null,
    agreedPrice:  r.agreedPrice != null ? Number(r.agreedPrice) : null,
    quoteNote:    r.quoteNote || '',
    // "ETA: undefined" fix — only ever render a real date, otherwise empty
    eta:          fmtDateTime(r.estimatedArrival),
    currentLocation: r.currentLocation || '',
    driverName:   r.driverName || '', driverPhone: r.driverPhone || '',
    pickedUpAt:   fmtDateTime(r.pickedUpAt), deliveredAt: fmtDateTime(r.deliveredAt),
    created:      fmtDate(r.createdAt),
    _raw: r,
  };
}
export function adaptTransportRequests(list = []) {
  return list.map(adaptTransportRequest);
}
