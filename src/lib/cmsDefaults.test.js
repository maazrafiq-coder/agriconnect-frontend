import { describe, it, expect } from 'vitest';
import { CMS_DEFAULTS } from './cmsDefaults';
import fixture from './cmsRegistryDefaults.fixture.json';
import { cmsDefault, cmsValue } from './cms.jsx';

describe('built-in website text', () => {
  it('equals the backend CMS registry defaults (fixture generated from cms-registry.ts)', () => {
    expect(CMS_DEFAULTS).toEqual(fixture);
  });
  it('covers 100 keys across the 7 editable pages', () => {
    expect(Object.keys(CMS_DEFAULTS)).toEqual(['home', 'nav', 'footer', 'help', 'disputes', 'contact', 'terms']);
    expect(Object.values(CMS_DEFAULTS).reduce((n, p) => n + Object.keys(p).length, 0)).toBe(100);
  });
  it('falls back key by key: published text wins, blank/missing/wrong types do not', () => {
    const o = { home: { 'hero.title': 'Custom', 'hero.subtitle': '   ', 'hero.eyebrow': 5 } };
    expect(cmsValue(o, 'home', 'hero.title')).toBe('Custom');
    expect(cmsValue(o, 'home', 'hero.subtitle')).toBe(cmsDefault('home', 'hero.subtitle'));
    expect(cmsValue(o, 'home', 'hero.eyebrow')).toBe(cmsDefault('home', 'hero.eyebrow'));
    expect(cmsValue(undefined, 'home', 'hero.title')).toBe(cmsDefault('home', 'hero.title'));
    expect(cmsValue(o, 'nope', 'x')).toBe('');
  });
});
