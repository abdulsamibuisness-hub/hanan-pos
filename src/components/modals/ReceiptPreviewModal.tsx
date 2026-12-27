import { CheckCircle2, Copy, Download, MessageCircle, Pencil, Printer, Share2, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { buildEscPosReceipt, downloadEscPosFile } from '../../lib/escpos'
import { ACCOUNT_CHANNELS } from '../../lib/financeHelpers'
import { formatDateTime, formatRs, generateId, sanitizeNumberInput } from '../../lib/format'
import { openWhatsAppShareText } from '../../lib/receiptExport'
import type { AccountChannel, PaymentEntry, PaymentMethod, Receipt, ShopSettings } from '../../types'
import { StatusBadge } from '../StatusBadge'
import { ThermalReceipt } from '../ThermalReceipt'

interface ReceiptPreviewModalProps {
  receipt: Receipt | null
  settings: ShopSettings
  isOwner?: boolean
  onClose: () => void
  onReprint: (receipt: Receipt) => void
  onApproveAndPrint?: (receipt: Receipt) => void
  onEdit?: (receipt: Receipt) => void
  onCopyBill?: (receipt: Receipt) => void
  onSettleBalance?: (receipt: Receipt, method: PaymentMethod, splitEntries?: PaymentEntry[]) => void
  onReshare: (receipt: Receipt, node: HTMLElement | null) => void
  onDelete?: (id: string) => void
}

export function ReceiptPreviewModal({
  receipt,
  settings,
  isOwner = false,
  onClose,
  onReprint,
  onApproveAndPrint,
  onEdit,
  onCopyBill,
  onSettleBalance,
  onReshare,
  onDelete,
}: ReceiptPreviewModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null)
  const [splitCash, setSplitCash] = useState('')
  const [splitAccAmt, setSplitAccAmt] = useState('')
  const [splitChannel, setSplitChannel] = useState<AccountChannel>('jazzcash')
  const [splitTrxId, setSplitTrxId] = useState('')
  const [showSplit, setShowSplit] = useState(false)

  if (!receipt) return null
  const dt = formatDateTime(receipt.createdAt)
  const isPending = receipt.status === 'Pending Approval'
  const balanceDue = Math.max(0, receipt.remainingBalance ?? 0)

  const handleDownloadEscPos = () => {
    const bytes = buildEscPosReceipt(receipt, settings)
    downloadEscPosFile(bytes, `${receipt.invoiceNumber}.bin`)
  }

  const handleSplitSettle = () => {
    if (!onSettleBalance) return
    const now = Date.now()
    const cAmt = Math.max(0, Math.round(sanitizeNumberInput(splitCash)))
    const aAmt = Math.max(0, Math.round(sanitizeNumberInput(splitAccAmt)))
    if (cAmt + aAmt <= 0) return
    const entries: PaymentEntry[] = []
    if (cAmt > 0) {
      entries.push({ id: generateId('pay'), source: 'cash', amount: cAmt, at: now, note: 'Settlement' })
    }
    if (aAmt > 0) {
      entries.push({
        id: generateId('pay'),
        source: splitChannel,
        amount: aAmt,
        trxId: splitTrxId.trim() || undefined,
        at: now,
        note: 'Settlement',
      })
    }
    onSettleBalance(receipt, aAmt >= cAmt && aAmt > 0 ? 'Transfer' : 'Cash', entries)
    setSplitCash('')
    setSplitAccAmt('')
    setSplitTrxId('')
    setShowSplit(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rcp-preview-title"
        className="animate-slide-up flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-[#F4F5F7] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between rounded-t-3xl border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 id="rcp-preview-title" className="text-sm font-bold text-slate-900">
                {receipt.invoiceNumber}
              </h2>
              <StatusBadge status={receipt.status} />
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {dt.full} • {receipt.salesman}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <ThermalReceipt
            ref={receiptRef}
            id="printable-thermal-receipt"
            receipt={receipt}
            settings={settings}
          />
        </div>

        <div className="space-y-2 rounded-b-3xl border-t border-slate-200 bg-white p-4 pb-safe">
          {balanceDue > 0 && onSettleBalance && (
            <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-950">
                <span>Baqi Wasool Karein (Biyana Due)</span>
                <span className="tabular-nums text-sm">{formatRs(balanceDue)}</span>
              </div>
              {showSplit ? (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min="0"
                      placeholder="Cash (Upar Galla)"
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="h-9 rounded-lg border border-amber-200 bg-white px-2 text-xs font-bold"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Digital Amount"
                      value={splitAccAmt}
                      onChange={(e) => setSplitAccAmt(e.target.value)}
                      className="h-9 rounded-lg border border-amber-200 bg-white px-2 text-xs font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={splitChannel}
                      onChange={(e) => setSplitChannel(e.target.value as AccountChannel)}
                      className="h-9 rounded-lg border border-amber-200 bg-white px-2 text-xs font-bold"
                    >
                      {ACCOUNT_CHANNELS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Trx ID (optional)"
                      value={splitTrxId}
                      onChange={(e) => setSplitTrxId(e.target.value)}
                      className="h-9 rounded-lg border border-amber-200 bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSplit(false)}
                      className="h-8 flex-1 rounded-lg border border-amber-300 bg-white text-[11px] font-bold text-amber-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSplitSettle}
                      className="h-8 flex-[1.5] rounded-lg bg-[#146356] text-[11px] font-extrabold text-white"
                    >
                      Save Payment
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSettleBalance(receipt, 'Cash', [
                        { id: generateId('pay'), source: 'cash', amount: balanceDue, at: Date.now(), note: 'Settlement' },
                      ])
                      onClose()
                    }}
                    className="flex h-9 items-center justify-center gap-1 rounded-xl bg-emerald-600 text-[10.5px] font-extrabold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSettleBalance(receipt, 'Transfer', [
                        { id: generateId('pay'), source: 'bank', amount: balanceDue, at: Date.now(), note: 'Settlement' },
                      ])
                      onClose()
                    }}
                    className="flex h-9 items-center justify-center gap-1 rounded-xl bg-sky-600 text-[10.5px] font-extrabold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Bank
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitCash('')
                      setSplitAccAmt(String(balanceDue))
                      setShowSplit(true)
                    }}
                    className="h-9 rounded-xl border border-amber-400 bg-white text-[10.5px] font-extrabold text-amber-950"
                  >
                    Split / Jazz
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {isPending && isOwner && onApproveAndPrint ? (
              <button
                type="button"
                onClick={() => {
                  onApproveAndPrint(receipt)
                  onClose()
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white transition hover:bg-emerald-700 active:scale-[0.98]"
              >
                <Printer className="h-4 w-4" />
                Approve &amp; Print
              </button>
            ) : isPending && !isOwner ? (
              <button
                type="button"
                disabled
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-amber-100 text-xs font-bold text-amber-800"
              >
                Waiting for Owner
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onReprint(receipt)}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-[0.98]"
              >
                <Printer className="h-4 w-4" />
                Reprint (LAN)
              </button>
            )}
            <button
              type="button"
              onClick={() => onReshare(receipt, receiptRef.current)}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white transition hover:bg-teal-800 active:scale-[0.98]"
            >
              <Share2 className="h-4 w-4" />
              Re-share
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onCopyBill && (
              <button
                type="button"
                onClick={() => {
                  onCopyBill(receipt)
                  onClose()
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C5DDD4] bg-[#E2EFEA] px-3 text-xs font-extrabold text-[#146356] transition hover:bg-[#cfe5dc]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Bill
              </button>
            )}
            {isOwner && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onEdit(receipt)
                  onClose()
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-extrabold text-amber-950 transition hover:bg-amber-100"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Sale
              </button>
            )}
            <button
              type="button"
              onClick={() => openWhatsAppShareText(receipt, settings)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleDownloadEscPos}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              aria-label="Download ESC/POS binary"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              .bin
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(receipt.id)
                  onClose()
                }}
                aria-label="Delete receipt"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
