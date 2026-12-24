import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { cookies } from 'next/headers';
import { UI_STYLE_COOKIE, UI_STYLE_DEBUG, type UiStyle } from '@/lib/ui-style';
import { Providers } from './providers';
import './globals.css';

/**
 * Yazı tipleri: Apple cihazlarda SF Pro (sistem yığını, globals.css `--font-sans`); diğer platformlarda
 * Inter yedeği next/font ile derleme zamanında indirilir ve self-host edilir.
 * Ağ yoksa `fallback` yığını (system-ui / ui-monospace) devreye girer;
 * `adjustFontFallback` metrikleri eşleyerek düzen kaymasını önler.
 */
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
  adjustFontFallback: true,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: { default: 'Plantero ERP', template: '%s · Plantero ERP' },
  description: 'Plantero — Üretim ve finans ERP uygulaması',
  applicationName: 'Plantero ERP',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f2f7' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const uiStyle: UiStyle = UI_STYLE_DEBUG && (await cookies()).get(UI_STYLE_COOKIE)?.value === 'ios3' ? 'ios3' : 'classic';

  return (
    <html lang="tr" data-ui={uiStyle} suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh">
        {/* Debug teması: yalnızca seçilince yüklenir, `precedence` ile uygulama CSS'inden sonra gelir. */}
        {/* Çalışma anında seçildiği için `import` edilemez. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        {uiStyle === 'ios3' ? <link rel="stylesheet" href="/themes/ios3.css" precedence="theme" /> : null}
        <Providers uiStyle={uiStyle}>{children}</Providers>
      </body>
    </html>
  );
}
