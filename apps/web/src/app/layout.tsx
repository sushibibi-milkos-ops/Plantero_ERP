import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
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
  title: { default: 'ResanPro', template: '%s · ResanPro' },
  description: 'ResanPro — Plantero (Bigetaş Biyoteknoloji) üretim ve finans dijital ikizi',
  applicationName: 'ResanPro',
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
