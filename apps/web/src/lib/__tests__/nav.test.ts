import { describe, it, expect } from 'vitest';
import { canOpen, makeCan } from '../nav';

const id = '0b8f7a52-2c1e-4f55-9d3a-6a1f3c2b9e10';
const none = makeCan([], []);

describe('canOpen', () => {
  it('izni olan açar, olmayan açamaz', () => {
    expect(canOpen('/muhasebe/faturalar', makeCan(['finans'], ['accounting.view']))).toBe(true);
    expect(canOpen('/muhasebe/faturalar', makeCan(['satis'], ['accounting.invoice']))).toBe(false);
    expect(canOpen('/finans/tahsilat', none)).toBe(false);
  });

  it('detay yolu liste öğesinin iznini alır', () => {
    expect(canOpen(`/muhasebe/faturalar/${id}`, none)).toBe(false);
    expect(canOpen(`/muhasebe/faturalar/${id}`, makeCan([], ['accounting.view']))).toBe(true);
    // En uzun eşleşme: '/muhasebe' (accounting.view) değil, 'Mutabakat' öğesi belirler
    expect(canOpen('/muhasebe/mutabakat', makeCan([], ['accounting.view']))).toBe(false);
  });

  it('menüde olmayan yol açık sayılır', () => {
    expect(canOpen('/bilinmeyen/sayfa', none)).toBe(true);
    expect(canOpen('/muhasebe-arsiv', none)).toBe(true);
  });

  it('sorgu ve çapa eşleşmeyi bozmaz', () => {
    expect(canOpen('/muhasebe/faturalar?tur=satis', none)).toBe(false);
    expect(canOpen('/finans/tahsilat#liste', none)).toBe(false);
    expect(canOpen('/finans/tahsilat?x=1', makeCan([], ['finance.view']))).toBe(true);
  });

  it('izinsiz öğe herkese açıktır', () => {
    expect(canOpen('/onaylar', none)).toBe(true);
    expect(canOpen('/bildirimler', none)).toBe(true);
  });

  it('admin rolü ve * izni her şeyi açar', () => {
    expect(canOpen(`/muhasebe/faturalar/${id}`, makeCan(['admin'], []))).toBe(true);
    expect(canOpen('/finans/tahsilat', makeCan([], ['*']))).toBe(true);
  });

  it('sayfası menü öğesinden az izin isteyen belgeler bağlantılı kalır', () => {
    const viewer = makeCan(['satin_alma'], ['stock.view']);
    expect(canOpen(`/depo/mal-kabul/${id}`, viewer)).toBe(true);
    expect(canOpen(`/depo/transfer/${id}`, viewer)).toBe(true);
    expect(canOpen(`/depo/mal-kabul/${id}`, none)).toBe(false);
    // İrsaliye sayfası gerçekten stock.pick ister
    expect(canOpen(`/depo/sevkiyat/${id}`, viewer)).toBe(false);
  });
});
