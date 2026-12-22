import { describe, it, expect } from 'vitest';
import { contentFromValues, effectiveText, isDirty, changedFields, groupFields, fieldProblem } from './cmsEditor';

const fields = [
  { key: 'a', label: 'A', group: 'G1', default: 'Alpha', max: 10 },
  { key: 'b', label: 'B', group: 'G1', default: 'Beta', max: 10 },
  { key: 'c', label: 'C', group: 'G2', default: 'Gamma', max: 10 },
];

describe('cmsEditor helpers', () => {
  it('saves only non-blank, trimmed values', () => {
    expect(contentFromValues({ a: '  Hi ', b: '   ', c: '' })).toEqual({ a: 'Hi' });
  });
  it('shows built-in text for blank fields', () => {
    expect(effectiveText(fields, { a: 'X', b: ' ' })).toEqual({ a: 'X', b: 'Beta', c: 'Gamma' });
  });
  it('treats blank and missing as the same when checking for changes', () => {
    expect(isDirty({ a: '' }, {})).toBe(false);
    expect(isDirty({ a: 'x ' }, { a: 'x' })).toBe(false);
    expect(isDirty({ a: 'x' }, { a: 'y' })).toBe(true);
    expect(isDirty({ a: 'x' }, {})).toBe(true);
  });
  it('lists only fields whose visible text changes', () => {
    const r = changedFields(fields, { a: 'X' }, { a: 'X', b: 'New' });
    expect(r.map(x => x.key)).toEqual(['b']);
    expect(r[0]).toMatchObject({ before: 'Beta', after: 'New' });
    // Overriding with the built-in text itself is not a change
    expect(changedFields(fields, {}, { a: 'Alpha' })).toEqual([]);
  });
  it('groups in registry order', () => {
    expect(groupFields(fields).map(g => [g.name, g.fields.length])).toEqual([['G1', 2], ['G2', 1]]);
  });
  it('flags length and markup problems', () => {
    expect(fieldProblem(fields[0], 'x'.repeat(13))).toMatch(/3 characters over/);
    expect(fieldProblem(fields[0], '<b>')).toMatch(/Plain text/);
    expect(fieldProblem(fields[0], 'ok')).toBeNull();
  });
});
