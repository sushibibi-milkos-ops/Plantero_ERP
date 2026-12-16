import { describe, it, expect } from 'vitest';
import { parseTrNumber, foldKey } from './uretim-bom.js';

describe('parseTrNumber / foldKey', () => {
  it('TR para metinlerini sayıya çevirir', () => {
    expect(parseTrNumber('110,00 ₺')).toBe(110);
    expect(parseTrNumber('2.000,00 ₺')).toBe(2000);
    expect(parseTrNumber('0,5')).toBe(0.5);
    expect(parseTrNumber(12.5)).toBe(12.5);
    expect(parseTrNumber(null)).toBeNull();
    expect(parseTrNumber('abc')).toBeNull();
  });
  it('foldKey yalnızca karşılaştırma anahtarıdır (Türkçe harfler sadeleşir)', () => {
    expect(foldKey('Ayçiçek Yağı')).toBe('aycicek yagi');
    expect(foldKey('ÇİLEK Aroma')).toBe('cilek aroma');
  });
});
