import { Clock, PauseCircle, Play, Trash2, User, X } from 'lucide-react'
import { formatDateTime, formatRs } from '../../lib/format'
import type { HeldBill } from '../../types'

interface HeldBillsModalProps {
  open: boolean
  heldBills: HeldBill[]
  onClose: () => void
  onResume: (bill: HeldBill) => void
  onDelete: (id: string) => void
}

export function HeldBillsModal({
  open,
  heldBills,
  onClose,
  onResume,
  onDelete,
}: HeldBillsModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="held-bills-title"
        className="animate-slide-up flex max-h-[86vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <PauseCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="held-bills-title" className="text-base font-bold text-slate-900">
                Held Bills ({heldBills.length})
              </h2>
              <p className="text-xs text-slate-500">Tap Resume to continue any parked bill</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close held bills"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {heldBills.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
              <PauseCircle className="mb-2.5 h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No held bills</p>
              <p className="mt-1 text-xs text-slate-500">
                Tap &quot;Hold Bill&quot; on the Register to park a customer&apos;s bill and serve someone else first.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {heldBills.map((bill) => {
                const dt = formatDateTime(bill.heldAt || Date.now())
                const items = Array.isArray(bill.items) ? bill.items : []
                const subtotal = Math.round(
                  items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.qty) || 1), 0),
                )
                const total =
                  bill.customTotal !== null && bill.customTotal !== undefined
                    ? Math.max(0, Number(bill.customTotal) || 0)
                    : subtotal
                const pcs = items.reduce((s, i) => s + (Number(i.qty) || 1), 0)
                const displayTitle = (bill.customerName || '').trim() || bill.label || 'Held Bill'
                return (
                  <li
                    key={bill.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {displayTitle}
                          </span>
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/70">
                            {pcs} pcs
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {dt.time}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {bill.salesman || 'Staff'}
                          </span>
                          <span className="tabular-nums font-bold text-slate-800">
                            {formatRs(total)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[10.5px] text-slate-400">
                          {items.length > 0
                            ? items.map((i) => i.name).join(', ')
                            : 'No items'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResume(bill)
                          onClose()
                        }}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 text-xs font-bold text-white transition hover:bg-teal-800 active:scale-[0.98]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Resume Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(bill.id)}
                        aria-label={`Delete held bill ${bill.label}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
