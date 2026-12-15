'use client';

import { Checkbox } from '@/components/ui/checkbox';

export type RoleOption = { code: string; name: string; isActive: boolean };

type Props = {
  roles: RoleOption[];
  value: string[];
  onChange: (codes: string[]) => void;
  /** Kullanıcıda zaten atanmış pasif roller de gösterilir (silinmesin diye) */
  keepInactive?: string[];
  idPrefix: string;
};

/** Rol onay kutusu listesi — pasif roller gizli (mevcut atamalar hariç) */
export function RoleChecklist({ roles, value, onChange, keepInactive = [], idPrefix }: Props) {
  const visible = roles.filter((r) => r.isActive || keepInactive.includes(r.code));
  const toggle = (code: string, on: boolean) => onChange(on ? Array.from(new Set([...value, code])) : value.filter((c) => c !== code));
  return (
    <div role="group" aria-label="Roller" className="grid max-h-56 gap-0.5 overflow-y-auto rounded-xl border border-border/60 p-1 sm:grid-cols-2">
      {visible.map((r) => {
        const id = `${idPrefix}-role-${r.code}`;
        return (
          <label key={r.code} htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-1 hover:bg-muted/60 md:min-h-9">
            <Checkbox id={id} checked={value.includes(r.code)} onCheckedChange={(v) => toggle(r.code, v === true)} />
            <span className="min-w-0 truncate text-[13px]">
              {r.name}
              {!r.isActive ? <span className="ml-1 text-muted-foreground">(pasif)</span> : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}
