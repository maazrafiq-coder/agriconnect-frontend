import { describe, it, expect } from 'vitest';
import { formatUnit, perUnit, qtyWithUnit } from './units';

describe('unit display helpers', () => {
  it('normalises kg and leaves other units as stored', () => {
    expect(formatUnit('kg')).toBe('Kg');
    expect(formatUnit(' KG ')).toBe('Kg');
    expect(formatUnit('Maunds')).toBe('Maunds');
    expect(formatUnit('40kg bags')).toBe('40kg bags');
    expect(formatUnit(null)).toBe('');
  });
  it('builds the rate suffix for any unit, empty when none chosen', () => {
    expect(perUnit('kg')).toBe(' / Kg');
    expect(perUnit('Maunds')).toBe(' / Maunds');
    expect(perUnit('')).toBe('');
  });
  it('formats quantity + unit', () => {
    expect(qtyWithUnit(500, 'kg')).toBe('500 Kg');
    expect(qtyWithUnit('10000', 'Tons')).toBe('10,000 Tons');
    expect(qtyWithUnit('', 'kg')).toBe('');
  });
});

import { describeConversion, convertBetween, fmtFactor, isConvertibleUnit } from './units';

describe('conversion display helpers (M2A)', () => {
  const kg = { name: 'kg', dimension: 'WEIGHT', isBase: true, factorToBase: 1 };
  const maund = { name: 'Maunds', dimension: 'WEIGHT', factorToBase: 40 };
  const bale = { name: 'Bales' };
  it('describes a unit against the base using the stored factor', () => {
    expect(describeConversion(maund, kg)).toBe('1 Maunds = 40 Kg');
    expect(describeConversion({ ...maund, factorToBase: 37.3242 }, kg)).toBe('1 Maunds = 37.3242 Kg');
    expect(describeConversion(kg, kg)).toBe('Base unit of WEIGHT');
    expect(describeConversion(bale, kg)).toBe('');
  });
  it('converts only within a dimension, from stored factors', () => {
    expect(convertBetween(10000, kg, maund)).toBe(250);
    expect(convertBetween(1, kg, bale)).toBeNull();
    expect(convertBetween(1, kg, { name: 'L', dimension: 'VOLUME', factorToBase: 1 })).toBeNull();
    expect(isConvertibleUnit(bale)).toBe(false);
    expect(fmtFactor(0.0250000000)).toBe('0.025');
  });
});

import { listingDisplay, fmtNum } from './units';
describe('listingDisplay (Milestone 2B)', () => {
  const base = { unit: 'Kg', price: 400, qty: 10000, minOrder: 500 };
  it('uses the converted values and keeps the seller figures as original', () => {
    const d = listingDisplay({ ...base, converted: { unit: 'Maunds', sameUnit: false, price: 16000, quantity: 250, minOrder: 12.5 } });
    expect(d).toMatchObject({ converted: true, unit: 'Maunds', price: 16000, qty: 250, minOrder: 12.5, original: { unit: 'Kg', price: 400, qty: 10000 } });
  });
  it('falls back to the seller values when null or the same unit', () => {
    expect(listingDisplay({ ...base, converted: null })).toMatchObject({ converted: false, unit: 'Kg', price: 400, original: null });
    expect(listingDisplay({ ...base, converted: { sameUnit: true, unit: 'Kg' } }).converted).toBe(false);
  });
  it('fmtNum trims decimals', () => { expect(fmtNum(12.5)).toBe('12.5'); expect(fmtNum(16000)).toBe('16,000'); expect(fmtNum('x')).toBe(''); });
});
