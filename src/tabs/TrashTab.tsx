import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs } from '../lib/format'
import type { CatalogItem, Receipt } from '../types'

interface TrashTabProps {
  receipts: Receipt[]
  catalog: CatalogItem[]
  onRestoreReceipt: (id: string) => void
  onRestoreItem: (id: string) => void
  onPermanentDeleteReceipt?: (id: string) => void
  onPermanentDeleteItem?: (id: string) => void
  onEmptyTrashReceipts?: () => void
  onEmptyTrashItems?: () => void
}

type ConfirmTarget =
  | { kind: 'receipt'; id: string; label: string }
  | { kind: 'item'; id: string; label: string }
  | { kind: 'empty_receipts'; count: number }
  | { kind: 'empty_items'; count: number }

export function TrashTab({
  receipts,
  catalog,
  onRestoreReceipt,
  onRestoreItem,
  onPermanentDeleteReceipt,
  onPermanentDeleteItem,
  onEmptyTrashReceipts,
  onEmptyTrashItems,
}: TrashTabProps) {
  const [section, setSection] = useState<'receipts' | 'items'>('receipts')
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)

  const deletedReceipts = useMemo(
    () =>
      receipts
        .filter((r) => Boolean(r.deletedAt))
        .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0)),
    [receipts],
  )
  const deletedItems = useMemo(
    () =>
      catalog
        .filter((i) => Boolean(i.deletedAt))
        .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0)),
    [catalog],
  )

  const handleConfirmDelete = () => {
    if (!confirmTarget) return
    const target = confirmTarget
    setConfirmTarget(null)
    if (target.kind === 'receipt') onPermanentDeleteReceipt?.(target.id)
    else if (target.kind === 'item') onPermanentDeleteItem?.(target.id)
    else if (target.kind === 'empty_receipts') onEmptyTrashReceipts?.()
    else if (target.kind === 'empty_items') onEmptyTrashItems?.()
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Cancelled / Trash (Soft Delete)
          </h2>
          <p className="text-xs text-slate-500">
            Restore karein ya hamesha ke liye Permanent Remove karein
          </p>
        </div>
        {section === 'receipts' && deletedReceipts.length > 0 && onEmptyTrashReceipts && (
          <button
            type="button"
            onClick={() =>
              setConfirmTarget({ kind: 'empty_receipts', count: deletedReceipts.length })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Empty Bills Trash
          </button>
        )}
        {section === 'items' && deletedItems.length > 0 && onEmptyTrashItems && (
          <button
            type="button"
            onClick={() =>
              setConfirmTarget({ kind: 'empty_items', count: deletedItems.length })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Empty Products Trash
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSection('receipts')}
          className={`h-10 rounded-2xl text-xs font-bold ${
            section === 'receipts'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          Cancelled Bills ({deletedReceipts.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('items')}
          className={`h-10 rounded-2xl text-xs font-bold ${
            section === 'items'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-600'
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
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {r.invoiceNumber} • {formatRs(r.total)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {r.salesman} • Deleted {formatDateTime(r.deletedAt || r.createdAt).full}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRestoreReceipt(r.id)}
                    className="flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  {onPermanentDeleteReceipt && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmTarget({
                          kind: 'receipt',
                          id: r.id,
                          label: `${r.invoiceNumber} (${formatRs(r.total)})`,
                        })
                      }
                      className="flex h-9 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Permanent
                    </button>
                  )}
                </div>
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
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-slate-900">{i.name}</div>
                <div className="text-[11px] text-slate-500">
                  {i.barcode || i.sku} • {formatRs(i.price)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onRestoreItem(i.id)}
                  className="flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
                {onPermanentDeleteItem && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmTarget({
                        kind: 'item',
                        id: i.id,
                        label: i.name,
                      })
                    }
                    className="flex h-9 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Permanent
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {confirmTarget && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setConfirmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">
                  Permanent Remove Karein?
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  {confirmTarget.kind === 'receipt'
                    ? `Bill ${confirmTarget.label} hamesha ke liye delete ho jayega.`
                    : confirmTarget.kind === 'item'
                      ? `Product "${confirmTarget.label}" (aur iski photo) hamesha ke liye delete ho jayega.`
                      : confirmTarget.kind === 'empty_receipts'
                        ? `Saare ${confirmTarget.count} cancelled bills hamesha ke liye delete ho jayenge.`
                        : `Saare ${confirmTarget.count} deleted products hamesha ke liye delete ho jayenge.`}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] font-bold text-rose-800">
              Ye action wapas Restore nahi ho sakta!
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="h-11 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-11 rounded-2xl bg-rose-600 text-xs font-extrabold text-white hover:bg-rose-700"
              >
                Permanent Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
