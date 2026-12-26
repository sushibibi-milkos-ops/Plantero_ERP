import { describe, expect, it } from 'vitest';
import { formatInputNumber, parseInputNumber } from '../format';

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
    for (const stored of ['12000.0000', '12000.5000', '2.5000', '1.1250', '0.0000']) {
      for (const kind of ['money', 'rate'] as const) {
        expect(Number(parseInputNumber(formatInputNumber(stored), kind))).toBe(Number(stored));
      }
    }
  });
});

describe('parseInputNumber', () => {
  it('tutarda binlik noktayı tanır: "15.000" 15 değil 15000', () => {
    expect(parseInputNumber('15.000', 'money')).toBe('15000');
    expect(parseInputNumber('1.250.000', 'money')).toBe('1250000');
    expect(parseInputNumber('₺15.000', 'money')).toBe('15000');
    expect(parseInputNumber('-15.000', 'money')).toBe('-15000');
    expect(parseInputNumber('12.000,5', 'money')).toBe('12000.5');
  });

  it('tutarda binlik olmayan noktayı ondalık sayar', () => {
    expect(parseInputNumber('12000.50', 'money')).toBe('12000.5');
    expect(parseInputNumber('0.125', 'money')).toBe('0.125');
  });

  it('yüzde ve çarpanda tek nokta ondalıktır', () => {
    expect(parseInputNumber('1.125', 'rate')).toBe('1.125');
    expect(parseInputNumber('2,5', 'rate')).toBe('2.5');
    expect(parseInputNumber('2.5', 'rate')).toBe('2.5');
  });

  it('okunamayan metni reddeder', () => {
    for (const raw of ['abc', '1.50.000', '1,2,3', '-']) {
      expect(parseInputNumber(raw, 'money')).toBeNull();
      expect(parseInputNumber(raw, 'rate')).toBeNull();
    }
  });
});
