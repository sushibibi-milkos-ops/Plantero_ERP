// 'use client' yok: sunucu düzeni de okur; istemci modülünden alınırsa metin yerine client reference gelir
export const SIDEBAR_COOKIE = 'plantero_sidebar';
export const SIDEBAR_WIDTH_COOKIE = 'plantero_sidebar_width';

export const SIDEBAR_DEFAULT_WIDTH = 240;
export const SIDEBAR_MIN_WIDTH = 208;
export const SIDEBAR_MAX_WIDTH = 360;
export const SIDEBAR_COLLAPSED_WIDTH = 56;
/** Çekerken bu genişliğin altı menüyü daraltır */
export const SIDEBAR_COLLAPSE_BELOW = 160;

/** Ekrana göre üst sınır: 360px ile ekranın %40'ından küçük olanı */
export function sidebarMaxWidth(viewport: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.floor(viewport * 0.4));
}

export function clampSidebarWidth(width: number, max = SIDEBAR_MAX_WIDTH): number {
  return Math.round(Math.max(SIDEBAR_MIN_WIDTH, Math.min(max, width)));
}

/** Çerez elle bozulmuş ya da eski olabilir: tam sayı değilse ya da sınır dışıysa varsayılan */
export function parseSidebarWidth(raw: string | undefined): number {
  const width = raw && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  return width >= SIDEBAR_MIN_WIDTH && width <= SIDEBAR_MAX_WIDTH ? width : SIDEBAR_DEFAULT_WIDTH;
}

/** `--sidebar-w` değeri. Sunucu ekran genişliğini bilmediği için %40 sınırı CSS'te. */
export function sidebarCssWidth(collapsed: boolean, width: number): string {
  return collapsed ? `${SIDEBAR_COLLAPSED_WIDTH}px` : `min(${width}px, 40vw)`;
}
