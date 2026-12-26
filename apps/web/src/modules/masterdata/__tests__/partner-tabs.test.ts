import { describe, expect, it } from 'vitest';
import { partnerKindEnum } from '@plantero/db/schema';
import { PARTNER_TAB_DEFAULT_KIND, PARTNER_TAB_KINDS, resolvePartnerTab, type PartnerTab } from '../partner-tabs';

const TABS = Object.keys(PARTNER_TAB_KINDS) as PartnerTab[];

describe('resolvePartnerTab', () => {
  it('varsayılan müşteri, yetkili kullanıcıda ?tip= sekmeyi seçer', () => {
    expect(resolvePartnerTab(undefined, true)).toBe('musteri');
    expect(resolvePartnerTab('tedarikci', true)).toBe('tedarikci');
    expect(resolvePartnerTab('diger', true)).toBe('diger');
    expect(resolvePartnerTab('baska', true)).toBe('musteri');
    expect(resolvePartnerTab(['tedarikci', 'tedarikci'], true)).toBe('musteri');
  });

  it('yetkisiz kullanıcı ?tip= yazsa da müşterileri görür', () => {
    expect(resolvePartnerTab('tedarikci', false)).toBe('musteri');
    expect(resolvePartnerTab('diger', false)).toBe('musteri');
    for (const kind of ['supplier', 'bank', 'other']) expect(PARTNER_TAB_KINDS.musteri).not.toContain(kind);
  });

  it('şemadaki her cari türü bir sekmede vardır, `both` iki sekmede', () => {
    const listed: string[] = TABS.flatMap((tab) => [...PARTNER_TAB_KINDS[tab]]);
    for (const kind of partnerKindEnum.enumValues) expect(listed, kind).toContain(kind);
    expect(PARTNER_TAB_KINDS.musteri).toContain('both');
    expect(PARTNER_TAB_KINDS.tedarikci).toContain('both');
  });

  it('yeni kayıtta önseçilen tür sekmede listelenir', () => {
    for (const tab of TABS) expect(PARTNER_TAB_KINDS[tab]).toContain(PARTNER_TAB_DEFAULT_KIND[tab]);
  });
});
