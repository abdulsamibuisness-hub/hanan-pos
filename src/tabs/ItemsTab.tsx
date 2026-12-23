import { ListPlus, PackagePlus, Pencil, Plus, Search, ShieldCheck, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BulkAddCatalogModal } from '../components/modals/BulkAddCatalogModal'
import { ItemFormModal } from '../components/modals/ItemFormModal'
import { formatRs } from '../lib/format'
import type { CatalogItem } from '../types'

interface ItemsTabProps {
  catalog: CatalogItem[]
  canAdd?: boolean
  canEdit?: boolean
  canDelete?: boolean
  onSaveItem: (item: CatalogItem) => void
  onBulkSaveItems: (items: CatalogItem[]) => void
  onDeleteItem: (id: string) => void
  onQuickAddToCart: (item: CatalogItem) => void
}

export function ItemsTab({
  catalog,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  onSaveItem,
  onBulkSaveItems,
  onDeleteItem,
  onQuickAddToCart,
}: ItemsTabProps) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null)

  const categories = useMemo(
    () => Array.from(new Set(catalog.map((i) => i.category))),
    [catalog],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return catalog.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory
      if (!catMatch) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q)
      )
    })
  }, [catalog, search, selectedCategory])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Items Catalog
          </h2>
          <p className="text-xs text-slate-500">
            {catalog.length} saved product{catalog.length === 1 ? '' : 's'} • Tap + to add to bill
          </p>
        </div>
        {!canAdd ? (
          <span className="inline-flex h-9 items-center rounded-full bg-sky-50 px-3 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
            Synced from Owner
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="flex h-11 items-center gap-1.5 rounded-2xl border border-[#ECCDA5] bg-[#FBEAD6] px-3.5 text-xs font-bold text-[#1C211E] transition hover:bg-[#F5DDC0] active:scale-[0.97]"
            >
              <ListPlus className="h-4 w-4" />
              Bulk Add
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null)
                setModalOpen(true)
              }}
              className="flex h-11 items-center gap-1.5 rounded-2xl bg-teal-700 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.97]"
            >
              <PackagePlus className="h-4 w-4" />
              Add Item
            </button>
          </div>
        )}
      </div>

      {/* Search & Category Filters */}
      <div className="mt-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or SKU..."
            aria-label="Search catalog items"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear item search"
              className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product List */}
      <div className="mt-4 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700">No items found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try a different search or add a new item to your catalog.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-slate-300"
            >
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return
                  setEditingItem(item)
                  setModalOpen(true)
                }}
                className="min-w-0 flex-1 text-left disabled:cursor-default"
              >
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-slate-900">
                    {item.name}
                  </span>
                  {canEdit && <Pencil className="h-3 w-3 shrink-0 text-slate-300" />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                    {item.category}
                  </span>
                  <span className="font-mono text-slate-500">SKU: {item.sku}</span>
                  {item.warranty && (
                    <span className="inline-flex items-center gap-1 text-teal-700">
                      <ShieldCheck className="h-3 w-3" />
                      {item.warranty}
                    </span>
                  )}
                </div>
              </button>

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
                  title="Add to Register bill"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs transition hover:bg-teal-800 active:scale-95"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ItemFormModal
        open={modalOpen}
        item={editingItem}
        existingCategories={categories}
        onClose={() => setModalOpen(false)}
        onSave={onSaveItem}
        onDelete={canDelete ? onDeleteItem : undefined}
      />

      <BulkAddCatalogModal
        open={bulkOpen}
        existingCategories={categories}
        onClose={() => setBulkOpen(false)}
        onSaveItems={onBulkSaveItems}
      />
    </div>
  )
}
