import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { sql } from './client.js';

/**
 * Dağıtımda açılış hazırlığı (scripts/deploy/start-web.sh çağırır).
 *
 * Veritabanı BOŞSA (users tablosu yok ya da satırı yok): şema uygulanır (`drizzle-kit push`), tüm
 * tabloların görünürlüğü beklenir (`wait-for-schema`) ve tam seed yüklenir. DOLUYSA hiçbir şey
 * yapılmaz — yeniden başlatmalar veriyi korur ve `drizzle-kit push` dolu tabloda etkileşimli
 * onay isteyip TTY'siz ortamda sessizce yarım kalabildiğinden (ör. stock_quants_uq önerisi)
 * burada asla dolu veritabanına karşı çalıştırılmaz. Şema değişikliği gerektiğinde
 * `pnpm db:push` bilinçli olarak, elle koşulur.
 *
 * Tek seferlik sıfırlama (`PLANTERO_RESET_ON_BOOT=<jeton>`): dolu veritabanı, jeton daha önce
 * kullanılmamışsa açılışta tamamen silinir (DROP SCHEMA) ve boş yol izlenir (şema + seed; profil
 * `PLANTERO_SEED_PROFILE` ile). Kullanılan jeton seed sonrası `settings` tablosuna yazılır; aynı
 * jetonla sonraki açılışlar hiçbir şey yapmaz. Böylece değişken unutulsa bile her yeniden
 * başlatmada veri silinmez; yeni bir sıfırlama yalnızca yeni bir jeton değeriyle tetiklenir.
 */
const RESET_TOKEN_KEY = 'bootstrap.reset_token';

async function isEmpty(): Promise<boolean> {
  const [t] = await sql<{ n: number }[]>`select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = 'users'`;
  if (!t || t.n === 0) return true;
  const [u] = await sql<{ n: number }[]>`select count(*)::int as n from users`;
  return !u || u.n === 0;
}

async function storedResetToken(): Promise<string | null> {
  const [t] = await sql<{ n: number }[]>`select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = 'settings'`;
  if (!t || t.n === 0) return null;
  const [row] = await sql<{ value: unknown }[]>`select value from settings where key = ${RESET_TOKEN_KEY}`;
  return row && typeof row.value === 'string' ? row.value : null;
}

async function dropSchema() {
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
}

async function markResetToken(token: string) {
  const value = JSON.stringify(token);
  await sql`insert into settings (key, value, description) values (${RESET_TOKEN_KEY}, ${value}::jsonb, 'Açılışta kullanılan son veritabanı sıfırlama jetonu (PLANTERO_RESET_ON_BOOT)')
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

function run(script: string) {
  execFileSync('pnpm', ['run', script], { stdio: 'inherit', cwd: new URL('..', import.meta.url) });
}

async function main() {
  const resetToken = process.env.PLANTERO_RESET_ON_BOOT?.trim() || null;
  let empty = await isEmpty();

  if (!empty && resetToken) {
    const used = await storedResetToken();
    if (used === resetToken) {
      console.log('[bootstrap] PLANTERO_RESET_ON_BOOT jetonu daha önce kullanılmış — sıfırlama atlandı (yeni sıfırlama için jetonu değiştirin ya da değişkeni kaldırın)');
    } else {
      console.log('[bootstrap] PLANTERO_RESET_ON_BOOT yeni jeton — veritabanı SIFIRLANIYOR (DROP SCHEMA public)');
      await dropSchema();
      empty = true;
    }
  }

  if (!empty) {
    console.log('[bootstrap] veritabanı dolu — şema/seed atlandı');
    return;
  }

  console.log('[bootstrap] veritabanı boş — şema uygulanıyor');
  run('push');
  run('wait-for-schema');
  const clean = process.env.PLANTERO_SEED_PROFILE === 'clean';
  console.log(`[bootstrap] tam seed başlıyor${clean ? ' (profil: clean — demo verisi seed sonrası temizlenecek)' : ''}`);
  // PLANTERO_SEED_PROFILE ortam değişkeni alt süreçte seed/index.ts tarafından okunur
  if (resetToken) {
    // Jeton seed'den ÖNCE yazılır: seed yarıda kalsa bile bir sonraki açılış aynı jetonla veritabanını
    // bir daha SİLMEZ (users boşsa yalnızca seed yeniden denenir).
    await markResetToken(resetToken);
    console.log('[bootstrap] sıfırlama jetonu kaydedildi — aynı jetonla bir daha sıfırlanmaz');
  }
  run('seed');
  console.log('[bootstrap] hazır');
}

main()
  .catch((err) => {
    console.error('[bootstrap] HATA:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end({ timeout: 5 });
  });
