import { describe, expect, it } from 'vitest';
import { formatInputNumber } from '../format';

describe('formatInputNumber', () => {
  it('anlamsız sıfırları atar, ondalığı virgülle yazar', () => {
    expect(formatInputNumber('12000.0000')).toBe('12000');
    expect(formatInputNumber('2.5000')).toBe('2,5');
    expect(formatInputNumber('0.0000')).toBe('0');
    expect(formatInputNumber('-5.2500')).toBe('-5,25');
  });

  it('uzun değeri yuvarlamadan korur', () => {
    expect(formatInputNumber('12345678901234.5678')).toBe('12345678901234,5678');
  });

  it('gösterilen metin varsayım alanının ayrıştırmasıyla aynı sayıya döner', () => {
    for (const stored of ['12000.0000', '2.5000', '1.0000']) {
      expect(Number(formatInputNumber(stored).replace(',', '.'))).toBe(Number(stored));
    }
  });
});
