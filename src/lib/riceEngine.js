// Measures rice grains in a photo. Ported from the owner's RiceAnalyzer v21 and corrected:
//   * the person sets the scale on the ruler and marks the grain area, so nothing is guessed from ruler marks;
//   * grains may be lighter or darker than the background;
//   * length follows the middle line of the grain, width is its thickest part;
//   * grains that touch, or are cut by the edge, are left out and reported, never measured as one grain;
//   * a failed measurement says why and returns no sizes.
// Percentages and grades are worked out by the backend from the grain list, not here.

export const ENGINE_VERSION = 'agriconnect-1 (RiceAnalyzer v21)';
export const LIMITS = { minGrains: 20, minPxPerMm: 5, minContrast: 25, maxTouchingShare: 0.3, maxCutShare: 0.3, minLengthMm: 3, maxLengthMm: 14 };

const PROBLEMS = {
  resolution: 'The photo is not detailed enough to measure grains. Move closer, or scan at 300 dpi or more.',
  contrast: 'The grains do not stand out from the background. Use a plain, dark background without shadows.',
  few: `Fewer than ${LIMITS.minGrains} separate grains were found. Spread more grains inside the marked area.`,
  cut: 'Too many grains are cut by the edge of the area, so the result would leave them out. Mark a larger area around all the grains.',
  touching: 'Too many grains touch each other. Spread them out so that each grain lies alone.',
  size: 'The grain size is not realistic, so the scale is probably wrong. Set the two ruler points again.',
};
const fail = (code, extra = {}) => ({ ok: false, code, reason: PROBLEMS[code], grains: [], touching: 0, cut: 0, ...extra });
const lowerQuarter = (list) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 4)];

/** Pixels per millimetre from two points placed on the ruler. */
export function scaleFromPoints(a, b, mm) {
  const px = Math.hypot(a.x - b.x, a.y - b.y);
  return mm > 0 && px > 0 ? px / mm : null;
}

/** Splits grey levels into two groups (Otsu) and returns the threshold and how far apart the groups are. */
function otsu(gray) {
  const h = new Float64Array(256); let sum = 0;
  for (let i = 0; i < gray.length; i++) { h[gray[i]]++; sum += gray[i]; }
  let sB = 0, wB = 0, best = -1, thr = 127, gap = 0;
  for (let t = 0; t < 255; t++) {
    wB += h[t]; sB += t * h[t];
    const wF = gray.length - wB;
    if (!wB || !wF) continue;
    const d = (sum - sB) / wF - sB / wB, v = wB * wF * d * d;
    if (v > best) { best = v; thr = t; gap = d; }
  }
  return { thr, gap };
}

/** Area of the convex outline around a grain: touching grains leave gaps inside it. */
function hullArea(pts) {
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const s = []; for (const p of list) { while (s.length > 1 && cross(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); } s.pop(); return s; };
  const hull = [...half(pts), ...half([...pts].reverse())];
  return Math.abs(hull.reduce((sum, p, i) => { const q = hull[(i + 1) % hull.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
}

/** Length along the grain's middle line and width at its thickest part, in pixels. */
function shape(list, W) {
  const n = list.length; let mx = 0, my = 0;
  for (const i of list) { mx += i % W; my += (i / W) | 0; }
  mx /= n; my /= n;
  let xx = 0, yy = 0, xy = 0;
  for (const i of list) { const x = i % W - mx, y = ((i / W) | 0) - my; xx += x * x; yy += y * y; xy += x * y; }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy), cos = Math.cos(angle), sin = Math.sin(angle);
  let lo = Infinity, hi = -Infinity;
  const along = new Float64Array(n), across = new Float64Array(n);
  list.forEach((i, k) => { const x = i % W - mx, y = ((i / W) | 0) - my; along[k] = x * cos + y * sin; across[k] = -x * sin + y * cos; if (along[k] < lo) lo = along[k]; if (along[k] > hi) hi = along[k]; });
  const straight = hi - lo + 1, bins = Math.max(3, Math.min(9, Math.round(straight / 6)));
  const sum = new Float64Array(bins), cnt = new Float64Array(bins);
  const slices = Math.max(1, Math.round(straight / 2)), min = new Float64Array(slices).fill(Infinity), max = new Float64Array(slices).fill(-Infinity);
  for (let k = 0; k < n; k++) {
    const t = (along[k] - lo) / straight, b = Math.min(bins - 1, (t * bins) | 0), s = Math.min(slices - 1, (t * slices) | 0);
    sum[b] += across[k]; cnt[b]++; if (across[k] < min[s]) min[s] = across[k]; if (across[k] > max[s]) max[s] = across[k];
  }
  // The middle line: equal steps along the grain, so a straight grain gives exactly its own length.
  const step = straight / bins; let length = 0, prev = null;
  for (let b = 0; b < bins; b++) { const mid = cnt[b] ? sum[b] / cnt[b] : prev; if (prev !== null) length += Math.hypot(step, mid - prev); prev = mid; }
  length += step;
  const thick = Array.from(max, (v, s) => v - min[s] + 1).filter(Number.isFinite).sort((a, b) => a - b);
  return { length, width: thick[Math.floor((thick.length - 1) * 0.9)] };
}

/** The usual whole-grain length: the tallest group in the upper part of the range (v21's method, ignoring the few longest so that joined grains do not set it). */
export function wholeLength(lengths) {
  const s = [...lengths].sort((a, b) => a - b), lo = s[0], hi = s[Math.floor((s.length - 1) * 0.95)];
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  if (hi - lo < 0.5) return avg(s);
  const bin = 0.25, count = Math.ceil((hi - lo) / bin) + 1, hist = new Array(count).fill(0);
  s.forEach((l) => { const b = Math.floor((l - lo) / bin); if (b < count) hist[b]++; });
  let peak = Math.floor(count * 0.4);
  for (let b = peak + 1; b < count; b++) if (hist[b] > hist[peak]) peak = b;
  const group = s.filter((l) => l >= lo + (peak - 1) * bin && l <= lo + (peak + 2) * bin);
  return group.length > 1 ? avg(group) : hi;
}

/**
 * @param px RGBA pixels of the marked grain area only (the ruler must be outside it)
 * @returns {ok, grains: [[lengthMm, widthMm], ...], touching, cut, pxPerMm} or {ok: false, code, reason}
 */
export function measureGrains({ px, W, H, pxPerMm }) {
  const base = { pxPerMm: pxPerMm ? Math.round(pxPerMm * 10) / 10 : null };
  if (!(pxPerMm >= LIMITS.minPxPerMm)) return fail('resolution', base);
  const N = W * H, gray = new Uint8Array(N);
  for (let i = 0; i < N; i++) gray[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;
  const { thr, gap } = otsu(gray);
  if (gap < LIMITS.minContrast) return fail('contrast', base);
  // The background is whatever fills most of the edge of the marked area.
  let light = 0, edge = 0;
  const look = (i) => { edge++; if (gray[i] > thr) light++; };
  for (let x = 0; x < W; x++) { look(x); look((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { look(y * W); look(y * W + W - 1); }
  const grainIsLight = light < edge / 2;

  const seen = new Uint8Array(N), stack = new Int32Array(N), minArea = 0.6 * pxPerMm * pxPerMm;
  const blobs = []; let cut = 0;
  for (let start = 0; start < N; start++) {
    if (seen[start] || (gray[start] > thr) !== grainIsLight) continue;
    let top = 0, atEdge = false; const list = [];
    stack[top++] = start; seen[start] = 1;
    while (top) {
      const i = stack[--top], x = i % W, y = (i / W) | 0; list.push(i);
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) atEdge = true;
      const next = (j) => { if (!seen[j] && (gray[j] > thr) === grainIsLight) { seen[j] = 1; stack[top++] = j; } };
      if (x > 0) next(i - 1); if (x < W - 1) next(i + 1); if (y > 0) next(i - W); if (y < H - 1) next(i + W);
    }
    if (list.length < minArea) continue; // dust
    if (atEdge) { cut++; continue; }
    const rows = new Map();
    for (const i of list) { const y = (i / W) | 0, x = i % W, r = rows.get(y); if (!r) rows.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; } }
    const outline = [...rows].sort((a, b) => a[0] - b[0]).flatMap(([y, [a, b]]) => [[a, y], [a, y + 1], [b + 1, y], [b + 1, y + 1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const s = shape(list, W);
    blobs.push({ l: s.length / pxPerMm, w: s.width / pxPerMm, area: list.length, solid: list.length / hullArea(outline) });
  }
  let single = blobs.filter((b) => b.solid >= 0.88);
  if (single.length) {
    // Grains lying exactly side by side or end to end have a smooth outline, but are too wide or too long to be one grain.
    // The lower quarter is used as the guide, so the check still works when many grains touch.
    const wide = lowerQuarter(single.map((b) => b.w));
    single = single.filter((b) => b.w <= wide * 1.6);
    const ref = wholeLength(single.map((b) => b.l));
    single = single.filter((b) => b.l <= ref * 1.35);
  }
  const touching = blobs.length - single.length;
  const grains = single.map((b) => [Math.round(b.l * 100) / 100, Math.round(b.w * 100) / 100]).sort((a, b) => b[0] - a[0]);
  const found = { ...base, touching, cut };
  if (cut / Math.max(blobs.length + cut, 1) > LIMITS.maxCutShare) return fail('cut', found);
  if (touching / Math.max(blobs.length, 1) > LIMITS.maxTouchingShare) return fail('touching', found);
  if (grains.length < LIMITS.minGrains) return fail('few', found);
  const ref = wholeLength(grains.map((g) => g[0]));
  if (ref < LIMITS.minLengthMm || ref > LIMITS.maxLengthMm) return fail('size', found);
  return { ok: true, grains, typicalLengthMm: Math.round(ref * 10) / 10, ...found };
}
