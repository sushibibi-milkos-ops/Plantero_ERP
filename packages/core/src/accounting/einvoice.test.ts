import { describe, it, expect } from 'vitest';
import { eInvoiceStatusEnum, invoiceStatusEnum } from '@plantero/db';
import { canSendEInvoice, eInvoiceSendBlockReason } from './einvoice.js';

// Saf kural testi: veritabanına bağlanmaz.
describe('e-belge gönderim kuralı', () => {
  const sales = { kind: 'sales', status: 'posted', eInvoiceStatus: 'not_sent' } as const;
  const sendableByEInvoiceStatus: Record<(typeof eInvoiceStatusEnum.enumValues)[number], boolean> = {
    not_sent: true, error: true, rejected: true, queued: false, sent: false, accepted: false,
  };

  it.each(eInvoiceStatusEnum.enumValues)('e-belge durumu: %s', (eInvoiceStatus) => {
    expect(canSendEInvoice({ ...sales, eInvoiceStatus })).toBe(sendableByEInvoiceStatus[eInvoiceStatus]);
  });

  it.each(invoiceStatusEnum.enumValues)('fatura durumu: %s', (status) => {
    expect(canSendEInvoice({ ...sales, status })).toBe(status !== 'draft' && status !== 'cancelled');
  });

  it('satış dışındaki fatura türleri gönderilemez', () => {
    for (const kind of ['purchase', 'sales_return', 'purchase_return'] as const) {
      expect(canSendEInvoice({ ...sales, kind })).toBe(false);
    }
  });

  it('engelin nedenini Türkçe bildirir', () => {
    expect(eInvoiceSendBlockReason({ ...sales, eInvoiceStatus: 'accepted' })).toBe('Bu fatura için e-belge zaten gönderildi.');
    expect(eInvoiceSendBlockReason({ ...sales, status: 'cancelled' })).toBe('İptal edilmiş fatura için e-belge gönderilemez.');
    expect(eInvoiceSendBlockReason(sales)).toBeNull();
  });
});
