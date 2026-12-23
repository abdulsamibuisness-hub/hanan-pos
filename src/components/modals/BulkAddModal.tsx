import { ListPlus, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatRs, generateId } from '../../lib/format'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import type { CartItem, CatalogItem } from '../../types'

interface BulkAddModalProps {
  open: boolean
  catalog: CatalogItem[]
  canSaveToCatalog?: boolean
  onClose: () => void
  onAddItems: (
    items: CartItem[],
    saveOptions?: { saveToCatalog: boolean; defaultCategory: string; categoriesById: Record<string, string> },
  ) => void
}

interface ParsedLine {
  raw: string
  name: string
  qty: number
  price: number
  category: string
  matched?: CatalogItem
}

function detectCategoryHeading(line: string): string | null {
  const trimmed = line.trim()
  if (/^#\s*(.+)$/.test(trimmed)) {
    return trimmed.replace(/^#\s*/, '').replace(/:$/, '').trim() || null
  }
  if (/^\[(.+)\]$/.test(trimmed)) {
    return trimmed.slice(1, -1).trim() || null
  }
  if (/^[^0-9:]{2,50}:$/.test(trimmed)) {
    return trimmed.slice(0, -1).trim() || null
  }
  return null
}

function parseBulkLines(text: string, catalog: CatalogItem[], defaultCategory: string): ParsedLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  let activeCategory = defaultCategory.trim() || 'Crockery'
  const result: ParsedLine[] = []

  for (const raw of lines) {
    const heading = detectCategoryHeading(raw)
    if (heading) {
      activeCategory = heading
      continue
    }

    let working = raw
    let qty = 1

    // Optional leading quantity: "2x tea set"
    const qtyMatch = working.match(/^(\d+)\s*[xX×*]\s*(.+)$/)
    if (qtyMatch) {
      qty = Math.max(1, parseInt(qtyMatch[1], 10) || 1)
      working = qtyMatch[2].trim()
    }

    // Optional trailing price: "dinner set 5500" or "tea set - 4200"
    let explicitPrice: number | null = null
    const priceMatch = working.match(/^(.+?)\s+(?:[-=@]\s*)?(?:rs\.?\s*)?(\d{2,7})$/i)
    if (priceMatch) {
      explicitPrice = parseInt(priceMatch[2], 10)
      working = priceMatch[1].trim()
    }

    const q = working.toLowerCase()
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2)
    const matched =
      catalog.find((c) => c.name.toLowerCase() === q) ||
      catalog.find((c) => c.name.toLowerCase().includes(q)) ||
      (tokens.length > 0
        ? catalog.find((c) => {
            const hay = `${c.name} ${c.category} ${c.sku}`.toLowerCase()
            return tokens.every((t) => hay.includes(t))
          })
        : undefined) ||
      catalog.find((c) => q.length >= 3 && c.category.toLowerCase().includes(q))

    result.push({
      raw,
      name: matched && !explicitPrice ? matched.name : working || matched?.name || raw,
      qty,
      price: explicitPrice ?? matched?.price ?? 0,
      category: matched?.category || activeCategory,
      matched,
    })
  }

  return result
}

export function BulkAddModal({
  open,
  catalog,
  canSaveToCatalog = true,
  onClose,
  onAddItems,
}: BulkAddModalProps) {
  const categories = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...catalog.map((i) => i.category)])),
    [catalog],
  )
  const [text, setText] = useState('')
  const [saveToCatalog, setSaveToCatalog] = useState(false)
  const [defaultCategory, setDefaultCategory] = useState(categories[0] || 'Crockery')

  const parsed = useMemo(
    () => parseBulkLines(text, catalog, defaultCategory),
    [text, catalog, defaultCategory],
  )
  const matchedCount = parsed.filter((p) => p.matched).length
  const newCount = parsed.filter((p) => !p.matched).length

  if (!open) return null

  const handleAdd = () => {
    if (parsed.length === 0) return
    const categoriesById: Record<string, string> = {}
    const cartItems: CartItem[] = parsed.map((line) => {
      const id = generateId('cart')
      categoriesById[id] = line.category
      return {
        id,
        itemId: line.matched?.id,
        name: line.name,
        price: line.price,
        qty: line.qty,
        warranty: line.matched?.warranty,
        showWarranty: false,
      }
    })
    onAddItems(cartItems, {
      saveToCatalog: canSaveToCatalog && saveToCatalog,
      defaultCategory,
      categoriesById,
    })
    setText('')
    setSaveToCatalog(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-add-title"
        className="animate-slide-up flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ListPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 id="bulk-add-title" className="text-base font-bold text-slate-900">
                Add Item List to Bill
              </h2>
              <p className="text-xs text-slate-500">
                Default: bill only. Repeated lines stay separate QTY 1 rows.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk add modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label
              htmlFor="bulk-textarea"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Item List (one per line)
            </label>
            <textarea
              id="bulk-textarea"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`dinner set\ndinner set\nGlassware:\nwater set 1950\n6 cup chinni`}
              autoFocus
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Tip: Category heading ke liye &quot;Glassware:&quot; likhein</span>
              <button
                type="button"
                onClick={() => setText('dinner set\ntea set\nGlassware:\nwater set 1950')}
                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800"
              >
                <Sparkles className="h-3 w-3" />
                Fill example
              </button>
            </div>
          </div>

          {canSaveToCatalog && (
            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-[#146356]/40 hover:bg-[#E2EFEA]/40">
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(e) => setSaveToCatalog(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-[#146356]"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    Also save new items to Items catalog{' '}
                    {newCount > 0 && <span className="text-[#146356]">({newCount} new)</span>}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Unchecked = sirf is bill mein add honge (catalog mein save nahi honge)
                  </div>
                </div>
              </label>

              {saveToCatalog && (
                <select
                  value={defaultCategory}
                  onChange={(e) => setDefaultCategory(e.target.value)}
                  aria-label="Default category for newly saved items"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      Default Category: {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {parsed.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Preview ({parsed.length} row{parsed.length > 1 ? 's' : ''})
                </span>
                <span className="font-medium text-teal-700">
                  {matchedCount} matched • {newCount} custom
                </span>
              </div>
              <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {parsed.map((line, i) => (
                  <li
                    key={`${line.raw}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-800">
                        {line.qty > 1 && <span className="mr-1 text-teal-700">{line.qty}×</span>}
                        {line.name}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        {line.matched
                          ? `Catalog match • ${line.category}`
                          : `Custom • ${line.category}`}
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-bold text-slate-900">
                      {line.price > 0 ? formatRs(line.price * line.qty) : `QTY ${line.qty}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={handleAdd}
            className="h-12 flex-[1.6] rounded-2xl bg-[#146356] text-sm font-bold text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {saveToCatalog && newCount > 0
              ? `Add & Save (${parsed.length})`
              : `Add ${parsed.length > 0 ? `${parsed.length} to Bill` : 'to Bill'}`}
          </button>
        </div>
      </div>
    </div>
  )
}
