// Milestone 7 — pure helpers for the admin "Website content" editor (kept free of React so they can be tested).
// A blank field means "use the built-in text"; only non-blank values are ever saved.

// Non-blank values only, trimmed — exactly what is sent to the API.
export function contentFromValues(values) {
  const out = {};
  for (const [k, v] of Object.entries(values || {})) {
    if (typeof v === 'string' && v.trim() !== '') out[k] = v.trim();
  }
  return out;
}

// What visitors would see: the value if set, otherwise the built-in text.
export function effectiveText(fields, content) {
  const out = {};
  for (const f of fields || []) {
    const v = content?.[f.key];
    out[f.key] = typeof v === 'string' && v.trim() !== '' ? v.trim() : f.default;
  }
  return out;
}

// True when the two value maps would save different content.
export function isDirty(a, b) {
  const x = contentFromValues(a); const y = contentFromValues(b);
  const kx = Object.keys(x); const ky = Object.keys(y);
  return kx.length !== ky.length || kx.some(k => x[k] !== y[k]);
}

// Fields whose visible text differs between two contents (e.g. live vs the draft about to be published).
export function changedFields(fields, before, after) {
  const b = effectiveText(fields, before); const a = effectiveText(fields, after);
  return (fields || []).filter(f => b[f.key] !== a[f.key]).map(f => ({ key: f.key, label: f.label, group: f.group, before: b[f.key], after: a[f.key] }));
}

// Group fields in the order the registry lists them.
export function groupFields(fields) {
  const groups = [];
  for (const f of fields || []) {
    let g = groups.find(x => x.name === f.group);
    if (!g) { g = { name: f.group, fields: [] }; groups.push(g); }
    g.fields.push(f);
  }
  return groups;
}

// Client-side mirror of the server's plain-text rule, so the editor can warn before saving. The server decides.
export function fieldProblem(field, value) {
  const v = typeof value === 'string' ? value : '';
  if (v.length > field.max) return `${v.length - field.max} characters over the ${field.max} limit`;
  if (/[<>]/.test(v)) return 'Plain text only — "<" and ">" are not allowed';
  return null;
}
