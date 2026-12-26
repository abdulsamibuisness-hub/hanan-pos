import {
  Ban,
  Bell,
  BellOff,
  Check,
  CheckSquare,
  Clock,
  Eye,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { formatDateTime, formatRs } from '../../lib/format'
import { printTallySlipHtml } from '../../lib/whatsappSummary'
import type { Receipt, ShopSettings } from '../../types'

interface ApprovalsModalProps {
  open: boolean
  pendingReceipts: Receipt[]
  settings: ShopSettings
  soundEnabled: boolean
  actingOwnerName?: string
  onToggleSound: () => void
  onClose: () => void
  onTallyReceipt?: (receipt: Receipt) => void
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
  actingOwnerName = 'Owner',
  onToggleSound,
  onClose,
  onTallyReceipt,
  onApproveAndPrint,
  onApproveOnly,
  onReject,
  onPreview,
}: ApprovalsModalProps) {
  const [tallyReceipt, setTallyReceipt] = useState<Receipt | null>(null)
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({})

  if (!open) return null

  const sorted = [...pendingReceipts].sort((a, b) => b.createdAt - a.createdAt)
  const targetLabel =
    settings.approvalPrintTarget === 'staff-phone'
      ? 'Staff phone auto-prints on LAN'
      : 'Prints directly from this Owner computer'

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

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
                Owner Pending Bills — Tally &amp; Approve ({sorted.length})
              </h2>
              <p className="text-xs text-slate-500">{targetLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
              className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition ${
                soundEnabled
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              {soundEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close approvals"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tallyReceipt ? (
            <div className="space-y-3 rounded-3xl border border-sky-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-sky-800">
                    Tally Checklist (Not Final Bill)
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900">
                    {tallyReceipt.salesman} — {tallyReceipt.customerName || 'Walk-in'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTallyReceipt(null)}
                  className="text-xs font-bold text-slate-500 underline"
                >
                  Back
                </button>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/70">
                {tallyReceipt.items.map((item) => {
                  const key = `${tallyReceipt.id}_${item.id}`
                  const checked = Boolean(checkedIds[key])
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(key)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs hover:bg-white"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded border ${
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className={`font-bold ${checked ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                          {item.name}
                        </span>
                      </div>
                      <span className="tabular-nums font-extrabold text-slate-700">× {item.qty}</span>
                    </button>
                  )
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    printTallySlipHtml(tallyReceipt, settings.shortName, actingOwnerName)
                    onTallyReceipt?.(tallyReceipt)
                  }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-sky-600 text-xs font-extrabold text-white"
                >
                  <Printer className="h-4 w-4" />
                  Print TALLY SLIP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTallyReceipt?.(tallyReceipt)
                    setTallyReceipt(null)
                  }}
                  className="h-11 rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
                >
                  Mark Tallied
                </button>
              </div>
            </div>
          ) : sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Check className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">All bills cleared!</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Pending bills appear here — Tally optionally, then Approve with Owner PIN.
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
                    <div className="flex items-center justify-between gap-2 bg-slate-900 px-4 py-2.5 text-white">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                          Requested By Salesman
                        </div>
                        <div className="truncate text-base font-extrabold">{receipt.salesman}</div>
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
                      {receipt.talliedBy && (
                        <div className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-800">
                          <CheckSquare className="h-3 w-3" />
                          Tallied by {receipt.talliedBy}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                            {receipt.paymentMethod}
                          </span>
                          <span className="text-slate-500">{pcs} pcs</span>
                          {receipt.customerName?.trim() && (
                            <span className="rounded-lg bg-teal-50 px-2 py-0.5 font-bold text-teal-800">
                              {receipt.customerName.trim()}
                            </span>
                          )}
                          {(receipt.scrapCredit ?? 0) > 0 && (
                            <span className="rounded-lg bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
                              Scrap -{formatRs(receipt.scrapCredit || 0)}
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums text-lg font-extrabold text-slate-900">
                          {formatRs(receipt.total)}
                        </span>
                      </div>

                      {/* 2-Button Tally + Approve Flow */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTallyReceipt(receipt)}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-sky-300 bg-sky-50 text-xs font-extrabold text-sky-900 hover:bg-sky-100"
                        >
                          <CheckSquare className="h-4 w-4" />
                          Tally (Checklist)
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveAndPrint(receipt)}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-700"
                        >
                          <Printer className="h-4 w-4" />
                          Approve &amp; Print (PIN)
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onApproveOnly(receipt)}
                          className="flex h-9 items-center justify-center gap-1 rounded-xl border border-teal-200 bg-teal-50 text-[10.5px] font-bold text-teal-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve Only
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreview(receipt)}
                          className="flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-[10.5px] font-bold text-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => onReject(receipt)}
                          className="flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 text-[10.5px] font-bold text-rose-700"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Reject
                        </button>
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
