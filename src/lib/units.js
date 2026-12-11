// src/lib/units.js
//
// One place that decides how a unit is SHOWN. The stored value stays exactly
// what the Unit table / Product.unit holds (e.g. "kg", "Tons", "40kg bags");
// this only tidies the display so every portal prints it the same way.
// Milestone 2 will extend this with configurable conversion; do not hardcode
// conversions here.

/** "kg" / "KG" -> "Kg"; any other unit is shown as stored (already admin-defined). */
export function formatUnit(unit) {
  const u = String(unit ?? '').trim();
  if (!u) return '';
  return /^kgs?$/i.test(u) ? 'Kg' : u;
}

/** " / Kg" suffix for a rate, or '' when no unit is chosen yet. */
export function perUnit(unit) {
  const u = formatUnit(unit);
  return u ? ` / ${u}` : '';
}

/** "500 Kg" (quantity + unit), thousands-separated. */
export function qtyWithUnit(qty, unit) {
  if (qty === '' || qty === null || qty === undefined || Number.isNaN(Number(qty))) return '';
  return `${Number(qty).toLocaleString()}${unit ? ' ' + formatUnit(unit) : ''}`;
}

// ── Conversion display helpers (Milestone 2A) ───────────────────────────────
// These only DESCRIBE conversions using the factors the administrator stored
// (unit.factorToBase = base units in ONE of this unit). There are no built-in
// factors here; the server (/units/convert) remains the source of truth.

/** Rounded, trimmed number: 0.025 -> "0.025", 40 -> "40", 37.324200 -> "37.3242". */
export function fmtFactor(n, dp = 6) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
  return String(Number(Number(n).toFixed(dp)));
}

export function isConvertibleUnit(u) {
  return !!u && !!u.dimension && Number(u.factorToBase) > 0;
}

/** "1 Maunds = 40 Kg" (against the dimension's base unit), or '' when not convertible. */
export function describeConversion(unit, base) {
  if (!isConvertibleUnit(unit)) return '';
  if (unit.isBase) return `Base unit of ${unit.dimension}`;
  if (!base) return '';
  return `1 ${formatUnit(unit.name)} = ${fmtFactor(unit.factorToBase)} ${formatUnit(base.name)}`;
}

/** Quantity in `to` for a quantity in `from`; null when the pair cannot be converted. */
export function convertBetween(qty, from, to) {
  if (!isConvertibleUnit(from) || !isConvertibleUnit(to) || from.dimension !== to.dimension) return null;
  const n = Number(qty);
  if (!Number.isFinite(n)) return null;
  return n * Number(from.factorToBase) / Number(to.factorToBase);
}

// ── Buyer display helpers (Milestone 2B) ────────────────────────────────────
/** Number for display: up to 2 decimals, thousands separators. */
export function fmtNum(n, dp = 2) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  return v.toLocaleString(undefined, { maximumFractionDigits: dp });
}

/**
 * What a buyer sees for a listing. `p.converted` (from the server) wins when it
 * is a real conversion; otherwise the seller's own unit/price/quantity are used.
 * `original` is set only when a conversion happened, so callers can show the
 * seller's figures as secondary text.
 */
export function listingDisplay(p) {
  const c = p?.converted;
  if (c && !c.sameUnit) {
    return {
      unit: c.unit, price: c.price, qty: c.quantity, minOrder: c.minOrder, converted: true,
      original: { unit: p.unit, price: p.price, qty: p.qty, minOrder: p.minOrder },
    };
  }
  return { unit: p?.unit, price: p?.price, qty: p?.qty, minOrder: p?.minOrder, converted: false, original: null };
}
