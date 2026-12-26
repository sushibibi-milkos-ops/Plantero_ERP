import { describe, expect, it } from 'vitest';
import { clampDragWidth, columnWidthsKey, defaultColumnWidth, parseColumnLayout } from '../column-widths';

describe('clampDragWidth', () => {
  it('sürükleneni 64–640 arasında tutar', () => {
    expect(clampDragWidth(200, 50)).toBe(250);
    expect(clampDragWidth(200, -500)).toBe(64);
    expect(clampDragWidth(200, 900)).toBe(640);
  });

  it('ölçülen genişlik sınır dışındaysa sütun ilk harekette zıplamaz', () => {
    expect(clampDragWidth(800, -10)).toBe(790);
    expect(clampDragWidth(800, 10)).toBe(800);
    expect(clampDragWidth(52, 4)).toBe(56);
    expect(clampDragWidth(52, -4)).toBe(52);
  });
});

describe('defaultColumnWidth', () => {
  it('sayı olan meta.width, yoksa 150', () => {
    expect(defaultColumnWidth(96)).toBe(96);
    expect(defaultColumnWidth('12%')).toBe(150);
    expect(defaultColumnWidth(undefined)).toBe(150);
  });
});

describe('columnWidthsKey', () => {
  it('uuid parçalarını tek işarete indirger', () => {
    const a = columnWidthsKey('/uretim/receteler/0b9f1c2e-1111-4222-8333-944445555666', ['code', 'name']);
    const b = columnWidthsKey('/uretim/receteler/AAAAAAAA-1111-4222-8333-944445555666', ['code', 'name']);
    expect(a).toBe(b);
    expect(a).toBe('plantero:column-widths:/uretim/receteler/:id:code,name');
  });

  it('aynı sayfadaki farklı tablolar ayrı anahtar alır', () => {
    expect(columnWidthsKey('/depo', ['lot', 'qty'])).not.toBe(columnWidthsKey('/depo', ['lot', 'date']));
  });
});

describe('parseColumnLayout', () => {
  const ids = ['code', 'name'];

  it('kaydı okur', () => {
    expect(parseColumnLayout('{"widths":{"code":120,"name":800},"base":{"code":100}}', ids)).toEqual({
      widths: { code: 120, name: 800 },
      base: { code: 100 },
    });
  });

  it('artık olmayan sütunu ve geçersiz değeri atlar', () => {
    expect(parseColumnLayout('{"widths":{"code":120,"eski":200,"name":"300"}}', ids)).toEqual({
      widths: { code: 120 },
      base: {},
    });
    expect(parseColumnLayout('{"widths":{"code":-5,"name":1e9}}', ids)).toBeNull();
  });

  it('bozuk ya da boş kaydı yok sayar', () => {
    for (const raw of [null, '', '{', 'null', '42', '[]', '{"widths":null}', '{"widths":{"eski":200}}']) {
      expect(parseColumnLayout(raw, ids)).toBeNull();
    }
  });
});
