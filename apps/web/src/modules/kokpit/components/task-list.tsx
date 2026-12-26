import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MoneyCell } from '@/components/money-cell';
import { SectionCard } from '@/components/section-card';
import { StatusBadge } from '@/components/status-badge';
import { cn } from '@/lib/utils';
import type { TaskGroup, TaskRow } from '../task-groups';
import { Row, RowLink } from './shared';

/** Telefonda da iki sütun: ortak satırın alt alta dizilişi burada ezilir */
const ROW = 'flex-row items-center gap-3 py-2';

function RowBody({ row }: { row: TaskRow }) {
  return (
    <>
      <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2">
        {/* Dar satırda önce ayrıntı kısalır, ad okunur kalır */}
        <span className={cn('block truncate', row.meta && 'sm:max-w-[70%] sm:shrink-0')}>{row.title}</span>
        {row.meta ? <span className="block truncate text-xs text-muted-foreground">{row.meta}</span> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        {row.status ? <StatusBadge status={row.status} kind="delivery" /> : null}
        {row.amount ? <MoneyCell value={row.amount.value} currency={row.amount.currency} /> : null}
        {row.note ? <span className={cn('text-xs tabular-nums', row.late ? 'text-(--ink-danger)' : 'text-muted-foreground')}>{row.note}</span> : null}
      </span>
    </>
  );
}

/** "Bugün ilgilenmen gerekenler": her tür bir başlık, toplam sayı ve en acil kayıtlar */
export function TaskList({ groups }: { groups: TaskGroup[] }) {
  return (
    <SectionCard title="Bugün ilgilenmen gerekenler" className="mb-6">
      {groups.length === 0 ? <p className="px-4 py-3 text-[13px] text-muted-foreground">Bugün bekleyen iş yok</p> : null}
      <div className="divide-y divide-border">
        {groups.map((group) => (
          <section key={group.kind} aria-labelledby={`task-${group.kind}`} data-testid={`task-${group.kind}`}>
            <div className="flex min-h-11 items-center justify-between gap-3 px-4 md:min-h-9">
              <h3 id={`task-${group.kind}`} className="min-w-0 truncate text-xs font-semibold text-muted-foreground">
                {group.title}
                {/* Boşluk ekran okuyucu içindir: başlık ile sayı bitişik okunmasın */}
                {group.failed ? null : <> <span className="ml-1 text-foreground tabular-nums">{group.total}</span></>}
              </h3>
              <div className="flex shrink-0 items-center gap-4">
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-label={`${group.title}: ${link.label}`}
                    className="inline-flex min-h-11 items-center gap-1 rounded text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-7"
                  >
                    {link.label} <ArrowRight className="size-3" />
                  </Link>
                ))}
              </div>
            </div>
            {group.failed ? (
              <p className="px-4 pb-3 text-[13px] text-muted-foreground">Bu liste yüklenemedi. Sayfayı yenileyin.</p>
            ) : (
              <ul className="divide-y divide-border/50 border-t border-border/50">
                {group.rows.map((row) => (
                  <li key={row.key}>
                    {row.href ? (
                      <RowLink href={row.href} className={ROW}>
                        <RowBody row={row} />
                      </RowLink>
                    ) : (
                      <Row className={ROW}>
                        <RowBody row={row} />
                      </Row>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </SectionCard>
  );
}
