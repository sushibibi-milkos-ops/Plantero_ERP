'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { updateUserAction } from '../actions';
import type { UserRow } from '../queries';
import { RoleChecklist, type RoleOption } from './role-checklist';

type Props = { user: UserRow | null; roles: RoleOption[]; onClose: () => void };

export function EditUserDialog({ user, roles, onClose }: Props) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setRoleCodes(user.roles);
    }
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim()) return void toast.error('Ad soyad gerekli');
    if (!roleCodes.length) return void toast.error('En az bir rol seçin');
    setPending(true);
    const res = await updateUserAction({ userId: user.id, fullName, roleCodes });
    setPending(false);
    if (res.ok) {
      toast.success(res.message ?? 'Kullanıcı güncellendi');
      onClose();
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <Dialog open={!!user} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Kullanıcıyı düzenle</DialogTitle>
            <DialogDescription className="break-all">{user?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-name">Ad Soyad</Label>
            <Input id="edit-user-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-11 md:h-9" />
          </div>
          <div className="space-y-1.5">
            <Label>Roller</Label>
            <RoleChecklist roles={roles} value={roleCodes} onChange={setRoleCodes} keepInactive={user?.roles} idPrefix="edit-user" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending} className="h-11 md:h-9">Vazgeç</Button>
            <Button type="submit" disabled={pending} className="h-11 md:h-9">
              {pending ? <Loader2 className="size-4 animate-spin" /> : null} Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
