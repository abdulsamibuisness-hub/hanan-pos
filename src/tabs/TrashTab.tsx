import { RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs } from '../lib/format'
import type { CatalogItem, Receipt } from '../types'

interface TrashTabProps {
  receipts: Receipt[]
  catalog: CatalogItem[]
  onRestoreReceipt: (id: string) => void
  onRestoreItem: (id: string) => void
}

export function TrashTab({
  receipts,
  catalog,
  onRestoreReceipt,
  onRestoreItem,
}: TrashTabProps) {
  const [section, setSection] = useState<'receipts' | 'items'>('receipts')

  const deletedReceipts = useMemo(
    () => receipts.filter((r) => Boolean(r.deletedAt)).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0)),
    [receipts],
  )
  const deletedItems = useMemo(
    () => catalog.filter((i) => Boolean(i.deletedAt)).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0)),
    [catalog],
  )

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Cancelled / Trash (Soft Delete)
        </h2>
        <p className="text-xs text-slate-500">
          Deleted bills &amp; products stay safe here — tap Restore anytime
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSection('receipts')}
          className={`h-10 rounded-2xl text-xs font-bold ${
            section === 'receipts' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          Cancelled Bills ({deletedReceipts.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('items')}
          className={`h-10 rounded-2xl text-xs font-bold ${
            section === 'items' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          Deleted Products ({deletedItems.length})
        </button>
      </div>

      {section === 'receipts' ? (
        deletedReceipts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            <Trash2 className="mx-auto mb-2 h-7 w-7 text-slate-300" />
            Trash is empty — no cancelled bills.
          </div>
        ) : (
          <div className="space-y-2">
            {deletedReceipts.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {r.invoiceNumber} • {formatRs(r.total)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {r.salesman} • Deleted {formatDateTime(r.deletedAt || r.createdAt).full}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreReceipt(r.id)}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        )
      ) : deletedItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          <Trash2 className="mx-auto mb-2 h-7 w-7 text-slate-300" />
          No deleted products.
        </div>
      ) : (
        <div className="space-y-2">
          {deletedItems.map((i) => (
            <div
              key={i.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-slate-900">{i.name}</div>
                <div className="text-[11px] text-slate-500">
                  {i.barcode || i.sku} • {formatRs(i.price)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRestoreItem(i.id)}
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
