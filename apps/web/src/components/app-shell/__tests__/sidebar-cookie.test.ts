import { describe, expect, it } from 'vitest';
import { clampSidebarWidth, parseSidebarWidth, sidebarCssWidth, sidebarMaxWidth } from '../sidebar-cookie';

describe('parseSidebarWidth', () => {
  it('208-360 arası tam sayıyı kabul eder', () => {
    for (const width of [208, 240, 299, 360]) expect(parseSidebarWidth(String(width))).toBe(width);
  });

  it('bozuk ya da sınır dışı değerde 240 döner', () => {
    for (const raw of [undefined, '', 'abc', '240px', '250.5', '-300', ' 300', '1e3', '207', '361', '0']) {
      expect(parseSidebarWidth(raw), String(raw)).toBe(240);
    }
  });
});

describe('genişlik sınırları', () => {
  it('208 ile üst sınır arasına çeker', () => {
    expect(clampSidebarWidth(100)).toBe(208);
    expect(clampSidebarWidth(900)).toBe(360);
    expect(clampSidebarWidth(250.6)).toBe(251);
    expect(clampSidebarWidth(340, 307)).toBe(307);
  });

  it('üst sınır 360px ile ekranın %40ından küçük olanıdır', () => {
    expect(sidebarMaxWidth(1440)).toBe(360);
    expect(sidebarMaxWidth(768)).toBe(307);
  });

  it('CSS değeri daraltılmışta sabit, açıkken %40 sınırlıdır', () => {
    expect(sidebarCssWidth(true, 300)).toBe('56px');
    expect(sidebarCssWidth(false, 300)).toBe('min(300px, 40vw)');
  });
});
