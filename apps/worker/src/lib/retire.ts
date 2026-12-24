type SchedulerQueue = {
  removeJobScheduler: (id: string) => Promise<unknown>;
  close: () => Promise<void>;
};

/**
 * Emekli zamanlayıcıları (ve bekleyen gecikmeli işlerini) siler. Hata yalnızca uyarı yazar:
 * temizlik yüzünden diğer kuyruklar açılmadan kalmamalı.
 */
export async function removeRetiredSchedulers(names: readonly string[], openQueue: (name: string) => SchedulerQueue): Promise<void> {
  for (const name of names) {
    let queue: SchedulerQueue | undefined;
    try {
      queue = openQueue(name);
      await queue.removeJobScheduler(name);
    } catch (err) {
      console.warn(`[worker] ${name} zamanlaması silinemedi:`, err instanceof Error ? err.message : err);
    } finally {
      await queue?.close().catch((err: unknown) => {
        console.warn(`[worker] ${name} kuyruğu kapatılamadı:`, err instanceof Error ? err.message : err);
      });
    }
  }
}
