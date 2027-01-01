// Drawn scenes with known sizes: what the engine measures must match what was drawn.
import { describe, expect, it } from 'vitest';
import { measureGrains, scaleFromPoints } from './riceEngine';

function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/** Oval grains of a known length and width, laid at random angles. `touch` puts a second grain against that share of them. */
function scene({ ppm = 12, W = 1300, H = 1000, bg = 25, fg = 215, L = 7.2, w = 1.8, n = 60, broken = 0, frac = 0.4, touch = 0, bend = 0, joined = 0, seed = 7 }) {
  const R = rng(seed), g = new Float32Array(W * H).fill(bg), P = [], D = ppm * (L * (joined ? 2.1 : 1) + 0.6), e = ppm * 5;
  for (let t = 0; t < 40000 && P.length < n; t++) { const x = e + R() * (W - 2 * e), y = e + R() * (H - 2 * e); if (P.every((p) => Math.hypot(p.x - x, p.y - y) > D)) P.push({ x, y }); }
  P.forEach((p, i) => {
    const l = L * (i < P.length * broken ? frac : 1) * ppm / 2, h = w * ppm / 2, a = R() * Math.PI, cos = Math.cos(a), sin = Math.sin(a), r = Math.ceil(l + h);
    const draw = (ox, oy) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const u = x * cos + y * sin, v = -x * sin + y * cos - bend * h * ((u / l) ** 2); if ((u / l) ** 2 + (v / h) ** 2 <= 1) { const X = Math.round(p.x + x + ox), Y = Math.round(p.y + y + oy); if (X >= 0 && Y >= 0 && X < W && Y < H) g[Y * W + X] = fg; } } };
    draw(0, 0); if (i < P.length * touch) draw(-sin * h * 1.8, cos * h * 1.8); if (i >= P.length * (1 - joined)) draw(cos * l * 1.96, sin * l * 1.96);
  });
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = g[i] + (R() - 0.5) * 8; px[i * 4 + 3] = 255; }
  return { px, W, H, pxPerMm: ppm, drawn: P.length };
}
const avg = (r, k) => r.grains.reduce((s, g) => s + g[k], 0) / r.grains.length;

describe('rice measuring engine', () => {
  it.each([['basmati', {}], ['short grain', { L: 5, w: 2.4 }], ['600 dpi scan', { ppm: 23.6, W: 2000, H: 1700, n: 40 }], ['light background', { bg: 245, fg: 165 }], ['curved grains', { bend: 0.6 }]])('measures %s to within 4%%', (_, o) => {
    const s = scene(o), r = measureGrains(s);
    expect(r).toMatchObject({ ok: true, touching: 0 });
    expect(r.grains).toHaveLength(s.drawn);
    expect(Math.abs(avg(r, 0) / (o.L || 7.2) - 1)).toBeLessThan(o.bend ? 0.08 : 0.04);
    if (!o.bend) expect(Math.abs(avg(r, 1) / (o.w || 1.8) - 1)).toBeLessThan(0.05);
  });

  it.each([[0.25, 0.4], [0.6, 0.4], [0.3, 0.22]])('finds a broken share of %s, including pieces %s of full length', (broken, frac) => {
    const s = scene({ broken, frac }), r = measureGrains(s);
    const short = r.grains.filter((g) => g[0] < r.typicalLengthMm * 0.65).length;
    expect(r.ok).toBe(true);
    expect(r.typicalLengthMm).toBeCloseTo(7.2, 0);
    expect(short / r.grains.length).toBeCloseTo(broken, 1);
  });

  it('leaves touching grains out and says how many', () => {
    const s = scene({ touch: 0.2 }), r = measureGrains(s);
    expect(r.ok).toBe(true);
    expect(r.touching).toBe(Math.ceil(s.drawn * 0.2));
    expect(avg(r, 0)).toBeCloseTo(7.2, 0);
  });

  it('does not take grains joined end to end for one long grain', () => {
    const r = measureGrains(scene({ L: 5, w: 2.4, W: 2000, H: 1600, n: 60, broken: 0.3, joined: 0.05 }));
    expect(r).toMatchObject({ ok: true, touching: 3 });
    expect(r.typicalLengthMm).toBeCloseTo(5, 0);
    expect(r.grains[0][0]).toBeLessThan(5.6);
  });

  it.each([['touching', { touch: 0.6 }], ['few', { n: 8 }], ['contrast', { fg: 32 }], ['resolution', { ppm: 4 }]])('gives no sizes when the photo fails: %s', (code, o) => {
    const r = measureGrains(scene(o));
    expect(r).toMatchObject({ ok: false, code, grains: [] });
    expect(r.reason).toBeTruthy();
    expect(r).not.toHaveProperty('typicalLengthMm');
  });

  it('refuses a scale that makes the grains an impossible size', () => {
    expect(measureGrains({ ...scene({ ppm: 24, W: 2000, H: 1700, n: 40 }), pxPerMm: 12 * 1 })).toMatchObject({ ok: false, code: 'size' });
    expect(scaleFromPoints({ x: 0, y: 0 }, { x: 300, y: 400 }, 50)).toBe(10);
    expect(scaleFromPoints({ x: 0, y: 0 }, { x: 0, y: 0 }, 50)).toBeNull();
  });
});

it('gives no sizes when the marked area cuts through many of the grains', () => {
  // 8 rows of 8 grains, each 72 x 18 px at 10 px per mm; the narrow area cuts the first and last of every row
  const W = 640, H = 400, px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = Math.round(x / 90) * 90, cy = Math.round((y - 25) / 50) * 50 + 25, v = ((x - cx) / 36) ** 2 + ((y - cy) / 9) ** 2 <= 1 ? 235 : 30, i = (y * W + x) * 4;
    px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
  }
  const crop = (x0, w) => { const out = new Uint8ClampedArray(w * H * 4); for (let y = 0; y < H; y++) out.set(px.subarray((y * W + x0) * 4, (y * W + x0 + w) * 4), y * w * 4); return measureGrains({ px: out, W: w, H, pxPerMm: 10 }); };
  expect(crop(90, 360)).toMatchObject({ ok: false, code: 'cut', grains: [] });
  expect(crop(45, 540)).toMatchObject({ ok: true, cut: 0 });
});
