'use client';

import { createContext, useContext } from 'react';
import { UI_STYLE_COOKIE, type UiStyle } from '@/lib/ui-style';

const UiStyleContext = createContext<UiStyle>('classic');

export const UiStyleProvider = UiStyleContext.Provider;

export function useUiStyle(): UiStyle {
  return useContext(UiStyleContext);
}

/** Tema CSS'i sunucuda eklendiği için değişiklik tam yenileme ister. */
export function setUiStyle(style: UiStyle) {
  document.cookie = `${UI_STYLE_COOKIE}=${style}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
