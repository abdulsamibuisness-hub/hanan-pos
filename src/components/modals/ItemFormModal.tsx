import { Building2, Camera, Package, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { generateId, sanitizeNumberInput } from '../../lib/format'
import {
  compressProductPhoto,
  deleteLocalItemPhoto,
  loadItemPhotoLazy,
  saveItemPhotoEverywhere,
} from '../../lib/photoStore'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import type { CatalogItem, ProductCategory } from '../../types'

interface ItemFormModalProps {
  open: boolean
  item: CatalogItem | null
  existingCategories: string[]
  categoryDefs?: ProductCategory[]
  companies?: string[]
  allowCloudPhoto?: boolean
  isOwner?: boolean
  onQuickAddCategory?: (name: string) => void
  onQuickAddSubCategory?: (categoryName: string, subName: string) => void
  onQuickAddCompany?: (name: string) => void
  onClose: () => void
  onSave: (item: CatalogItem) => void
  onDelete?: (id: string) => void
}

export function ItemFormModal({
  open,
  item,
  existingCategories,
  categoryDefs = [],
  companies = [],
  allowCloudPhoto = true,
  isOwner = false,
  onQuickAddCategory,
  onQuickAddSubCategory,
  onQuickAddCompany,
  onClose,
  onSave,
  onDelete,
}: ItemFormModalProps) {
  const [barcode, setBarcode] = useState('')
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [addingCompany, setAddingCompany] = useState(false)
  const [newCompanyInput, setNewCompanyInput] = useState('')
  const [price, setPrice] = useState('')
  const [purchaseCost, setPurchaseCost] = useState('')
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0])
  const [subCategory, setSubCategory] = useState('')
  const [addingCat, setAddingCat] = useState(false)
  const [newCatInput, setNewCatInput] = useState('')
  const [addingSub, setAddingSub] = useState(false)
  const [newSubInput, setNewSubInput] = useState('')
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
    setAddingCat(false)
    setNewCatInput('')
    setAddingSub(false)
    setNewSubInput('')
    setAddingCompany(false)
    setNewCompanyInput('')
    if (item) {
      setBarcode(item.barcode || item.sku || '')
      setName(item.name)
      setCompany(item.company || '')
      setPrice(item.price > 0 ? String(item.price) : '')
      setPurchaseCost(item.purchaseCost ? String(item.purchaseCost) : '')
      setCategory(item.category || 'General')
      setSubCategory(item.subCategory || '')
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
      setCompany('')
      setPrice('')
      setPurchaseCost('')
      setCategory(categoryDefs[0]?.name || existingCategories[0] || DEFAULT_CATEGORIES[0])
      setSubCategory('')
      setWarranty('')
      setStockMain('0')
      setStockGodown('0')
      setStockBranch2('0')
      setLowThreshold('3')
      setPhotoPreview(null)
    }
  }, [open, item, existingCategories, categoryDefs.length, allowCloudPhoto])

  if (!open) return null

  const catNames = Array.from(
    new Set([
      ...(categoryDefs.length > 0 ? categoryDefs.map((c) => c.name) : DEFAULT_CATEGORIES),
      ...existingCategories,
      ...(category ? [category] : []),
    ]),
  )

  const companyOptions = Array.from(
    new Set([
      ...companies.map((c) => c.trim()).filter(Boolean),
      ...(company.trim() ? [company.trim()] : []),
    ]),
  )

  const activeDef = categoryDefs.find(
    (c) => c.name.trim().toLowerCase() === category.trim().toLowerCase(),
  )
  const subOptions = Array.from(
    new Set([
      ...(activeDef?.subCategories || []),
      ...(subCategory.trim() ? [subCategory.trim()] : []),
    ]),
  )

  const handleGenerateBarcode = () => {
    const code = `${Math.floor(1000 + Math.random() * 9000)}${String(Date.now()).slice(-2)}`
    setBarcode(code)
  }

  const handleConfirmAddCompany = () => {
    const clean = newCompanyInput.trim()
    if (!clean) {
      setAddingCompany(false)
      return
    }
    onQuickAddCompany?.(clean)
    setCompany(clean)
    setNewCompanyInput('')
    setAddingCompany(false)
  }

  const handleConfirmAddCat = () => {
    const clean = newCatInput.trim()
    if (!clean) {
      setAddingCat(false)
      return
    }
    onQuickAddCategory?.(clean)
    setCategory(clean)
    setSubCategory('')
    setNewCatInput('')
    setAddingCat(false)
  }

  const handleConfirmAddSub = () => {
    const clean = newSubInput.trim()
    if (!clean) {
      setAddingSub(false)
      return
    }
    const targetCat = category.trim() || 'General'
    onQuickAddSubCategory?.(targetCat, clean)
    setSubCategory(clean)
    setNewSubInput('')
    setAddingSub(false)
  }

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
    const cleanName = name.trim()
    if (!cleanName) return
    const cleanBarcode = barcode.trim() || `IT-${Date.now().toString().slice(-5)}`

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
      company: company.trim() || undefined,
      price: Math.max(0, Math.round(sanitizeNumberInput(price))),
      purchaseCost: purchaseCost.trim()
        ? Math.max(0, Math.round(sanitizeNumberInput(purchaseCost)))
        : undefined,
      category: category.trim() || 'General',
      subCategory: subCategory.trim() || undefined,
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
        className="animate-slide-up flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h2 id="item-form-title" className="text-base font-bold text-slate-900">
                {item ? 'Edit Product' : 'Add Item'}
              </h2>
              <p className="text-xs text-slate-500">
                Name compulsory • Barcode Auto ya scan • Plaza (P) &amp; Godown (G)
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
          {/* 1. Product Name */}
          <div>
            <label htmlFor="item-name" className="mb-1 block text-xs font-bold text-slate-700">
              Product Name *
            </label>
            <input
              id="item-name"
              type="text"
              required
              autoFocus={!item}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Martban Zeenat N3 XRT / Dinner Set"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          {/* 2. Company Select (+ quick add) + Barcode (with Auto Generate) */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="item-company" className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Building2 className="h-3.5 w-3.5 text-[#146356]" />
                Select Company <span className="font-normal text-slate-400">(opt)</span>
              </label>
              {addingCompany ? (
                <div className="flex gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newCompanyInput}
                    onChange={(e) => setNewCompanyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleConfirmAddCompany()
                      } else if (e.key === 'Escape') {
                        setAddingCompany(false)
                      }
                    }}
                    placeholder="New company..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#146356] bg-white px-2.5 text-xs font-semibold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddCompany}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl bg-[#146356] text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <select
                    id="item-company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                  >
                    <option value="">Select Company</option>
                    {companyOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {onQuickAddCompany && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCompanyInput('')
                        setAddingCompany(true)
                      }}
                      title="Nayi Company add karein"
                      aria-label="Add new company"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8D2C8] bg-[#E2EFEA] text-[#146356] transition hover:bg-[#146356] hover:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="item-barcode" className="mb-1 block text-xs font-semibold text-slate-600">
                Barcode <span className="font-normal text-slate-400">(scan / auto)</span>
              </label>
              <div className="flex gap-1">
                <input
                  id="item-barcode"
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Scan or auto..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-bold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGenerateBarcode}
                  title="Auto barcode generate karein"
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-2.5 text-[11px] font-bold text-[#146356] hover:bg-teal-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto
                </button>
              </div>
            </div>
          </div>

          {/* 3. Category + Sub-Category, each with + button */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="item-category" className="mb-1 block text-xs font-semibold text-slate-600">
                Category
              </label>
              {addingCat ? (
                <div className="flex gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newCatInput}
                    onChange={(e) => setNewCatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleConfirmAddCat()
                      } else if (e.key === 'Escape') {
                        setAddingCat(false)
                      }
                    }}
                    placeholder="New category..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#146356] bg-white px-2.5 text-xs font-semibold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddCat}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl bg-[#146356] text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <select
                    id="item-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value)
                      setSubCategory('')
                    }}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                  >
                    {catNames.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {onQuickAddCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCatInput('')
                        setAddingCat(true)
                      }}
                      title="Nayi Category add karein"
                      aria-label="Add new category"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8D2C8] bg-[#E2EFEA] text-[#146356] transition hover:bg-[#146356] hover:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="item-subcategory" className="mb-1 block text-xs font-semibold text-slate-600">
                Sub-Category <span className="font-normal text-slate-400">(opt)</span>
              </label>
              {addingSub ? (
                <div className="flex gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newSubInput}
                    onChange={(e) => setNewSubInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleConfirmAddSub()
                      } else if (e.key === 'Escape') {
                        setAddingSub(false)
                      }
                    }}
                    placeholder="New sub-cat..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#146356] bg-white px-2.5 text-xs font-semibold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddSub}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl bg-[#146356] text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <select
                    id="item-subcategory"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                  >
                    <option value="">None</option>
                    {subOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {onQuickAddSubCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewSubInput('')
                        setAddingSub(true)
                      }}
                      title="Nayi Sub-Category add karein"
                      aria-label="Add new sub-category"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8D2C8] bg-[#E2EFEA] text-[#146356] transition hover:bg-[#146356] hover:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Warranty */}
          <div>
            <label htmlFor="item-warranty" className="mb-1 block text-xs font-semibold text-slate-600">
              Warranty <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="item-warranty"
              type="text"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              placeholder="e.g., 1 Year / 6 Months / No Warranty"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          {/* 5. Pricing Card (Sale Price + Cost Price) */}
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-3">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#146356]">
              Pricing
            </div>
            <div className={`grid gap-2.5 ${isOwner ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <div>
                <label htmlFor="item-price" className="mb-1 block text-[10.5px] font-bold text-slate-600">
                  Sale Price (Rs.)
                </label>
                <input
                  id="item-price"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  className="tabular-nums h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold focus:border-[#146356] focus:outline-none"
                />
              </div>
              {isOwner && (
                <div>
                  <label htmlFor="item-cost" className="mb-1 block text-[10.5px] font-bold text-amber-800">
                    Cost Price / Kharid (Owner)
                  </label>
                  <input
                    id="item-cost"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={purchaseCost}
                    onChange={(e) => setPurchaseCost(e.target.value)}
                    placeholder="0"
                    className="tabular-nums h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-bold focus:border-[#146356] focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 6. Stock Card: Plaza (P) + Godown (G) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Stock (Plaza + Godown)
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
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="item-stock-plaza" className="mb-0.5 block text-[10.5px] font-bold text-emerald-800">
                  Plaza (P)
                </label>
                <input
                  id="item-stock-plaza"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stockMain}
                  onChange={(e) => setStockMain(e.target.value)}
                  className="tabular-nums h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 text-sm font-bold text-emerald-950 focus:border-[#146356] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="item-stock-godown" className="mb-0.5 block text-[10.5px] font-bold text-sky-800">
                  Godown (G)
                </label>
                <input
                  id="item-stock-godown"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stockGodown}
                  onChange={(e) => setStockGodown(e.target.value)}
                  className="tabular-nums h-10 w-full rounded-xl border border-sky-200 bg-white px-3 text-sm font-bold text-sky-950 focus:border-[#146356] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 7. Optional Compressed Photo */}
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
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
                {photoInfo || 'Optional compressed image (~25 KB WebP)'}
              </div>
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
            {item ? 'Save Changes' : 'Save Item'}
          </button>
        </div>
      </form>
    </div>
  )
}
