// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { KpiCard } from '../kpi-card';

afterEach(cleanup);

const value = (props: Omit<React.ComponentProps<typeof KpiCard>, 'title'>) => {
  const { container } = render(<KpiCard title="Başlık" {...props} />);
  return container.querySelector('[data-slot="kpi-value"]')!;
};

describe('KpiCard değer metni', () => {
  it('negatif parada eksi simgeden önce gelir ve kırmızıdır', () => {
    const el = value({ value: '-257721.4', format: 'money' });
    expect(el.textContent).toBe('-₺257.721');
    expect(el.className).toBe('text-destructive');
  });

  it('istenen ondalık haneyi basar', () => {
    expect(value({ value: '-2782.18', format: 'money', fractionDigits: 2 }).textContent).toBe('-₺2.782,18');
  });

  it('miktar birimini tek boşlukla ekler', () => {
    expect(value({ value: 1250.54, format: 'qty', suffix: 'dk' }).textContent).toBe('1.250,5 dk');
  });

  it('yüzde puanını yüzde olarak basar', () => {
    expect(value({ value: 12.5, format: 'pct' }).textContent).toBe('%12,5');
  });

  it('veri yoksa birimsiz "—" basar', () => {
    expect(value({ value: null, format: 'qty', suffix: 'dk' }).textContent).toBe('—');
  });

  it('sıfırı soluk basar', () => {
    const el = value({ value: '0', format: 'money' });
    expect(el.textContent).toBe('₺0');
    expect(el.className).toBe('text-muted-foreground');
  });
});
