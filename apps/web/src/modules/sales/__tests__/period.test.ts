import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveRange } from '../period';

afterEach(() => { vi.useRealTimers(); });

describe('resolveRange — Türkiye iş günü', () => {
  // Istanbul UTC+3: 00.00–03.00 arasında UTC tarihi hâlâ bir önceki gündür
  it.each(['2026-12-31T21:00:00Z', '2026-12-31T23:59:59Z'])('%s anında bugün ve bu ay yeni güne aittir', (instant) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(instant));

    expect(resolveRange('bugun')).toEqual({ from: '2027-01-01', to: '2027-01-01', period: 'bugun' });
    expect(resolveRange('ay')).toEqual({ from: '2027-01-01', to: '2027-01-01', period: 'ay' });
    expect(resolveRange('7g')).toEqual({ from: '2026-12-26', to: '2027-01-01', period: '7g' });
    expect(resolveRange(undefined)).toEqual({ from: '2026-12-03', to: '2027-01-01', period: '30g' });
  });

  it('gece yarısından hemen önce bugün kaymaz', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T20:59:59Z'));
    expect(resolveRange('bugun').from).toBe('2026-12-31');
  });

  it('özel aralık olduğu gibi kullanılır', () => {
    expect(resolveRange('custom', '2026-10-01', '2026-10-31')).toEqual({ from: '2026-10-01', to: '2026-10-31', period: 'custom' });
  });
});
