'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Form, FormText, FormSelect } from '@/components/form/fields';
import { FormMoney } from '@/components/form/money-qty';
import { FormDate } from '@/components/form/date-field';
import { createLeadAction } from '../actions';

const BUSINESS_TYPES = ['Kafe', 'Restoran / Otel', 'Üretici / Fırın / Tatlıcı', 'Market / Perakende', 'Distribütör / Bayi', 'Diğer'] as const;

const schema = z.object({
  company: z.string().trim().min(2, 'Firma adı gerekli'),
  contactName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  businessType: z.string().optional().nullable(),
  request: z.string().optional().nullable(),
  nextStep: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  monthlyValue: z.string().optional().nullable(),
});

const EMPTY = { company: '', contactName: '', phone: '', email: '', city: '', businessType: 'Diğer', request: '', nextStep: '', followUpDate: '', monthlyValue: '' };

export function NewLeadDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  async function onSubmit(values: z.infer<typeof schema>) {
    const res = await createLeadAction({ ...values, businessType: (values.businessType || null) as (typeof BUSINESS_TYPES)[number] | null });
    if (res.ok) {
      toast.success(`Lead oluşturuldu: ${res.data.docNo}`);
      setOpen(false);
      form.reset(EMPTY);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="size-4" /> Yeni lead</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Yeni lead</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            <FormText control={form.control} name="company" label="Firma adı" required placeholder="ör. Simply Vegan" />
            <div className="grid grid-cols-2 gap-3">
              <FormText control={form.control} name="contactName" label="Yetkili kişi" />
              <FormText control={form.control} name="phone" label="Telefon" placeholder="05xx xxx xx xx" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormText control={form.control} name="email" label="E-posta" />
              <FormText control={form.control} name="city" label="Şehir" />
            </div>
            <FormSelect control={form.control} name="businessType" label="İş türü" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} />
            <FormText control={form.control} name="request" label="Talep / başvuru notu" />
            <div className="grid grid-cols-2 gap-3">
              <FormText control={form.control} name="nextStep" label="Sonraki adım" placeholder="ör. fiyat listesi gönder" />
              <FormDate control={form.control} name="followUpDate" label="Takip tarihi" />
            </div>
            <FormMoney control={form.control} name="monthlyValue" label="Tahmini aylık değer (₺)" />
            <DialogFooter><Button type="submit" disabled={form.formState.isSubmitting}>Oluştur</Button></DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
