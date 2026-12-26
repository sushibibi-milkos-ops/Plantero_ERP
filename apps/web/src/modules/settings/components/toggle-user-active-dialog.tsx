'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { setUserActiveAction } from '../actions';
import type { UserRow } from '../queries';

type Props = { user: UserRow | null; onClose: () => void };

/** Pasifleştir/Aktifleştir onayı — radix AlertDialog (Escape/dış tıklama onaysız kapatır) */
export function ToggleUserActiveDialog({ user, onClose }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const activating = user ? !user.isActive : false;

  async function confirm() {
    if (!user) return;
    setPending(true);
    const res = await setUserActiveAction({ userId: user.id, active: activating });
    setPending(false);
    if (res.ok) {
      toast.success(res.message ?? 'Güncellendi');
      onClose();
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <AlertDialogPrimitive.Root open={!!user} onOpenChange={(v) => { if (!v && !pending) onClose(); }}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-50 bg-(--scrim) ease-out data-[state=closed]:pointer-events-none! data-[state=closed]:animate-out data-[state=closed]:animation-duration-150 data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:animation-duration-200 data-[state=open]:fade-in-0" />
        <AlertDialogPrimitive.Content className="fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-hidden rounded-2xl border border-border bg-popover p-5 pb-0 shadow-lg ease-out outline-none data-[state=closed]:pointer-events-none! data-[state=closed]:animate-out data-[state=closed]:animation-duration-150 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:animation-duration-200 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-md sm:p-6 sm:pb-0">
          <div className="-mx-5 grid gap-1.5 border-b border-border/60 px-5 pb-4 sm:-mx-6 sm:px-6">
            <AlertDialogPrimitive.Title className="text-base leading-snug font-semibold">
              {activating ? 'Kullanıcı aktifleştirilsin mi?' : 'Kullanıcı pasifleştirilsin mi?'}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-sm text-muted-foreground">
              {activating
                ? `${user?.fullName} yeniden giriş yapabilecek.`
                : `${user?.fullName} artık giriş yapamayacak ve açık oturumları hemen sonlandırılacak. İstediğiniz zaman yeniden aktifleştirebilirsiniz.`}
            </AlertDialogPrimitive.Description>
          </div>
          <div className="-mx-5 flex flex-col-reverse gap-2 border-t border-border/60 bg-muted px-5 py-3 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6">
            <AlertDialogPrimitive.Cancel asChild>
              <Button variant="outline" disabled={pending} className="h-11 md:h-9">Vazgeç</Button>
            </AlertDialogPrimitive.Cancel>
            <Button
              variant={activating ? 'default' : 'destructive'}
              onClick={confirm}
              disabled={pending}
              className="h-11 md:h-9"
              data-testid="confirm-toggle-user"
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : null} {activating ? 'Aktifleştir' : 'Pasifleştir'}
            </Button>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
