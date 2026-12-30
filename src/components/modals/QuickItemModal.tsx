import { PlusCircle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import { sanitizeNumberInput } from '../../lib/format'

interface QuickItemModalProps {
  open: boolean
  initialName?: string
  onClose: () => void
  onSubmit: (payload: {
    name: string
    price: number
    qty: number
    saveToCatalog: boolean
    category: string
  }) => void
}

export function QuickItemModal({ open, initialName = '', onClose, onSubmit }: QuickItemModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [qty, setQty] = useState('1')
  const [saveToCatalog, setSaveToCatalog] = useState(false)
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0])
  const nameRef = useRef<HTMLInputElement | null>(null)
  const priceRef = useRef<HTMLInputElement | null>(null)
  const submitArmedRef = useRef(false)

  useEffect(() => {
    if (!open) {
      submitArmedRef.current = false
      return
    }
    const cleanInit = (initialName || '').trim()
    setName(cleanInit)
    setPrice('')
    setQty('1')
    setSaveToCatalog(false)

    // Guard against the Enter press from the search bar immediately submitting this modal
    submitArmedRef.current = false
    const timer = window.setTimeout(() => {
      submitArmedRef.current = true
    }, 280)
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Enter') submitArmedRef.current = true
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('keydown', onKeyDown)

    window.requestAnimationFrame(() => {
      if (cleanInit) {
        priceRef.current?.focus()
        priceRef.current?.select()
      } else {
        nameRef.current?.focus()
      }
    })

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, initialName, onClose])

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!submitArmedRef.current) return
    const trimmed = name.trim()
    const parsedPrice = Math.max(0, Math.round(sanitizeNumberInput(price)))
    const parsedQty = Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
    if (!trimmed) return

    onSubmit({
      name: trimmed,
      price: parsedPrice,
      qty: parsedQty,
      saveToCatalog,
      category,
    })

    setName('')
    setPrice('')
    setQty('1')
    setSaveToCatalog(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-item-title"
        className="animate-slide-up w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="quick-item-title" className="text-base font-bold text-slate-900">
                Quick Item Entry
              </h2>
              <p className="text-xs text-slate-500">
                {initialName.trim()
                  ? 'Price likhein ya seedha Enter daba kar bill mein add karein'
                  : 'Add a one-off item directly to this bill'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick item modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label htmlFor="quick-name" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Item Name *
            </label>
            <input
              ref={nameRef}
              id="quick-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Fancy Crystal Vase"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="quick-price" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Price (Rs.) <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                ref={priceRef}
                id="quick-price"
                type="number"
                inputMode="numeric"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Optional"
                className="tabular-nums h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="quick-qty" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Qty *
              </label>
              <input
                id="quick-qty"
                type="number"
                inputMode="numeric"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="tabular-nums h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-teal-300 hover:bg-teal-50/40">
            <input
              type="checkbox"
              checked={saveToCatalog}
              onChange={(e) => setSaveToCatalog(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-teal-700"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900">
                Also save to permanent Items catalog
              </div>
              <div className="text-xs text-slate-500">
                Makes it searchable for faster billing next time
              </div>
            </div>
          </label>

          {saveToCatalog && (
            <div>
              <label htmlFor="quick-category" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Catalog Category
              </label>
              <select
                id="quick-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              >
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={() => {
              submitArmedRef.current = true
            }}
            className="h-12 flex-[1.5] rounded-2xl bg-teal-700 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.98]"
          >
            Add to Bill (Enter)
          </button>
        </div>
      </form>
    </div>
  )
}
