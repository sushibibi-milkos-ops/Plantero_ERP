'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { resetUserPasswordAction } from '../actions';
import type { UserRow } from '../queries';
import { PasswordField, copyText } from './password-field';

type Props = { user: UserRow | null; onClose: () => void };

export function ResetPasswordDialog({ user, onClose }: Props) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  /** Sıfırlama sonrası parola bir kez gösterilir */
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    setPassword('');
    setDone(null);
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (password.length < 8) return void toast.error('Parola en az 8 karakter olmalı');
    setPending(true);
    const res = await resetUserPasswordAction({ userId: user.id, password });
    setPending(false);
    if (res.ok) {
      toast.success(res.message ?? 'Parola sıfırlandı');
      setDone(password);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <Dialog open={!!user} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>Parola sıfırlandı</DialogTitle>
              <DialogDescription>
                {user?.fullName} için yeni parola aşağıda. Pencere kapanınca bir daha görüntülenemez; şimdi kopyalayıp güvenli biçimde iletin.
              </DialogDescription>
            </DialogHeader>
            <p className="break-all rounded-xl border border-border/60 p-3 font-mono text-[13px]" data-testid="reset-password-value">{done}</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => copyText(done, 'Parola panoya kopyalandı')} className="h-11 md:h-9">Kopyala</Button>
              <Button onClick={onClose} className="h-11 md:h-9">Tamam</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Parolayı sıfırla</DialogTitle>
              <DialogDescription className="break-all">
                {user?.fullName} ({user?.email}) için yeni parola belirleyin. Kullanıcının açık oturumları sonlandırılır.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="reset-user-password">Yeni parola</Label>
              <PasswordField id="reset-user-password" value={password} onChange={setPassword} autoFocus />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose} disabled={pending} className="h-11 md:h-9">Vazgeç</Button>
              <Button type="submit" disabled={pending} className="h-11 md:h-9">
                {pending ? <Loader2 className="size-4 animate-spin" /> : null} Parolayı sıfırla
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
