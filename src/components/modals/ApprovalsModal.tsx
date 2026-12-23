import {
  Ban,
  Bell,
  BellOff,
  Check,
  Clock,
  Eye,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react'
import { formatDateTime, formatRs } from '../../lib/format'
import type { Receipt, ShopSettings } from '../../types'

interface ApprovalsModalProps {
  open: boolean
  pendingReceipts: Receipt[]
  settings: ShopSettings
  soundEnabled: boolean
  onToggleSound: () => void
  onClose: () => void
  onApproveAndPrint: (receipt: Receipt) => void
  onApproveOnly: (receipt: Receipt) => void
  onReject: (receipt: Receipt) => void
  onPreview: (receipt: Receipt) => void
}

export function ApprovalsModal({
  open,
  pendingReceipts,
  settings,
  soundEnabled,
  onToggleSound,
  onClose,
  onApproveAndPrint,
  onApproveOnly,
  onReject,
  onPreview,
}: ApprovalsModalProps) {
  if (!open) return null

  const sorted = [...pendingReceipts].sort((a, b) => b.createdAt - a.createdAt)
  const targetLabel =
    settings.approvalPrintTarget === 'staff-phone'
      ? 'Staff phone auto-prints on LAN'
      : 'Prints directly from this Owner computer'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="approvals-title"
        className="animate-slide-up flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-3xl bg-[#F4F5F7] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 rounded-t-3xl border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="approvals-title" className="text-base font-extrabold text-slate-900">
                Owner Bill Approvals ({sorted.length})
              </h2>
              <p className="text-xs text-slate-500">{targetLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
              aria-label="Toggle approval alert sound"
              className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition ${
                soundEnabled
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              {soundEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound ON' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close approvals"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Check className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">All bills cleared!</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Jab koi staff member apne mobile se bill print ke liye bhejega to yahan live show
                hoga — aap approve karenge tabhi bill print hoga.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sorted.map((receipt) => {
                const dt = formatDateTime(receipt.createdAt)
                const pcs = receipt.items.reduce((s, i) => s + i.qty, 0)
                return (
                  <div
                    key={receipt.id}
                    className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm"
                  >
                    {/* Prominent Salesman Banner */}
                    <div className="flex items-center justify-between gap-2 bg-slate-900 px-4 py-2.5 text-white">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                          Requested By Salesman
                        </div>
                        <div className="truncate text-base font-extrabold tracking-tight">
                          {receipt.salesman}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs font-bold text-slate-200">
                          {receipt.invoiceNumber}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[10.5px] text-amber-300">
                          <Clock className="h-3 w-3" />
                          {dt.time}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      {/* Meta row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                            {receipt.paymentMethod}
                          </span>
                          <span className="text-slate-500">{pcs} pcs</span>
                          {receipt.customerName?.trim() && (
                            <span className="rounded-lg bg-teal-50 px-2 py-0.5 font-bold text-teal-800">
                              Customer: {receipt.customerName.trim()}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="tabular-nums text-lg font-extrabold text-slate-900">
                            {formatRs(receipt.total)}
                          </span>
                          {receipt.discount > 0 && (
                            <div className="tabular-nums text-[10.5px] font-bold text-amber-700">
                              Disc -{formatRs(receipt.discount)} (Sub {formatRs(receipt.subtotal)})
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Itemized mini list */}
                      <ul className="max-h-36 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-1">
                        {receipt.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 py-1.5 text-xs"
                          >
                            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
                              <span className="mr-1 font-bold text-slate-500">{item.qty}×</span>
                              {item.name}
                              {item.showWarranty && item.warranty?.trim() && (
                                <span className="ml-1.5 text-[10px] font-bold text-teal-700">
                                  [W: {item.warranty.trim()}]
                                </span>
                              )}
                            </span>
                            <span className="tabular-nums shrink-0 font-bold text-slate-900">
                              {item.price * item.qty > 0 ? formatRs(item.price * item.qty) : '—'}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {/* Actions */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.5fr_1fr]">
                        <button
                          type="button"
                          onClick={() => onApproveAndPrint(receipt)}
                          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98]"
                        >
                          <Printer className="h-4 w-4" />
                          {settings.approvalPrintTarget === 'staff-phone'
                            ? 'Approve (Auto-Print Staff)'
                            : 'Approve & Print'}
                        </button>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onApproveOnly(receipt)}
                            title="Approve without opening print dialog"
                            className="flex h-12 flex-col items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-[10px] font-bold text-teal-800 transition hover:bg-teal-100"
                          >
                            <Check className="h-4 w-4" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreview(receipt)}
                            title="View thermal receipt preview"
                            className="flex h-12 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white text-[10px] font-bold text-slate-700 transition hover:bg-slate-50"
                          >
                            <Eye className="h-4 w-4" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => onReject(receipt)}
                            title="Reject this bill"
                            className="flex h-12 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-[10px] font-bold text-rose-700 transition hover:bg-rose-100"
                          >
                            <Ban className="h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
