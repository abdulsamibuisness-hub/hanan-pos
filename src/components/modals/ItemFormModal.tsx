import { Camera, Package, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { generateId, sanitizeNumberInput } from '../../lib/format'
import {
  compressProductPhoto,
  deleteLocalItemPhoto,
  loadItemPhotoLazy,
  saveItemPhotoEverywhere,
} from '../../lib/photoStore'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import type { CatalogItem } from '../../types'

interface ItemFormModalProps {
  open: boolean
  item: CatalogItem | null
  existingCategories: string[]
  allowCloudPhoto?: boolean
  onClose: () => void
  onSave: (item: CatalogItem) => void
  onDelete?: (id: string) => void
}

export function ItemFormModal({
  open,
  item,
  existingCategories,
  allowCloudPhoto = true,
  onClose,
  onSave,
  onDelete,
}: ItemFormModalProps) {
  const [barcode, setBarcode] = useState('')
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [purchaseCost, setPurchaseCost] = useState('')
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0])
  const [warranty, setWarranty] = useState('')
  const [stockMain, setStockMain] = useState('0')
  const [stockGodown, setStockGodown] = useState('0')
  const [stockBranch2, setStockBranch2] = useState('0')
  const [lowThreshold, setLowThreshold] = useState('3')
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoInfo, setPhotoInfo] = useState('')
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState<string | null>(null)
  const [removedPhoto, setRemovedPhoto] = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setPendingPhotoDataUrl(null)
    setRemovedPhoto(false)
    setPhotoInfo('')
    if (item) {
      setBarcode(item.barcode || item.sku || '')
      setName(item.name)
      setPrice(item.price > 0 ? String(item.price) : '')
      setPurchaseCost(item.purchaseCost ? String(item.purchaseCost) : '')
      setCategory(item.category)
      setWarranty(item.warranty || '')
      setStockMain(String(item.stockByLocation?.main ?? 0))
      setStockGodown(String(item.stockByLocation?.godown ?? 0))
      setStockBranch2(String(item.stockByLocation?.branch2 ?? 0))
      setLowThreshold(String(item.lowStockThreshold ?? 3))
      if (item.hasPhoto) {
        void loadItemPhotoLazy(item.id, allowCloudPhoto).then((u) => setPhotoPreview(u))
      } else {
        setPhotoPreview(null)
      }
    } else {
      setBarcode('')
      setName('')
      setPrice('')
      setPurchaseCost('')
      setCategory(existingCategories[0] || DEFAULT_CATEGORIES[0])
      setWarranty('')
      setStockMain('0')
      setStockGodown('0')
      setStockBranch2('0')
      setLowThreshold('3')
      setPhotoPreview(null)
    }
  }, [open, item, existingCategories, allowCloudPhoto])

  if (!open) return null

  const categories = Array.from(new Set([...DEFAULT_CATEGORIES, ...existingCategories]))

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const res = await compressProductPhoto(file)
      setPhotoPreview(res.dataUrl)
      setPendingPhotoDataUrl(res.dataUrl)
      setRemovedPhoto(false)
      setPhotoInfo(`Compressed ~${Math.max(1, Math.round(res.approxBytes / 1024))} KB WebP`)
    } catch {
      setPhotoInfo('Could not compress that image.')
    } finally {
      e.target.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanBarcode = barcode.trim()
    const cleanName = name.trim()
    if (!cleanBarcode || !cleanName) return

    const id = item?.id ?? generateId('itm')
    let hasPhoto = Boolean(item?.hasPhoto)
    let photoUpdatedAt = item?.photoUpdatedAt

    if (pendingPhotoDataUrl) {
      await saveItemPhotoEverywhere(id, pendingPhotoDataUrl, allowCloudPhoto)
      hasPhoto = true
      photoUpdatedAt = Date.now()
    } else if (removedPhoto && item?.hasPhoto) {
      await deleteLocalItemPhoto(id)
      hasPhoto = false
      photoUpdatedAt = undefined
    }

    onSave({
      id,
      barcode: cleanBarcode,
      sku: cleanBarcode,
      name: cleanName,
      price: Math.max(0, Math.round(sanitizeNumberInput(price))),
      purchaseCost: purchaseCost.trim()
        ? Math.max(0, Math.round(sanitizeNumberInput(purchaseCost)))
        : undefined,
      category: category.trim() || 'General',
      warranty: warranty.trim() || undefined,
      stockByLocation: {
        main: Math.max(0, Math.round(sanitizeNumberInput(stockMain))),
        godown: Math.max(0, Math.round(sanitizeNumberInput(stockGodown))),
        branch2: Math.max(0, Math.round(sanitizeNumberInput(stockBranch2))),
      },
      lowStockThreshold: Math.max(0, Math.round(sanitizeNumberInput(lowThreshold))),
      hasPhoto,
      photoUpdatedAt,
      createdAt: item?.createdAt ?? Date.now(),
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
        onSubmit={(e) => void handleSubmit(e)}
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
                {item ? 'Edit Product' : 'Add New Product'}
              </h2>
              <p className="text-xs text-slate-500">
                Barcode &amp; Name compulsory • Price &amp; Photo optional
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item form"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          <div>
            <label htmlFor="item-barcode" className="mb-1 block text-xs font-bold text-slate-700">
              Barcode Number *
            </label>
            <input
              id="item-barcode"
              type="text"
              required
              autoFocus={!item}
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Scan or enter barcode (e.g., 89012345)"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm font-bold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="item-name" className="mb-1 block text-xs font-bold text-slate-700">
              Product Name *
            </label>
            <input
              id="item-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Bone China Dinner Set (72 Pcs)"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="item-price" className="mb-1 block text-xs font-semibold text-slate-600">
                Sale Price (optional)
              </label>
              <input
                id="item-price"
                type="number"
                inputMode="numeric"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="item-cost" className="mb-1 block text-xs font-semibold text-slate-600">
                Purchase Cost (optional)
              </label>
              <input
                id="item-cost"
                type="number"
                inputMode="numeric"
                min="0"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="For profit calc"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Multi-location Opening / Current Stock */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Stock by Location
              </span>
              <span className="text-[10.5px] font-semibold text-slate-500">
                Low alert ≤
                <input
                  type="number"
                  min="0"
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(e.target.value)}
                  className="ml-1 w-10 rounded border border-slate-200 bg-white px-1 py-0.5 text-center text-[10.5px] font-bold"
                />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">Main Shop</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stockMain}
                  onChange={(e) => setStockMain(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">Godown</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stockGodown}
                  onChange={(e) => setStockGodown(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">Branch 2</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stockBranch2}
                  onChange={(e) => setStockBranch2(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Optional Compressed Photo */}
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
              {photoPreview ? (
                <img src={photoPreview} alt="Product thumbnail" className="h-full w-full object-contain" />
              ) : (
                <Camera className="h-5 w-5 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoChange(e)}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  {photoPreview ? 'Change Photo' : 'Add Photo (opt)'}
                </button>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreview(null)
                      setPendingPhotoDataUrl(null)
                      setRemovedPhoto(true)
                      setPhotoInfo('Photo will be removed.')
                    }}
                    className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="mt-1 truncate text-[10px] text-slate-500">
                {photoInfo || 'Auto-compressed ~250px WebP (20–30 KB, IndexedDB)'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="item-category" className="mb-1 block text-xs font-semibold text-slate-600">
                Category
              </label>
              <input
                id="item-category"
                list="category-options"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium"
              />
              <datalist id="category-options">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="item-warranty" className="mb-1 block text-xs font-semibold text-slate-600">
                Warranty (optional)
              </label>
              <input
                id="item-warranty"
                type="text"
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="e.g., 1 Year"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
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
              aria-label="Move item to trash"
              title="Move to Trash"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-12 flex-[1.5] rounded-2xl bg-[#146356] text-sm font-bold text-white"
          >
            {item ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>
    </div>
  )
}
