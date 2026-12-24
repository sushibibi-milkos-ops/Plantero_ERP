/**
 * /ana-veri/cariler sekmeleri: Müşteriler (varsayılan), Tedarikçiler (`?tip=tedarikci`) ve
 * Diğer (`?tip=diger`: banka ve diğer)
 */
export type PartnerTab = 'musteri' | 'tedarikci' | 'diger';

/** Her cari türü en az bir sekmede olmalı, yoksa hiçbir listede görünmez. `both` iki sekmededir */
export const PARTNER_TAB_KINDS = {
  musteri: ['customer', 'both'],
  tedarikci: ['supplier', 'both'],
  diger: ['bank', 'other'],
} as const;

/** "Yeni cari" penceresinin sekmede önseçtiği tür */
export const PARTNER_TAB_DEFAULT_KIND = { musteri: 'customer', tedarikci: 'supplier', diger: 'other' } as const;

export const PARTNER_TAB_NOUNS: Record<PartnerTab, string> = { musteri: 'müşteri', tedarikci: 'tedarikçi', diger: 'kayıt' };

/** Yetkisi olmayan `?tip=` yazsa da müşterileri görür: diğer sekmelerin satırları sorgulanmaz bile */
export function resolvePartnerTab(tip: string | string[] | undefined, canSeeAll: boolean): PartnerTab {
  return canSeeAll && (tip === 'tedarikci' || tip === 'diger') ? tip : 'musteri';
}
