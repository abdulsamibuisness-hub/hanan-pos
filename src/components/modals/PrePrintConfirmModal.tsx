import { Check, Phone, Printer, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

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
  const modalRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const confirmArmedRef = useRef(false)
  const enterNeedsReleaseRef = useRef(false)

  useEffect(() => {
    if (!open) {
      confirmArmedRef.current = false
      enterNeedsReleaseRef.current = false
      return
    }
    const idx = safeList.findIndex(
      (s) => s.trim().toLowerCase() === (selectedSalesman || '').trim().toLowerCase(),
    )
    setActiveIndex(idx >= 0 ? idx : 0)
    setNameDraft(customerName)
    setPhoneDraft(customerPhone)

    // Blur whatever input/button opened the modal (e.g. Cash Received) so keys don't leak behind it
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    // Block the same Enter press that opened this modal from instantly triggering print
    confirmArmedRef.current = false
    enterNeedsReleaseRef.current = true
    const timer = window.setTimeout(() => {
      confirmArmedRef.current = true
      enterNeedsReleaseRef.current = false
    }, 320)
    window.requestAnimationFrame(() => modalRef.current?.focus())

    return () => window.clearTimeout(timer)
  }, [open, selectedSalesman, customerName, customerPhone, salesmen.length])

  // Always keep the keyboard-highlighted salesman fully visible inside the list
  useEffect(() => {
    if (!open) return
    const el = itemRefs.current[activeIndex]
    if (el) {
      el.scrollIntoView({ block: 'nearest' })
    }
  }, [open, activeIndex, safeList.length])

  useEffect(() => {
    if (!open) return
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        enterNeedsReleaseRef.current = false
        confirmArmedRef.current = true
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        e.stopPropagation()
        confirmArmedRef.current = true
        enterNeedsReleaseRef.current = false
        setActiveIndex((prev) => (prev + 1) % safeList.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        e.stopPropagation()
        confirmArmedRef.current = true
        enterNeedsReleaseRef.current = false
        setActiveIndex((prev) => (prev - 1 + safeList.length) % safeList.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        // Ignore held/repeated Enter or the exact Enter keypress that opened this modal
        if (e.repeat || !confirmArmedRef.current || enterNeedsReleaseRef.current) return
        const chosen = safeList[activeIndex] || safeList[0] || 'Staff'
        onConfirm({
          salesman: chosen,
          customerName: nameDraft.trim(),
          customerPhone: phoneDraft.trim(),
        })
      } else if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [open, activeIndex, safeList, nameDraft, phoneDraft, onConfirm, onCancel])

  if (!open) return null

  const activeName = safeList[activeIndex] || safeList[0] || 'Staff'

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900">
                {requiresApproval ? 'Salesman Select — Send to Approve' : 'Salesman Select & Print'}
              </h3>
              <span className="tabular-nums shrink-0 rounded-full bg-[#E2EFEA] px-2 py-0.5 text-[10.5px] font-extrabold text-[#146356]">
                {activeIndex + 1}/{safeList.length}
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              Keyboard: <strong>↑ / ↓</strong> se salesman chunein, <strong>Enter</strong> se print!
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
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
        <div className="max-h-[48vh] space-y-1 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-2 sm:max-h-80">
          {safeList.map((name, idx) => {
            const active = idx === activeIndex
            return (
              <button
                key={name}
                ref={(el) => {
                  itemRefs.current[idx] = el
                }}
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
                className={`flex w-full scroll-my-2 items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-extrabold transition ${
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

        {/* Always-visible currently selected salesman indicator */}
        <div className="flex items-center justify-between rounded-xl bg-[#E2EFEA]/85 px-3 py-1.5 text-xs font-bold text-[#146356]">
          <span className="text-[11px] font-semibold opacity-80">Selected:</span>
          <span className="truncate font-extrabold">{activeName}</span>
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
                salesman: activeName,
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
