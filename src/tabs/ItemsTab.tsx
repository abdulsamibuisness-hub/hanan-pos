import {
  AlertTriangle,
  FileSpreadsheet,
  FolderTree,
  LayoutGrid,
  List,
  ListPlus,
  PackagePlus,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { LazyPhotoPreview } from '../components/LazyPhotoPreview'
import { BulkAddCatalogModal } from '../components/modals/BulkAddCatalogModal'
import { CategoryManagerModal } from '../components/modals/CategoryManagerModal'
import { CsvImportModal } from '../components/modals/CsvImportModal'
import { ItemFormModal } from '../components/modals/ItemFormModal'
import { RapidScanModal } from '../components/modals/RapidScanModal'
import { formatRs, matchesSearchQuery, normalizeSearchText } from '../lib/format'
import { getSmartStockStatus } from '../lib/financeHelpers'
import type { CatalogItem, ProductCategory, StockLocationId } from '../types'

interface ItemsTabProps {
  catalog: CatalogItem[]
  categoryDefs?: ProductCategory[]
  companies?: string[]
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
  onAddCategory?: (name: string) => void
  onRenameCategory?: (oldName: string, newName: string) => void
  onDeleteCategory?: (name: string) => void
  onAddSubCategory?: (categoryName: string, subName: string) => void
  onRenameSubCategory?: (categoryName: string, oldSub: string, newSub: string) => void
  onDeleteSubCategory?: (categoryName: string, subName: string) => void
  onAddCompany?: (name: string) => void
}

export function ItemsTab({
  catalog,
  categoryDefs = [],
  companies = [],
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
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddSubCategory,
  onRenameSubCategory,
  onDeleteSubCategory,
  onAddCompany,
}: ItemsTabProps) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [lowOnly, setLowOnly] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [catManagerOpen, setCatManagerOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null)
  const [desktopView, setDesktopView] = useState<'table' | 'cards'>(() => {
    try {
      return localStorage.getItem('hanan_items_desktop_view') === 'cards' ? 'cards' : 'table'
    } catch {
      return 'table'
    }
  })

  const switchDesktopView = (mode: 'table' | 'cards') => {
    setDesktopView(mode)
    try {
      localStorage.setItem('hanan_items_desktop_view', mode)
    } catch {
      // ignore storage errors
    }
  }

  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])

  const categories = useMemo(
    () =>
      Array.from(
        new Set([
          ...categoryDefs.map((c) => c.name),
          ...activeCatalog.map((i) => i.category || 'General'),
        ]),
      ),
    [categoryDefs, activeCatalog],
  )

  const lowStockCount = useMemo(
    () =>
      activeCatalog.filter((item) => getSmartStockStatus(item, defaultLowThreshold).isTrueLowStock)
        .length,
    [activeCatalog, defaultLowThreshold],
  )

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search)
    const matched = activeCatalog.filter((item) => {
      if (!q && selectedCategory !== 'All' && (item.category || 'General') !== selectedCategory) {
        return false
      }
      if (lowOnly && !getSmartStockStatus(item, defaultLowThreshold).isTrueLowStock) {
        return false
      }
      if (!q) return true
      return matchesSearchQuery([item.name, item.company, item.barcode, item.sku, item.category, item.subCategory], q)
    })
    if (!q) return matched
    const rank = (item: CatalogItem): number => {
      const name = normalizeSearchText(item.name)
      const bc = normalizeSearchText(item.barcode)
      const sku = normalizeSearchText(item.sku)
      if (bc === q || sku === q) return 0
      if (name === q) return 1
      if (name.startsWith(q)) return 2
      if (name.split(' ').some((w) => w.startsWith(q))) return 3
      if (bc.startsWith(q) || sku.startsWith(q)) return 4
      return 5
    }
    return [...matched].sort((a, b) => {
      const diff = rank(a) - rank(b)
      if (diff !== 0) return diff
      return (a.name || '').localeCompare(b.name || '')
    })
  }, [activeCatalog, search, selectedCategory, lowOnly, defaultLowThreshold])

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-3 pb-24 lg:px-6 lg:py-5">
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
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden items-center rounded-xl border border-slate-200 bg-white p-0.5 lg:flex">
            <button
              type="button"
              onClick={() => switchDesktopView('table')}
              title="Table View"
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                desktopView === 'table'
                  ? 'bg-[#146356] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => switchDesktopView('cards')}
              title="Cards View"
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                desktopView === 'cards'
                  ? 'bg-[#146356] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
          {!canAdd ? (
            <span className="inline-flex h-9 items-center rounded-full bg-sky-50 px-3 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
              Synced from Owner
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#C5DDD4] bg-[#E2EFEA] px-3 text-xs font-bold text-[#146356]"
              >
                <ScanBarcode className="h-4 w-4" />
                Scan
              </button>
              {(isOwner || canEdit) && onAddCategory && (
                <button
                  type="button"
                  onClick={() => setCatManagerOpen(true)}
                  className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#B8D2C8] bg-[#E2EFEA] px-3 text-xs font-bold text-[#146356] transition hover:bg-[#cfe5dc]"
                >
                  <FolderTree className="h-4 w-4" />
                  Categories
                </button>
              )}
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
            </>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="mt-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
            }}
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

      {/* Desktop Products Table View (Clean, BILLTEN-inspired with Owner-only Cost) */}
      {desktopView === 'table' && filtered.length > 0 && (
        <div className="mt-4 hidden overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs lg:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-[#146356] text-[11px] font-extrabold uppercase tracking-wider text-white">
                <tr>
                  <th className="w-12 px-3 py-3 text-center">#</th>
                  <th className="w-32 px-3 py-3">Barcode</th>
                  <th className="px-3 py-3">Name</th>
                  <th className="w-40 px-3 py-3">Category</th>
                  {isOwner && <th className="w-32 px-3 py-3 text-right">Purchase Price</th>}
                  <th className="w-32 px-3 py-3 text-right">Sale Price</th>
                  <th className="w-36 px-3 py-3 text-center">Stock</th>
                  <th className="w-32 px-3 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE5] text-sm">
                {filtered.map((item, idx) => {
                  const st = getSmartStockStatus(item, defaultLowThreshold)
                  return (
                    <tr key={item.id} className="transition hover:bg-[#FAF9F5]">
                      <td className="tabular-nums px-3 py-2.5 text-center text-xs font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-600">
                        {item.barcode || item.sku}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{item.name}</span>
                          {item.company && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                              {item.company}
                            </span>
                          )}
                          <LazyPhotoPreview
                            size="xs"
                            itemId={item.id}
                            itemName={item.name}
                            hasPhoto={item.hasPhoto}
                            allowCloud={allowCloudPhoto}
                          />
                          {item.warranty && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                              <ShieldCheck className="h-3 w-3" />
                              {item.warranty}
                            </span>
                          )}
                        </div>
                        {st.isGodownAlert && (
                          <div className="mt-0.5 text-[10px] font-bold text-amber-800">
                            Godown mein {st.godown} pare hain — mangwa lein
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {item.category}
                          </span>
                          {item.subCategory && (
                            <span className="rounded-md bg-[#E2EFEA] px-1.5 py-0.5 text-[10.5px] font-bold text-[#146356]">
                              {item.subCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      {isOwner && (
                        <td className="tabular-nums px-3 py-2.5 text-right text-xs font-bold text-amber-800">
                          {typeof item.purchaseCost === 'number' && item.purchaseCost > 0
                            ? formatRs(item.purchaseCost)
                            : '—'}
                        </td>
                      )}
                      <td className="tabular-nums px-3 py-2.5 text-right font-extrabold text-[#146356]">
                        {item.price > 0 ? formatRs(item.price) : (
                          <span className="text-xs font-semibold text-slate-400">Rs. 0</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {st.hasStockTracking ? (
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              st.isTrueLowStock
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            P:{st.main} • G:{st.godown}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onQuickAddToCart(item)}
                            title="Add to Register bill"
                            aria-label={`Add ${item.name} to cart`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#146356] text-white transition hover:bg-[#0F4E44]"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item)
                                setModalOpen(true)
                              }}
                              title="Edit product"
                              aria-label={`Edit ${item.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              title="Delete product"
                              aria-label={`Delete ${item.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Clean Text-Only Product List (Always shown on Mobile; shown on Desktop in Cards View or empty state) */}
      <div className={`mt-4 space-y-2.5 ${desktopView === 'table' && filtered.length > 0 ? 'lg:hidden' : ''}`}>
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
                    {item.company && (
                      <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                        {item.company}
                      </span>
                    )}
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                      {item.category}
                    </span>
                    {item.subCategory && (
                      <span className="rounded-md bg-[#E2EFEA] px-1.5 py-0.5 font-bold text-[#146356]">
                        {item.subCategory}
                      </span>
                    )}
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
                        P:{st.main} G:{st.godown} (Σ{st.total})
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
                      Plaza mein kam/0 hai, Godown mein {st.godown} pare hain — mangwa lein.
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
        categoryDefs={categoryDefs}
        companies={companies}
        allowCloudPhoto={allowCloudPhoto}
        isOwner={isOwner}
        onQuickAddCategory={onAddCategory}
        onQuickAddSubCategory={onAddSubCategory}
        onQuickAddCompany={onAddCompany}
        onClose={() => setModalOpen(false)}
        onSave={onSaveItem}
        onDelete={canDelete ? onDeleteItem : undefined}
      />

      {onAddCategory &&
        onRenameCategory &&
        onDeleteCategory &&
        onAddSubCategory &&
        onRenameSubCategory &&
        onDeleteSubCategory && (
          <CategoryManagerModal
            open={catManagerOpen}
            categories={categoryDefs}
            catalog={catalog}
            onClose={() => setCatManagerOpen(false)}
            onAddCategory={onAddCategory}
            onRenameCategory={onRenameCategory}
            onDeleteCategory={onDeleteCategory}
            onAddSubCategory={onAddSubCategory}
            onRenameSubCategory={onRenameSubCategory}
            onDeleteSubCategory={onDeleteSubCategory}
          />
        )}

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
