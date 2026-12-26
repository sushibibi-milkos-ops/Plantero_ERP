// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CashflowLineDto } from '../cashflow-queries';

const { save } = vi.hoisted(() => ({ save: vi.fn(async (_input: { value: string | null }) => ({ ok: true })) }));
vi.mock('../cashflow-actions', () => ({ applyCashflowOverrideAction: save }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CashflowTable } from '../components/cashflow-table';

const line: CashflowLineDto = {
  period: '2026-12',
  revenueByChannel: { TY: '46693.0000' },
  revenueTotal: '46693', collections: '0', variableCosts: '0', grossProfit: '0', fixedExpenses: '0', ebitda: '0',
  loanInterest: '0', loanPrincipal: '0', corporateTax: '0', netVat: '0', otherInflows: '0', investments: '0',
  monthAdjustment: '0', netCashflow: '0', openingCash: '0', closingCash: '0', breakEvenRevenue: '0',
  actualRevenue: null, actualCollections: null, actualFixedExpenses: null, actualNetCashflow: null,
};

/** Hücreye yazar, verilen tuşa basar ve kaydedilen değerleri döner */
async function type(text: string, key: 'Enter' | 'Escape') {
  const cell = screen.getByLabelText<HTMLInputElement>('Ciro — Trendyol, 12.2026');
  await act(async () => {
    cell.focus();
    fireEvent.change(cell, { target: { value: text } });
    fireEvent.keyDown(cell, { key });
  });
  return save.mock.calls.map(([input]) => input.value);
}

beforeEach(() => {
  save.mockClear();
  render(<CashflowTable lines={[line]} channels={[{ id: '1', code: 'TY', name: 'Trendyol' }]} scenario="base" canEdit />);
});
afterEach(cleanup);

describe('nakit akışı tablosunda hücre düzenleme', () => {
  it.each([
    ['1234.56', '1234.56'],
    ['1234,56', '1234.56'],
    ['15.000', '15000'],
    ['15.000,5', '15000.5'],
  ])('"%s" yazınca %s kaydeder', async (text, saved) => {
    expect(await type(text, 'Enter')).toEqual([saved]);
  });

  it('Escape yazılanı kaydetmez, eski değeri gösterir', async () => {
    expect(await type('999', 'Escape')).toEqual([]);
    expect(screen.getByLabelText<HTMLInputElement>('Ciro — Trendyol, 12.2026').value).toBe('₺46.693');
  });

  it('Escape sonrası yeni düzenleme yine kaydedilir', async () => {
    await type('999', 'Escape');
    expect(await type('500', 'Enter')).toEqual(['500']);
  });

  it('okunamayan metni kaydetmez', async () => {
    expect(await type('1.50.000', 'Enter')).toEqual([]);
  });
});
