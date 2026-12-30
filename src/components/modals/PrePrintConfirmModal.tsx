import { Check, Phone, Printer, User, X } from 'lucide-react'
import { useEffect, useState } from 'react'

interface PrePrintConfirmModalProps {
  open: boolean
  salesmen: string[]
  selectedSalesman: string
  customerName: string
  customerPhone: string
  requiresApproval?: boolean
  onCancel: () => void
  onConfirm: (data: {
    salesman: string
    customerName: string
    customerPhone: string
  }) => void
}

export function PrePrintConfirmModal({
  open,
  salesmen,
  selectedSalesman,
  customerName,
  customerPhone,
  requiresApproval = false,
  onCancel,
  onConfirm,
}: PrePrintConfirmModalProps) {
  const safeList = salesmen.length > 0 ? salesmen : [selectedSalesman || 'Staff']
  const [activeIndex, setActiveIndex] = useState(0)
  const [nameDraft, setNameDraft] = useState(customerName)
  const [phoneDraft, setPhoneDraft] = useState(customerPhone)

  useEffect(() => {
    if (!open) return
    const idx = safeList.findIndex(
      (s) => s.trim().toLowerCase() === (selectedSalesman || '').trim().toLowerCase(),
    )
    setActiveIndex(idx >= 0 ? idx : 0)
    setNameDraft(customerName)
    setPhoneDraft(customerPhone)
  }, [open, selectedSalesman, customerName, customerPhone, salesmen.length])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((prev) => (prev + 1) % safeList.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((prev) => (prev - 1 + safeList.length) % safeList.length)
      } else if (e.key === 'Enter') {
        // Allow Enter from anywhere inside modal to immediately confirm & print
        e.preventDefault()
        const chosen = safeList[activeIndex] || safeList[0] || 'Staff'
        onConfirm({
          salesman: chosen,
          customerName: nameDraft.trim(),
          customerPhone: phoneDraft.trim(),
        })
      } else if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, activeIndex, safeList, nameDraft, phoneDraft, onConfirm, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-3.5 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {requiresApproval ? 'Salesman Select — Send to Approve' : 'Salesman Select & Print'}
            </h3>
            <p className="text-[11px] font-medium text-slate-500">
              Keyboard: <strong>↑ / ↓</strong> se salesman chunein, <strong>Enter</strong> se foran print!
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Optional Customer Name & Phone right before print */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 focus-within:border-[#146356] focus-within:bg-white">
            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Customer (opt)"
              className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
            />
          </div>
          <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 focus-within:border-[#146356] focus-within:bg-white">
            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="tel"
              inputMode="tel"
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
              placeholder="Phone 03xx (opt)"
              className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Salesman Keyboard List */}
        <div className="max-h-60 space-y-1 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-2">
          {safeList.map((name, idx) => {
            const active = idx === activeIndex
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setActiveIndex(idx)
                  onConfirm({
                    salesman: name,
                    customerName: nameDraft.trim(),
                    customerPhone: phoneDraft.trim(),
                  })
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-extrabold transition ${
                  active
                    ? 'bg-[#146356] text-white shadow-sm'
                    : 'bg-white text-slate-800 hover:bg-emerald-50'
                }`}
              >
                <span className="truncate">{name}</span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            )
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            Cancel (Esc)
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm({
                salesman: safeList[activeIndex] || safeList[0] || 'Staff',
                customerName: nameDraft.trim(),
                customerPhone: phoneDraft.trim(),
              })
            }
            className="flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            <Printer className="h-4 w-4" />
            {requiresApproval ? 'Send to Approve (Enter)' : 'Print Now (Enter)'}
          </button>
        </div>
      </div>
    </div>
  )
}
