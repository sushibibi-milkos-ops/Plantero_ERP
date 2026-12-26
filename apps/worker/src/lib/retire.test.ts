import { afterEach, describe, expect, it, vi } from 'vitest';
import { QUEUES, RETIRED_SCHEDULERS } from '../queues.js';
import { removeRetiredSchedulers } from './retire.js';

function fakeQueue(remove: () => Promise<boolean> = async () => true) {
  return { removeJobScheduler: vi.fn(remove), close: vi.fn(async () => {}) };
}

describe('emekli zamanlayıcılar', () => {
  afterEach(() => vi.restoreAllMocks());

  it('emekli adın zamanlayıcısını siler ve kuyruğu kapatır', async () => {
    const queue = fakeQueue();
    const openQueue = vi.fn(() => queue);

    await removeRetiredSchedulers(RETIRED_SCHEDULERS, openQueue);

    expect(openQueue).toHaveBeenCalledWith('vat-monthly-close');
    expect(queue.removeJobScheduler).toHaveBeenCalledWith('vat-monthly-close');
    expect(queue.close).toHaveBeenCalledTimes(1);
  });

  it('silme hatasını uyarıyla yutar ve kuyruğu yine kapatır', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const queue = fakeQueue(async () => {
      throw new Error('Redis hatası');
    });

    await expect(removeRetiredSchedulers(RETIRED_SCHEDULERS, () => queue)).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(queue.close).toHaveBeenCalledTimes(1);
  });

  it('KDV kapanışı artık zamanlanmış kuyruklarda yok', () => {
    expect(Object.values(QUEUES).map((q) => q.name)).not.toContain('vat-monthly-close');
  });
});
