// Photo handling and words for the e-Rice Analyzer. Everything here runs in the browser.
import { scaleFromPoints } from './riceEngine';

export const SAMPLES = { MILLED_RICE: 'White rice', BROWN_RICE: 'Brown rice', PADDY: 'Paddy' };
export const SCAN_STATUS = { PROCESSING: ['Being analysed', 'gold'], COMPLETED: ['Completed', 'green'], FAILED: ['Failed', 'red'] };
export const INDICATIVE = 'Digital image assessment. Indicative only. Not a laboratory certificate.';
export const NO_RULER = 'There was no ruler in the photo.';
export const MAX_FILE_MB = 20;

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const fit = (w, h, max) => Math.min(1, max / Math.max(w, h));

/** Opens the chosen file as a picture, turned the right way up. */
export async function loadPhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.');
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`The photo is larger than ${MAX_FILE_MB} MB.`);
  let source;
  try { source = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This photo could not be opened. Try another one.'); }
  const k = fit(source.width, source.height, 4000), canvas = canvasOf(Math.round(source.width * k), Math.round(source.height * k)), ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); // see-through PNG areas
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height); source.close?.();
  const small = shrink(canvas, 1600);
  return { canvas, width: canvas.width, height: canvas.height, url: small.toDataURL('image/jpeg', 0.9) };
}
function shrink(canvas, max) { const k = fit(canvas.width, canvas.height, max), c = canvasOf(Math.round(canvas.width * k), Math.round(canvas.height * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, c.width, c.height); return c; }

/** The copy sent for analysis: small, and without hidden details such as location, because it is drawn afresh. */
export async function photoToSend(photo) {
  const c = shrink(photo.canvas, 1568);
  for (const q of [0.92, 0.8, 0.65]) { const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 3.4 * 1024 * 1024) return new File([blob], 'rice.jpg', { type: 'image/jpeg' }); }
  throw new Error('The photo could not be prepared. Try another one.');
}

/** marks: points a and b on the ruler and the grain area, all as shares (0 to 1) of the photo. */
export const pixelsPerMm = (photo, m) => scaleFromPoints({ x: m.a.x * photo.width, y: m.a.y * photo.height }, { x: m.b.x * photo.width, y: m.b.y * photo.height }, Number(m.mm));
export const inside = (p, r) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
export function markProblem(photo, m) {
  if (!(Number(m.mm) >= 10)) return 'Enter the distance between the two points, at least 10 mm.';
  if (inside(m.a, m.area) || inside(m.b, m.area)) return 'The ruler must be outside the grain area.';
  if (m.area.w * photo.width < 100 || m.area.h * photo.height < 100) return 'Make the grain area larger.';
  if (Math.hypot((m.a.x - m.b.x) * photo.width, (m.a.y - m.b.y) * photo.height) < 60) return 'Move the two ruler points further apart.';
  if (!m.confirmed) return 'Check that the lines sit on the centimetre marks, then tick the box.';
  return null;
}

/** Measures the marked area in the background. */
export function measurePhoto(photo, m) {
  const x = Math.round(m.area.x * photo.width), y = Math.round(m.area.y * photo.height), w = Math.min(photo.width - x, Math.round(m.area.w * photo.width)), h = Math.min(photo.height - y, Math.round(m.area.h * photo.height));
  const data = photo.canvas.getContext('2d').getImageData(x, y, w, h);
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./riceWorker.js', import.meta.url), { type: 'module' });
    const stop = setTimeout(() => { worker.terminate(); reject(new Error('Measuring took too long. Mark a smaller area.')); }, 60000);
    const end = (fn) => (e) => { clearTimeout(stop); worker.terminate(); fn(e); };
    worker.onmessage = end((e) => resolve(e.data)); worker.onerror = end(() => reject(new Error('The photo could not be measured. Try another photo.')));
    worker.postMessage({ px: data.data, W: w, H: h, pxPerMm: pixelsPerMm(photo, m) }, [data.data.buffer]);
  });
}

export const pct = (v) => (v === null || v === undefined ? null : `${v}%`);
export const mm = (v) => (v === null || v === undefined ? null : `${v} mm`);

/** Groups by share of a whole grain's length. The limits are the ones the backend measures with. */
export const GROUPS = [
  { key: 'whole', name: 'Whole', share: '85% or more', colour: '#2E7D5B' }, { key: 'headBroken', name: 'Head broken', share: '65 to 84%', colour: '#8FBF9F' }, { key: 'b1', name: 'B1', share: '50 to 64%', colour: '#D9A441' }, { key: 'b2', name: 'B2', share: '25 to 49%', colour: '#CC7A3B' }, { key: 'b3', name: 'B3', share: 'under 25%', colour: '#B3372E' },
];
export const lengthName = (r) => (r.avgLengthMm > 7 ? 'Extra long' : r.avgLengthMm >= 6 ? 'Long' : r.avgLengthMm > 5 ? 'Medium' : 'Short');
export const shapeName = (r) => (r.lwRatio > 3 ? 'Slender' : r.lwRatio > 2 ? 'Medium' : r.lwRatio > 1 ? 'Bold' : 'Round');
export const MAX_COMPARE = 5;
