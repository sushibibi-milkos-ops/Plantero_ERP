'use client';

import { useMemo, useState } from 'react';
import { DataTable, type ColumnDef, type DataTableFilter } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { MoneyCell } from '@/components/money-cell';
import { formatDate } from '@/lib/format';
import { LeadDrawer } from './lead-drawer';
import type { LeadRow } from '../queries';

type LeadStage = { id: string; code: string; name: string; isLost: boolean };

const FOLLOW_UP: Record<LeadRow['followUp'], { label: string; tone: 'danger' | 'warning' | 'info' | 'muted' }> = {
  overdue: { label: 'Gecikti', tone: 'danger' },
  today: { label: 'Bugün', tone: 'warning' },
  planned: { label: 'Planlı', tone: 'info' },
  closed: { label: 'Kapandı', tone: 'muted' },
  none: { label: 'Tarih yok', tone: 'muted' },
};

export function LeadsView({ rows, stages }: { rows: LeadRow[]; stages: LeadStage[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  const columns = useMemo<ColumnDef<LeadRow, unknown>[]>(
    () => [
      { id: 'company', accessorFn: (r) => r.company, header: 'Firma', meta: { mobile: 'title' } },
      { id: 'contactName', accessorFn: (r) => r.contactName ?? '', header: 'Yetkili', meta: { mobile: 'subtitle' }, cell: ({ row }) => row.original.contactName ?? '—' },
      { id: 'city', accessorFn: (r) => r.city ?? '', header: 'Şehir', meta: { width: 100, mobile: 'hidden' }, cell: ({ row }) => row.original.city ?? '—' },
      { id: 'businessType', accessorFn: (r) => r.businessType ?? '', header: 'İş türü', meta: { width: 150, mobile: 'hidden' }, cell: ({ row }) => row.original.businessType ?? '—' },
      {
        id: 'stage', accessorFn: (r) => r.stageName, header: 'Aşama', meta: { width: 150, mobile: 'badge' },
        cell: ({ row }) => <StatusBadge status={row.original.stageCode} label={row.original.stageName} tone={row.original.stageCode === 'ld_won' ? 'success' : row.original.stageCode === 'ld_lost' ? 'danger' : 'info'} />,
      },
      {
        id: 'followUp', accessorFn: (r) => FOLLOW_UP[r.followUp].label, header: 'Takip', meta: { width: 100, mobile: 'hidden' },
        cell: ({ row }) => { const f = FOLLOW_UP[row.original.followUp]; return <StatusBadge status={row.original.followUp} label={f.label} tone={f.tone} />; },
      },
      { id: 'nextDate', accessorFn: (r) => r.nextDate ?? '', header: 'Takip tarihi', meta: { width: 110, mobile: 'meta' }, cell: ({ row }) => (row.original.nextDate ? formatDate(row.original.nextDate) : '—') },
      { id: 'nextStep', accessorFn: (r) => r.nextStep ?? '', header: 'Sonraki adım', meta: { flex: true, mobile: 'hidden', className: 'max-w-[320px] truncate' }, cell: ({ row }) => <span title={row.original.nextStep ?? ''}>{row.original.nextStep ?? '—'}</span> },
      { id: 'lastContact', accessorFn: (r) => r.lastContact ?? '', header: 'Son temas', meta: { width: 100, mobile: 'hidden' }, cell: ({ row }) => (row.original.lastContact ? formatDate(row.original.lastContact) : '—') },
      { id: 'monthlyValue', accessorFn: (r) => r.monthlyValue, header: 'Aylık değer', meta: { align: 'right', width: 110, mobile: 'hidden' }, cell: ({ row }) => (Number(row.original.monthlyValue) > 0 ? <MoneyCell value={row.original.monthlyValue} currency="TRY" digits={0} /> : <span className="text-muted-foreground/50">—</span>) },
    ],
    [],
  );

  const filters: DataTableFilter[] = [
    { columnId: 'stage', title: 'Aşama', options: stages.map((s) => ({ value: s.name, label: s.name })) },
    { columnId: 'followUp', title: 'Takip', options: Object.values(FOLLOW_UP).map((f) => ({ value: f.label, label: f.label })) },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        onRowClick={(r) => setOpenId(r.id)}
        searchPlaceholder="Firma, yetkili, telefon ara…"
        filters={filters}
        emptyTitle="Henüz lead yok"
      />
      <LeadDrawer id={openId} stages={stages} onClose={() => setOpenId(null)} />
    </>
  );
}
