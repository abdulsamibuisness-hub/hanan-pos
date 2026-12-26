import {
  AlertTriangle,
  FileSpreadsheet,
  ListPlus,
  PackagePlus,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { LazyPhotoPreview } from '../components/LazyPhotoPreview'
import { BulkAddCatalogModal } from '../components/modals/BulkAddCatalogModal'
import { CsvImportModal } from '../components/modals/CsvImportModal'
import { ItemFormModal } from '../components/modals/ItemFormModal'
import { RapidScanModal } from '../components/modals/RapidScanModal'
import { formatRs } from '../lib/format'
import { getSmartStockStatus } from '../lib/financeHelpers'
import type { CatalogItem, StockLocationId } from '../types'

interface ItemsTabProps {
  catalog: CatalogItem[]
  isOwner?: boolean
  canAdd?: boolean
  canEdit?: boolean
  canDelete?: boolean
  allowCloudPhoto?: boolean
  defaultLowThreshold?: number
  onSaveItem: (item: CatalogItem) => void
  onRapidScanItem: (item: CatalogItem, openingDelta: number, location: StockLocationId) => void
  onBulkSaveItems: (items: CatalogItem[], location?: StockLocationId) => void
  onDeleteItem: (id: string) => void
  onQuickAddToCart: (item: CatalogItem) => void
}

export function ItemsTab({
  catalog,
  isOwner = false,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  allowCloudPhoto = true,
  defaultLowThreshold = 3,
  onSaveItem,
  onRapidScanItem,
  onBulkSaveItems,
  onDeleteItem,
  onQuickAddToCart,
}: ItemsTabProps) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [lowOnly, setLowOnly] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null)

  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])

  const categories = useMemo(
    () => Array.from(new Set(activeCatalog.map((i) => i.category))),
    [activeCatalog],
  )

  const lowStockCount = useMemo(
    () =>
      activeCatalog.filter((item) => getSmartStockStatus(item, defaultLowThreshold).isTrueLowStock)
        .length,
    [activeCatalog, defaultLowThreshold],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeCatalog.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory
      if (!catMatch) return false
      if (lowOnly && !getSmartStockStatus(item, defaultLowThreshold).isTrueLowStock) {
        return false
      }
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        (item.barcode || '').toLowerCase().includes(q)
      )
    })
  }, [activeCatalog, search, selectedCategory, lowOnly, defaultLowThreshold])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Items &amp; Inventory
          </h2>
          <p className="text-xs text-slate-500">
            {activeCatalog.length} products
            {lowStockCount > 0 ? ` • ${lowStockCount} low stock` : ''}
          </p>
        </div>
        {!canAdd ? (
          <span className="inline-flex h-9 items-center rounded-full bg-sky-50 px-3 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
            Synced from Owner
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#C5DDD4] bg-[#E2EFEA] px-3 text-xs font-bold text-[#146356]"
            >
              <ScanBarcode className="h-4 w-4" />
              Scan
            </button>
            <button
              type="button"
              onClick={() => setCsvOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#ECCDA5] bg-[#FBEAD6] px-3 text-xs font-bold text-[#1C211E]"
            >
              <ListPlus className="h-4 w-4" />
              Bulk
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null)
                setModalOpen(true)
              }}
              className="flex h-10 items-center gap-1.5 rounded-2xl bg-[#146356] px-3.5 text-xs font-bold text-white shadow-sm"
            >
              <PackagePlus className="h-4 w-4" />
              Add
            </button>
          </div>
        )}
      </div>

      {/* Search & Filters */}
      <div className="mt-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Scan barcode or search products..."
            aria-label="Search catalog items"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-[#146356] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear item search"
              className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {lowStockCount > 0 && (
            <button
              type="button"
              onClick={() => setLowOnly((v) => !v)}
              className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold ${
                lowOnly ? 'bg-rose-600 text-white' : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              Low ({lowStockCount})
            </button>
          )}
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Text-Only Product List (Lazy Photo Icon only) */}
      <div className="mt-4 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700">No items found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try a different search, scan a barcode, or add a new item.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const st = getSmartStockStatus(item, defaultLowThreshold)
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-slate-300"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        if (!canEdit) return
                        setEditingItem(item)
                        setModalOpen(true)
                      }}
                      className="flex min-w-0 items-center gap-1.5 text-left disabled:cursor-default"
                    >
                      <span className="truncate text-sm font-bold text-slate-900">
                        {item.name}
                      </span>
                      {canEdit && <Pencil className="h-3 w-3 shrink-0 text-slate-300" />}
                    </button>
                    <LazyPhotoPreview
                      itemId={item.id}
                      itemName={item.name}
                      hasPhoto={item.hasPhoto}
                      allowCloud={allowCloudPhoto}
                    />
                  </div>
                  <div
                    onClick={() => {
                      if (!canEdit) return
                      setEditingItem(item)
                      setModalOpen(true)
                    }}
                    className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 ${canEdit ? 'cursor-pointer' : ''}`}
                  >
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                      {item.category}
                    </span>
                    <span className="font-mono text-slate-500">
                      #{item.barcode || item.sku}
                    </span>
                    {st.hasStockTracking && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-bold ${
                          st.isTrueLowStock
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        M:{st.main} G:{st.godown} (Σ{st.total})
                      </span>
                    )}
                    {isOwner && typeof item.purchaseCost === 'number' && item.purchaseCost > 0 && (
                      <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-bold text-amber-800">
                        Cost: {formatRs(item.purchaseCost)}
                      </span>
                    )}
                    {item.warranty && (
                      <span className="inline-flex items-center gap-1 text-teal-700">
                        <ShieldCheck className="h-3 w-3" />
                        {item.warranty}
                      </span>
                    )}
                  </div>
                  {st.isGodownAlert && (
                    <div className="mt-1.5 inline-block rounded-lg bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                      Main Shop mein kam/0 hai, Godown mein {st.godown} pare hain — mangwa lein.
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="text-right">
                    <div className="tabular-nums text-sm font-extrabold text-slate-900">
                      {item.price > 0 ? formatRs(item.price) : (
                        <span className="text-xs font-semibold text-slate-400">Open price</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAddToCart(item)}
                    aria-label={`Add ${item.name} to Register cart`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#146356] text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-95"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      <ItemFormModal
        open={modalOpen}
        item={editingItem}
        existingCategories={categories}
        allowCloudPhoto={allowCloudPhoto}
        isOwner={isOwner}
        onClose={() => setModalOpen(false)}
        onSave={onSaveItem}
        onDelete={canDelete ? onDeleteItem : undefined}
      />

      <BulkAddCatalogModal
        open={bulkOpen}
        existingCategories={categories}
        onClose={() => setBulkOpen(false)}
        onSaveItems={(items) => onBulkSaveItems(items)}
      />

      <RapidScanModal
        open={scanOpen}
        catalog={activeCatalog}
        onClose={() => setScanOpen(false)}
        onSaveScanItem={onRapidScanItem}
      />

      <CsvImportModal
        open={csvOpen}
        isOwner={isOwner}
        onClose={() => setCsvOpen(false)}
        onImportItems={(items, loc) => onBulkSaveItems(items, loc)}
      />
    </div>
  )
}
