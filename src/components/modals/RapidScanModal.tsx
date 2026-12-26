import { CheckCircle2, ScanBarcode, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { generateId, sanitizeNumberInput } from '../../lib/format'
import type { CatalogItem, StockLocationId } from '../../types'

interface RapidScanModalProps {
  open: boolean
  catalog: CatalogItem[]
  onClose: () => void
  onSaveScanItem: (item: CatalogItem, openingDelta: number, location: StockLocationId) => void
}

export function RapidScanModal({
  open,
  catalog,
  onClose,
  onSaveScanItem,
}: RapidScanModalProps) {
  const [barcode, setBarcode] = useState('')
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const [price, setPrice] = useState('')
  const [location, setLocation] = useState<StockLocationId>('main')
  const [recentCount, setRecentCount] = useState(0)
  const [lastSaved, setLastSaved] = useState('')

  const barcodeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  if (!open) return null

  const existingMatch = barcode.trim()
    ? catalog.find(
        (i) =>
          (i.barcode || '').toLowerCase() === barcode.trim().toLowerCase() ||
          i.sku.toLowerCase() === barcode.trim().toLowerCase(),
      )
    : undefined

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (existingMatch && !name.trim()) {
        setName(existingMatch.name)
        setPrice(existingMatch.price > 0 ? String(existingMatch.price) : '')
      }
      nameRef.current?.focus()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanBarcode = barcode.trim()
    const cleanName = (name.trim() || existingMatch?.name || '').trim()
    const numQty = Math.max(0, Math.round(sanitizeNumberInput(qty)) || 1)
    if (!cleanBarcode || !cleanName) return

    const numPrice =
      price.trim() !== ''
        ? Math.max(0, Math.round(sanitizeNumberInput(price)))
        : existingMatch?.price || 0

    const prevStock = existingMatch?.stockByLocation || { main: 0, godown: 0, branch2: 0 }
    const nextStock = {
      ...prevStock,
      [location]: (prevStock[location] || 0) + numQty,
    }

    const item: CatalogItem = existingMatch
      ? {
          ...existingMatch,
          barcode: cleanBarcode,
          name: cleanName,
          price: numPrice,
          stockByLocation: nextStock,
          createdAt: existingMatch.createdAt || existingMatch.updatedAt || Date.now(),
          updatedAt: Date.now(),
        }
      : {
          id: generateId('itm'),
          barcode: cleanBarcode,
          sku: cleanBarcode,
          name: cleanName,
          category: 'General',
          price: numPrice,
          stockByLocation: nextStock,
          lowStockThreshold: 3,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }

    onSaveScanItem(item, numQty, location)
    setLastSaved(`${cleanName} (+${numQty})`)
    setRecentCount((c) => c + 1)
    setBarcode('')
    setName('')
    setQty('1')
    setPrice('')
    window.setTimeout(() => barcodeRef.current?.focus(), 30)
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
        className="animate-slide-up flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
              <ScanBarcode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Rapid Scan Opening Stock</h2>
              <p className="text-xs text-slate-500">Scan → Name &amp; Qty → Enter → Next item</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rapid scan"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 p-5">
          {/* Location selector */}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'main', label: 'Main Shop' },
                { id: 'godown', label: 'Godown' },
                { id: 'branch2', label: 'Branch 2' },
              ] as const
            ).map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setLocation(loc.id)}
                className={`h-9 rounded-xl text-xs font-bold transition ${
                  location === loc.id
                    ? 'bg-[#146356] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="scan-barcode" className="mb-1 block text-xs font-bold text-slate-700">
              1. Barcode * (Scan &amp; press Enter)
            </label>
            <input
              ref={barcodeRef}
              id="scan-barcode"
              type="text"
              required
              autoFocus
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Scan barcode..."
              className="h-12 w-full rounded-xl border-2 border-[#146356]/40 bg-[#F6F4EE] px-3.5 font-mono text-sm font-bold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
            />
            {existingMatch && (
              <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                Matched: {existingMatch.name} (Stock will increase)
              </p>
            )}
          </div>

          <div>
            <label htmlFor="scan-name" className="mb-1 block text-xs font-bold text-slate-700">
              2. Product Name *
            </label>
            <input
              ref={nameRef}
              id="scan-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product Name"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="scan-qty" className="mb-1 block text-xs font-bold text-slate-700">
                3. Qty *
              </label>
              <input
                id="scan-qty"
                type="number"
                inputMode="numeric"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="scan-price" className="mb-1 block text-xs font-semibold text-slate-600">
                Price (optional)
              </label>
              <input
                id="scan-price"
                type="number"
                inputMode="numeric"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {lastSaved && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Saved #{recentCount}: {lastSaved}
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            Done ({recentCount})
          </button>
          <button
            type="submit"
            className="h-11 flex-[1.5] rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
          >
            Save &amp; Next Scan
          </button>
        </div>
      </form>
    </div>
  )
}
