'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Karışabilecek karakterler (0/O, 1/l/I) hariç */
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%*+-=?';
const ALL = LOWER + UPPER + DIGITS + SYMBOLS;

/** `crypto.getRandomValues` ile sapmasız (rejection sampling) rastgele indeks */
function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0]! >= limit);
  return buf[0]! % max;
}

/** 16 karakterli güçlü parola: her sınıftan en az bir karakter, sonra karıştırılır */
export function generatePassword(length = 16): string {
  const pick = (set: string) => set[randomIndex(set.length)]!;
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export async function copyText(text: string, okMessage = 'Panoya kopyalandı') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(okMessage);
  } catch {
    toast.error('Kopyalanamadı — parolayı elle seçip kopyalayın');
  }
}

type Props = {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
};

/** Parola alanı: göster/gizle + Üret + Kopyala */
export function PasswordField({ id, value, onChange, autoFocus }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder="En az 8 karakter"
        className="h-11 font-mono text-[13px] md:h-9"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onChange(generatePassword());
            setVisible(true);
          }}
          className="h-11 md:h-8"
        >
          <Wand2 className="size-4" /> Üret
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setVisible((v) => !v)} aria-pressed={visible} className="h-11 md:h-8">
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {visible ? 'Gizle' : 'Göster'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!value}
          onClick={() => copyText(value, 'Parola panoya kopyalandı')}
          className="h-11 md:h-8"
        >
          <Copy className="size-4" /> Kopyala
        </Button>
      </div>
    </div>
  );
}
