import { ChevronLeft, ChevronRight, Phone, Printer, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { validateUdhaarCustomer } from '../../lib/format'

interface PrePrintConfirmModalProps {
  open: boolean
  salesmen: string[]
  selectedSalesman: string
  customerName: string
  customerPhone: string
  requiresApproval?: boolean
  requireCustomerInfo?: boolean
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
  requireCustomerInfo = false,
  onCancel,
  onConfirm,
}: PrePrintConfirmModalProps) {
  const safeList = salesmen.length > 0 ? salesmen : [selectedSalesman || 'Staff']
  const [activeIndex, setActiveIndex] = useState(0)
  const [nameDraft, setNameDraft] = useState(customerName)
  const [phoneDraft, setPhoneDraft] = useState(customerPhone)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const modalRef = useRef<HTMLDivElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const phoneInputRef = useRef<HTMLInputElement | null>(null)
  const confirmArmedRef = useRef(false)
  const enterNeedsReleaseRef = useRef(false)

  const stepPrev = () => {
    confirmArmedRef.current = true
    enterNeedsReleaseRef.current = false
    setActiveIndex((prev) => (prev - 1 + safeList.length) % safeList.length)
  }

  const stepNext = () => {
    confirmArmedRef.current = true
    enterNeedsReleaseRef.current = false
    setActiveIndex((prev) => (prev + 1) % safeList.length)
  }

  const tryConfirm = (chosenName: string) => {
    if (requireCustomerInfo) {
      const check = validateUdhaarCustomer(nameDraft, phoneDraft)
      if (!check.ok) {
        setValidationError(check.message)
        setShowMissing(true)
        if (check.missingName) {
          nameInputRef.current?.focus()
        } else if (check.missingPhone) {
          phoneInputRef.current?.focus()
        }
        return
      }
    }
    setValidationError(null)
    setShowMissing(false)
    onConfirm({
      salesman: chosenName,
      customerName: nameDraft.trim(),
      customerPhone: phoneDraft.trim(),
    })
  }

  useEffect(() => {
    if (!open) {
      confirmArmedRef.current = false
      enterNeedsReleaseRef.current = false
      setValidationError(null)
      setShowMissing(false)
      return
    }
    const idx = safeList.findIndex(
      (s) => s.trim().toLowerCase() === (selectedSalesman || '').trim().toLowerCase(),
    )
    setActiveIndex(idx >= 0 ? idx : 0)
    setNameDraft(customerName)
    setPhoneDraft(customerPhone)
    setValidationError(null)
    setShowMissing(false)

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
    window.requestAnimationFrame(() => {
      if (requireCustomerInfo) {
        const check = validateUdhaarCustomer(customerName, customerPhone)
        if (check.missingName) {
          nameInputRef.current?.focus()
          return
        }
        if (check.missingPhone) {
          phoneInputRef.current?.focus()
          return
        }
      }
      modalRef.current?.focus()
    })

    return () => window.clearTimeout(timer)
  }, [open, selectedSalesman, customerName, customerPhone, salesmen.length, requireCustomerInfo])

  useEffect(() => {
    if (!open) return
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        enterNeedsReleaseRef.current = false
        confirmArmedRef.current = true
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        if (
          e.key === 'ArrowRight' &&
          (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
        ) {
          return
        }
        e.preventDefault()
        e.stopPropagation()
        stepNext()
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        if (
          e.key === 'ArrowLeft' &&
          (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
        ) {
          return
        }
        e.preventDefault()
        e.stopPropagation()
        stepPrev()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        // Ignore held/repeated Enter or the exact Enter keypress that opened this modal
        if (e.repeat || !confirmArmedRef.current || enterNeedsReleaseRef.current) return
        const chosen = safeList[activeIndex] || safeList[0] || 'Staff'
        tryConfirm(chosen)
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
  }, [open, activeIndex, safeList, nameDraft, phoneDraft, requireCustomerInfo, onConfirm, onCancel])

  if (!open) return null

  const activeName = safeList[activeIndex] || safeList[0] || 'Staff'
  const liveCheck = requireCustomerInfo ? validateUdhaarCustomer(nameDraft, phoneDraft) : null
  const nameInvalid = Boolean(requireCustomerInfo && showMissing && liveCheck?.missingName)
  const phoneInvalid = Boolean(requireCustomerInfo && showMissing && liveCheck?.missingPhone)

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm space-y-3.5 rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-slate-900">
              {requiresApproval ? 'Salesman Select — Send to Approve' : 'Salesman Select & Print'}
            </h3>
            <p className="text-[11px] font-medium text-slate-500">
              <strong>↑ / ↓</strong> se naam badlein, <strong>Enter</strong> se print!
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

        {/* Single-Slot Salesman Switcher */}
        <div
          onWheel={(e) => {
            if (safeList.length <= 1) return
            if (e.deltaY > 0) stepNext()
            else if (e.deltaY < 0) stepPrev()
          }}
          className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#146356] bg-[#E2EFEA]/70 p-2 shadow-inner"
        >
          <button
            type="button"
            onClick={stepPrev}
            aria-label="Previous salesman"
            disabled={safeList.length <= 1}
            className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#146356] shadow-xs transition hover:bg-[#146356] hover:text-white active:scale-95 disabled:opacity-40"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 px-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#146356]/80">
              Salesman ({activeIndex + 1}/{safeList.length})
            </div>
            <div className="truncate text-xl font-black tracking-tight text-[#0F2E27]">
              {activeName}
            </div>
          </div>
          <button
            type="button"
            onClick={stepNext}
            aria-label="Next salesman"
            disabled={safeList.length <= 1}
            className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#146356] shadow-xs transition hover:bg-[#146356] hover:text-white active:scale-95 disabled:opacity-40"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {requireCustomerInfo && (
          <div
            className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${
              validationError
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {validationError ||
              'Udhaar / Baqi bill: Customer ka Naam * aur Phone Number * zaroori hai'}
          </div>
        )}

        {/* Customer Name & Phone right before print (compulsory for Udhaar / Baqi bills) */}
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-2.5 focus-within:bg-white ${
              nameInvalid
                ? 'border-rose-500 bg-rose-50/70 focus-within:border-rose-600'
                : requireCustomerInfo
                  ? 'border-amber-400 bg-amber-50/60 focus-within:border-amber-600'
                  : 'border-slate-200 bg-slate-50 focus-within:border-[#146356]'
            }`}
          >
            <User
              className={`h-3.5 w-3.5 shrink-0 ${
                nameInvalid
                  ? 'text-rose-500'
                  : requireCustomerInfo
                    ? 'text-amber-700'
                    : 'text-slate-400'
              }`}
            />
            <input
              ref={nameInputRef}
              type="text"
              required={requireCustomerInfo}
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value)
                if (validationError) setValidationError(null)
              }}
              placeholder={requireCustomerInfo ? 'Customer Name *' : 'Customer (opt)'}
              className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
            />
          </div>
          <div
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-2.5 focus-within:bg-white ${
              phoneInvalid
                ? 'border-rose-500 bg-rose-50/70 focus-within:border-rose-600'
                : requireCustomerInfo
                  ? 'border-amber-400 bg-amber-50/60 focus-within:border-amber-600'
                  : 'border-slate-200 bg-slate-50 focus-within:border-[#146356]'
            }`}
          >
            <Phone
              className={`h-3.5 w-3.5 shrink-0 ${
                phoneInvalid
                  ? 'text-rose-500'
                  : requireCustomerInfo
                    ? 'text-amber-700'
                    : 'text-slate-400'
              }`}
            />
            <input
              ref={phoneInputRef}
              type="tel"
              inputMode="tel"
              required={requireCustomerInfo}
              value={phoneDraft}
              onChange={(e) => {
                setPhoneDraft(e.target.value)
                if (validationError) setValidationError(null)
              }}
              placeholder={requireCustomerInfo ? 'Phone Number *' : 'Phone 03xx (opt)'}
              className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancel (Esc)
          </button>
          <button
            type="button"
            onClick={() => tryConfirm(activeName)}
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
