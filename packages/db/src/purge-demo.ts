import 'dotenv/config';
import { db, sql } from './client.js';
import { purgeDemoData } from '@plantero/core/maintenance/purge-demo';
import { writeAudit } from '@plantero/core/audit/index';
import { SYSTEM_ACTOR } from '@plantero/core/types';

/**
 * Demo veri temizliği CLI: `pnpm db:purge-demo --yes`
 * Geri alınamaz; `--yes` olmadan hiçbir şey yapmaz. Silinen/korunan tabloları tablo halinde yazar.
 */
async function main() {
  if (!process.argv.includes('--yes')) {
    console.error('Bu işlem demo cari/belge/stok verisini KALICI olarak siler (ürün/BOM/SKU kalır).');
    console.error('Onaylamak için: pnpm db:purge-demo --yes');
    process.exitCode = 1;
    return;
  }
  const res = await db.transaction(async (tx) => {
    const r = await purgeDemoData(tx, SYSTEM_ACTOR);
    const total = Object.values(r.deleted).reduce((a, b) => a + b, 0);
    await writeAudit(tx, { action: 'other', tableName: 'system', summary: `Demo verisi temizlendi (CLI): ${total} satır`, after: r.deleted }, SYSTEM_ACTOR);
    return r;
  });
  const pad = (s: string) => s.padEnd(30);
  console.log('\nSİLİNEN');
  for (const [t, n] of Object.entries(res.deleted)) console.log(`  ${pad(t)} ${String(n).padStart(8)}`);
  console.log('\nKORUNAN');
  for (const [t, n] of Object.entries(res.kept)) console.log(`  ${pad(t)} ${String(n).padStart(8)}`);
  console.log(`\nToplam silinen satır: ${Object.values(res.deleted).reduce((a, b) => a + b, 0)}`);
}

main()
  .catch((err) => {
    console.error('[purge-demo] HATA:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end({ timeout: 5 });
  });
