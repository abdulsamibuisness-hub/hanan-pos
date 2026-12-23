import { Package, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { generateId, sanitizeNumberInput } from '../../lib/format'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import type { CatalogItem } from '../../types'

interface ItemFormModalProps {
  open: boolean
  item: CatalogItem | null
  existingCategories: string[]
  onClose: () => void
  onSave: (item: CatalogItem) => void
  onDelete?: (id: string) => void
}

export function ItemFormModal({
  open,
  item,
  existingCategories,
  onClose,
  onSave,
  onDelete,
}: ItemFormModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0])
  const [sku, setSku] = useState('')
  const [warranty, setWarranty] = useState('')

  useEffect(() => {
    if (!open) return
    if (item) {
      setName(item.name)
      setPrice(String(item.price))
      setCategory(item.category)
      setSku(item.sku)
      setWarranty(item.warranty || '')
    } else {
      setName('')
      setPrice('')
      setCategory(existingCategories[0] || DEFAULT_CATEGORIES[0])
      setSku(`HC-${Math.floor(1000 + Math.random() * 8999)}`)
      setWarranty('')
    }
  }, [open, item, existingCategories])

  if (!open) return null

  const categories = Array.from(new Set([...DEFAULT_CATEGORIES, ...existingCategories]))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSave({
      id: item?.id ?? generateId('itm'),
      name: name.trim(),
      price: Math.max(0, Math.round(sanitizeNumberInput(price))),
      category: category.trim() || 'General',
      sku: sku.trim() || `HC-${Date.now().toString().slice(-4)}`,
      warranty: warranty.trim() || undefined,
      updatedAt: Date.now(),
    })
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
        aria-labelledby="item-form-title"
        className="animate-slide-up flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h2 id="item-form-title" className="text-base font-bold text-slate-900">
                {item ? 'Edit Item' : 'Add New Item'}
              </h2>
              <p className="text-xs text-slate-500">Saved locally for offline billing</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item form"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label htmlFor="item-name" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Item Name *
            </label>
            <input
              id="item-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Bone China Dinner Set (72 Pcs)"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="item-price" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Price (Rs.) <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="item-price"
                type="number"
                inputMode="numeric"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Optional"
                className="tabular-nums h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="item-sku" className="mb-1.5 block text-xs font-semibold text-slate-600">
                SKU / Code
              </label>
              <input
                id="item-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="TS-2104"
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="item-category" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Category
            </label>
            <input
              id="item-category"
              list="category-options"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Dinner Sets"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            <datalist id="category-options">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="item-warranty" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Warranty / Exchange Note
            </label>
            <input
              id="item-warranty"
              type="text"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              placeholder="e.g., 1 Year Official Motor Warranty"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-slate-100 p-4 pb-safe">
          {item && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(item.id)
                onClose()
              }}
              aria-label="Delete item"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 active:scale-[0.98]"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-12 flex-[1.5] rounded-2xl bg-teal-700 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.98]"
          >
            {item ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </div>
  )
}
