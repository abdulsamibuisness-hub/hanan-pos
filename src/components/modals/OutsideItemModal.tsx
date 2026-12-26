import { Store, X } from 'lucide-react'
import { useState } from 'react'
import { formatRs, sanitizeNumberInput } from '../../lib/format'

export interface OutsideItemPayload {
  name: string
  salePrice: number
  purchaseCost: number | null
  qty: number
  paymentMode: 'Cash' | 'Udhaar'
  shopkeeper: string
  broughtBy: string
  reason: string
}

interface OutsideItemModalProps {
  open: boolean
  salesmen: string[]
  defaultSalesman: string
  onClose: () => void
  onSubmit: (payload: OutsideItemPayload) => void
}

export function OutsideItemModal({
  open,
  salesmen,
  defaultSalesman,
  onClose,
  onSubmit,
}: OutsideItemModalProps) {
  const [name, setName] = useState('')
  const [salePrice, setSalePrice] = useState('')
  const [purchaseCost, setPurchaseCost] = useState('')
  const [qty, setQty] = useState('1')
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Udhaar'>('Cash')
  const [shopkeeper, setShopkeeper] = useState('')
  const [broughtBy, setBroughtBy] = useState(defaultSalesman || salesmen[0] || '')
  const [reason, setReason] = useState('')

  if (!open) return null

  const numSale = Math.max(0, Math.round(sanitizeNumberInput(salePrice)))
  const hasCost = purchaseCost.trim() !== ''
  const numCost = hasCost ? Math.max(0, Math.round(sanitizeNumberInput(purchaseCost))) : null
  const numQty = Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
  const trueProfit = numCost !== null ? (numSale - numCost) * numQty : null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (paymentMode === 'Udhaar' && !shopkeeper.trim()) return
    onSubmit({
      name: name.trim(),
      salePrice: numSale,
      purchaseCost: numCost,
      qty: numQty,
      paymentMode,
      shopkeeper: shopkeeper.trim() || 'Market Cash',
      broughtBy: broughtBy || defaultSalesman || salesmen[0] || 'Staff',
      reason: reason.trim(),
    })
    setName('')
    setSalePrice('')
    setPurchaseCost('')
    setQty('1')
    setPaymentMode('Cash')
    setShopkeeper('')
    setReason('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="animate-slide-up flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">+ Outside / Market Item</h2>
              <p className="text-xs text-slate-500">
                Cost optional — Owner can fill/update cost later
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outside item"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          <div>
            <label htmlFor="out-name" className="mb-1 block text-xs font-semibold text-slate-600">
              Item Name *
            </label>
            <input
              id="out-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Special Hotpot Set"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="out-sale" className="mb-1 block text-xs font-semibold text-slate-600">
                Sale Price *
              </label>
              <input
                id="out-sale"
                type="number"
                inputMode="numeric"
                min="0"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="out-cost" className="mb-1 block text-xs font-semibold text-slate-600">
                Cost (optional)
              </label>
              <input
                id="out-cost"
                type="number"
                inputMode="numeric"
                min="0"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="Later OK"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="out-qty" className="mb-1 block text-xs font-semibold text-slate-600">
                Qty
              </label>
              <input
                id="out-qty"
                type="number"
                inputMode="numeric"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Brought By & Reason */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="out-brought" className="mb-1 block text-xs font-semibold text-slate-600">
                Brought By (Salesman / Larka)
              </label>
              <select
                id="out-brought"
                value={broughtBy}
                onChange={(e) => setBroughtBy(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
              >
                {Array.from(new Set([defaultSalesman, ...salesmen].filter(Boolean))).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="out-reason" className="mb-1 block text-xs font-semibold text-slate-600">
                Reason / Purpose (Maqsad)
              </label>
              <input
                id="out-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Customer demand / Out of stock"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Payment Mode */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-600">Payment Mode</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode('Cash')}
                className={`h-11 rounded-xl border text-xs font-bold transition ${
                  paymentMode === 'Cash'
                    ? 'border-[#146356] bg-[#E2EFEA] text-[#146356]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                Cash (from Drawer)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('Udhaar')}
                className={`h-11 rounded-xl border text-xs font-bold transition ${
                  paymentMode === 'Udhaar'
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                Udhaar (Payable Khata)
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="out-shopkeeper" className="mb-1 block text-xs font-semibold text-slate-600">
              Shopkeeper Name {paymentMode === 'Udhaar' ? '*' : '(optional)'}
            </label>
            <input
              id="out-shopkeeper"
              type="text"
              required={paymentMode === 'Udhaar'}
              value={shopkeeper}
              onChange={(e) => setShopkeeper(e.target.value)}
              placeholder="e.g., Bilal Crockery Wala"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Live Profit Preview */}
          <div className="flex items-center justify-between rounded-2xl bg-[#E2EFEA] px-4 py-3 text-xs">
            <span className="font-semibold text-[#2C423B]">True Profit (Sale − Cost)</span>
            {trueProfit === null ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
                Cost Pending (update later)
              </span>
            ) : (
              <span
                className={`tabular-nums text-sm font-extrabold ${
                  trueProfit >= 0 ? 'text-[#146356]' : 'text-rose-600'
                }`}
              >
                {formatRs(trueProfit)}
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-12 flex-[1.6] rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
          >
            Add to Bill
          </button>
        </div>
      </form>
    </div>
  )
}
