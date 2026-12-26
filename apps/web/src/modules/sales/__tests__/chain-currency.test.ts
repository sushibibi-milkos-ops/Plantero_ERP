import { describe, expect, it } from 'vitest';
import { withChainCurrency } from '../chain-currency';

const eur = { currency: 'EUR' };
const invoices = [{ id: 'inv', currency: 'EUR' }];
const node = (type: string, id = 'x') => ({ type, id, amount: '270.0000' });

describe('withChainCurrency', () => {
  it('teklif ve sipariş düğümü belgenin para birimini alır', () => {
    expect(withChainCurrency(node('quotation'), eur, [])).toMatchObject({ currency: 'EUR', amount: '270.0000' });
    expect(withChainCurrency(node('sales_order'), eur, [])).toMatchObject({ currency: 'EUR' });
  });

  it('fatura kendi para birimini alır', () => {
    expect(withChainCurrency(node('invoice', 'inv'), { currency: 'TRY' }, invoices)).toMatchObject({ currency: 'EUR' });
  });

  it('ihracat sevkiyatı ve iş emri tutarı dövizli siparişte de TL kalır', () => {
    expect(withChainCurrency(node('export_shipment'), eur, [])).toMatchObject({ currency: 'TRY', amount: '270.0000' });
    expect(withChainCurrency(node('work_order'), eur, [])).toMatchObject({ currency: 'TRY' });
  });

  it('para birimi bilinmeyen tutar dövizli belgede gizlenir, TL belgede kalır', () => {
    expect(withChainCurrency(node('opportunity'), eur, []).amount).toBeNull();
    // İade faturası siparişin fatura listesinde yer almaz
    expect(withChainCurrency(node('invoice', 'iade'), eur, invoices).amount).toBeNull();
    expect(withChainCurrency(node('opportunity'), { currency: 'TRY' }, []).amount).toBe('270.0000');
  });
});
