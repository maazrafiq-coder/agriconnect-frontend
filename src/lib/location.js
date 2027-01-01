// A map location is stored as "lat,lng" (decimal degrees). No Google key is needed for links and previews.
const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
// Most precise first: the place pin (!3d..!4d..), then a query, then the centre of the map (@..).
const PATTERNS = [`!3d${NUM}!4d${NUM}`, `[?&](?:q|query|ll|destination|center)=(?:loc:)?${NUM},\\s*${NUM}`, `@${NUM},${NUM}`, `^\\(?${NUM}\\s*[,\\s]\\s*${NUM}\\)?$`].map(p => new RegExp(p));

// Reads coordinates or a full Google Maps link; null when there is no usable location in it.
export function parseLocation(text) {
  let t = String(text || '').trim();
  try { t = decodeURIComponent(t); } catch { /* keep as typed */ }
  for (const p of PATTERNS) {
    const m = p.exec(t);
    if (m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180) return `${+(+m[1]).toFixed(6)},${+(+m[2]).toFixed(6)}`;
  }
  return null;
}
export const mapUrl = (gps) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gps)}`;
export const mapEmbedUrl = (gps) => `https://maps.google.com/maps?q=${encodeURIComponent(gps)}&z=15&output=embed`;
