'use client';

import { ThemeProvider } from 'next-themes';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/toaster';
import { UiStyleProvider } from '@/components/ui-style';
import type { UiStyle } from '@/lib/ui-style';

export function Providers({ uiStyle, children }: { uiStyle: UiStyle; children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <UiStyleProvider value={uiStyle}>
        <TooltipProvider delayDuration={300} skipDelayDuration={600}>
          {children}
          <Toaster />
        </TooltipProvider>
      </UiStyleProvider>
    </ThemeProvider>
  );
}
