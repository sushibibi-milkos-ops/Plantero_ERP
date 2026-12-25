'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy, Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createUserAction } from '../actions';
import { PasswordField, copyText } from './password-field';
import { RoleChecklist, type RoleOption } from './role-checklist';

type Created = { email: string; fullName: string; password: string };

export function NewUserDialog({ roles }: { roles: RoleOption[] }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [created, setCreated] = useState<Created | null>(null);
  useEffect(() => setMounted(true), []);
  // Kapanışta (Esc, dış tıklama, Tamam) form ve bir kez gösterilen parola temizlenir
  useEffect(() => {
    if (!open) reset();
  }, [open]);

  function reset() {
    setFullName('');
    setEmail('');
    setPassword('');
    setPin('');
    setRoleCodes([]);
    setCreated(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return void toast.error('Ad soyad gerekli');
    if (!email.trim()) return void toast.error('E-posta gerekli');
    if (!roleCodes.length) return void toast.error('En az bir rol seçin');
    if (password.length < 8) return void toast.error('Parola en az 8 karakter olmalı');
    if (pin && !/^\d{4,6}$/.test(pin)) return void toast.error('PIN 4-6 haneli rakam olmalı');
    setPending(true);
    const res = await createUserAction({ fullName, email, password, roleCodes, pin });
    setPending(false);
    if (res.ok) {
      toast.success(res.message ?? 'Kullanıcı oluşturuldu');
      setCreated({ email: res.data.email, fullName: res.data.fullName, password });
      // router.refresh() YOK: createUserAction zaten revalidatePath ile listeyi günceller; buradaki ikinci
      // (gecikmeli) yenileme, "Tamam" sonrası hemen açılan yeni diyaloğu kapatıyordu (e2e settings-users).
    } else {
      toast.error(res.error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!mounted} data-testid="new-user">
          <UserPlus className="size-4" /> Yeni kullanıcı
        </Button>
      </DialogTrigger>
      <DialogContent>
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>Kullanıcı oluşturuldu</DialogTitle>
              <DialogDescription>
                {created.fullName} için giriş bilgileri aşağıda. Parola yalnızca bu pencerede görünür; kapatınca kaybolur, bu yüzden şimdi kopyalayıp güvenli biçimde iletin.
              </DialogDescription>
            </DialogHeader>
            <dl className="space-y-3 rounded-xl border border-border/60 p-3 text-[13px]">
              <div>
                <dt className="text-xs text-muted-foreground">E-posta</dt>
                <dd className="break-all font-medium" data-testid="created-email">{created.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Parola</dt>
                <dd className="break-all font-mono" data-testid="created-password">{created.password}</dd>
              </div>
            </dl>
            <DialogFooter>
              <Button variant="outline" onClick={() => copyText(`${created.email}\n${created.password}`, 'Giriş bilgileri kopyalandı')} className="h-11 md:h-9">
                <Copy className="size-4" /> Bilgileri kopyala
              </Button>
              <Button onClick={() => setOpen(false)} className="h-11 md:h-9">
                <Check className="size-4" /> Tamam
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Yeni kullanıcı</DialogTitle>
              <DialogDescription>Hesap oluşturulur, rolleri anında geçerli olur. Parolayı kullanıcıya güvenli biçimde iletin.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-name">Ad Soyad</Label>
              <Input id="new-user-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus autoComplete="off" className="h-11 md:h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-email">E-posta</Label>
              <Input id="new-user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" autoCapitalize="none" className="h-11 md:h-9" />
            </div>
            <div className="space-y-1.5">
              <Label>Roller</Label>
              <RoleChecklist roles={roles} value={roleCodes} onChange={setRoleCodes} idPrefix="new-user" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-password">Parola</Label>
              <PasswordField id="new-user-password" value={password} onChange={setPassword} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-pin">Operatör PIN (opsiyonel)</Label>
              <Input
                id="new-user-pin"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="off"
                placeholder="4-6 hane"
                className="h-11 font-mono md:h-9"
              />
              <p className="text-[12px] text-muted-foreground">Operatör tablet ekranında hızlı giriş için kullanılır.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending} className="h-11 md:h-9">Vazgeç</Button>
              <Button type="submit" disabled={pending} className="h-11 md:h-9">
                {pending ? <Loader2 className="size-4 animate-spin" /> : null} Oluştur
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
