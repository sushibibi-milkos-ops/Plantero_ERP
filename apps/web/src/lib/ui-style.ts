/**
 * Arayüz stili anahtarı (yalnızca geliştirme): varsayılan klasik görünüm, istenirse iOS 3 teması.
 * iOS 3 dosyaları `src/themes/ios3/` ve `public/themes/ios3.css` altındadır.
 */
export type UiStyle = 'classic' | 'ios3';

export const UI_STYLE_COOKIE = 'plantero_ui';

/** Üretim derlemesi çerezi okumaz ve menüde anahtarı göstermez. */
export const UI_STYLE_DEBUG = process.env.NODE_ENV !== 'production';
