// Runs the grain measuring away from the page so the screen stays responsive.
import { measureGrains } from './riceEngine';

self.onmessage = (e) => {
  try { self.postMessage(measureGrains(e.data)); } catch { self.postMessage({ ok: false, code: 'error', reason: 'The photo could not be measured. Try another photo.', grains: [], touching: 0, cut: 0 }); }
};
