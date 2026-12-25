'use client';

import { Toaster as SonnerToaster } from '@/components/ui/sonner';

/** Tek örnek: kök layout'ta bir kez konur; her yerden `toast()` çağrılır. */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      closeButton
      duration={3500}
      toastOptions={{
        classNames: {
          toast: 'text-[13px] shadow-md',
          description: 'text-muted-foreground',
        },
      }}
    />
  );
}
