import { FolderPlus, ListPlus, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatRs, generateId } from '../../lib/format'
import { DEFAULT_CATEGORIES } from '../../lib/seedData'
import type { CatalogItem } from '../../types'

interface BulkAddCatalogModalProps {
  open: boolean
  existingCategories: string[]
  onClose: () => void
  onSaveItems: (items: CatalogItem[]) => void
}

interface ParsedCatalogLine {
  name: string
  price: number
  category: string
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

function parseCategoryBulkLines(text: string, defaultCategory: string): ParsedCatalogLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  let activeCategory = defaultCategory.trim() || 'Crockery'
  const result: ParsedCatalogLine[] = []

  for (const raw of lines) {
    const heading = detectCategoryHeading(raw)
    if (heading) {
      activeCategory = heading
      continue
    }

    // Optional trailing price: "dinner set 5500" or "tea set - 4200"
    const priceMatch = raw.match(/^(.+?)\s+(?:[-=@]\s*)?(?:rs\.?\s*)?(\d{1,7})$/i)
    if (priceMatch) {
      const name = priceMatch[1].trim()
      if (name) {
        result.push({
          name,
          price: Math.max(0, parseInt(priceMatch[2], 10) || 0),
          category: activeCategory,
        })
      }
    } else {
      result.push({
        name: raw,
        price: 0,
        category: activeCategory,
      })
    }
  }

  return result
}

export function BulkAddCatalogModal({
  open,
  existingCategories,
  onClose,
  onSaveItems,
}: BulkAddCatalogModalProps) {
  const categories = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...existingCategories])),
    [existingCategories],
  )
  const [text, setText] = useState('')
  const [defaultCategory, setDefaultCategory] = useState(categories[0] || 'Crockery')

  const parsed = useMemo(
    () => parseCategoryBulkLines(text, defaultCategory),
    [text, defaultCategory],
  )

  const groupedPreview = useMemo(() => {
    const map = new Map<string, ParsedCatalogLine[]>()
    for (const item of parsed) {
      const list = map.get(item.category) ?? []
      list.push(item)
      map.set(item.category, list)
    }
    return Array.from(map.entries())
  }, [parsed])

  if (!open) return null

  const handleSave = () => {
    if (parsed.length === 0) return
    const now = Date.now()
    const created: CatalogItem[] = parsed.map((line, idx) => ({
      id: generateId('itm'),
      name: line.name,
      category: line.category,
      sku: `BK-${String(now).slice(-4)}-${idx + 1}`,
      price: line.price,
      updatedAt: now + idx,
    }))
    onSaveItems(created)
    setText('')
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
        aria-labelledby="bulk-catalog-title"
        className="animate-slide-up flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBEAD6] text-[#8E5615]">
              <ListPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 id="bulk-catalog-title" className="text-base font-bold text-slate-900">
                Category-Wise Bulk Save (Catalog)
              </h2>
              <p className="text-xs text-slate-500">
                Har item apni category mein permanent Items catalog mein save hoga
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk add catalog modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label
              htmlFor="bulk-cat-default"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Default Category (type or pick)
            </label>
            <input
              id="bulk-cat-default"
              type="text"
              list="bulk-cat-datalist"
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value)}
              placeholder="e.g., Dinner Sets"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
            />
            <datalist id="bulk-cat-datalist">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDefaultCategory(c)}
                  className={`h-7 shrink-0 rounded-full px-3 text-[11px] font-bold transition ${
                    defaultCategory === c
                      ? 'bg-[#146356] text-white'
                      : 'bg-[#FBEAD6]/70 text-[#8E5615] hover:bg-[#FBEAD6]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="bulk-cat-textarea"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Items List (category heading ke liye end mein &quot;:&quot; lagayein)
            </label>
            <textarea
              id="bulk-cat-textarea"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Dinner Sets:\nBone China 72 Pcs 18500\nMelamine 42 Pcs 7800\n\nGlassware:\nWater Set 1950\n6 Pcs Cup Chinni`}
              autoFocus
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#146356] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#146356]/15"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Tip: &quot;Glassware:&quot; likh kar neeche items daalein. Price optional hai.</span>
              <button
                type="button"
                onClick={() =>
                  setText(
                    'Dinner Sets:\nBone China 72 Pcs 18500\nMelamine 42 Pcs 7800\n\nGlassware:\nWater Set 1950\n6 Pcs Cup Chinni',
                  )
                }
                className="inline-flex items-center gap-1 font-semibold text-[#146356] hover:underline"
              >
                <Sparkles className="h-3 w-3" />
                Fill example
              </button>
            </div>
          </div>

          {groupedPreview.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 text-xs font-bold text-slate-700">
                Preview: {parsed.length} permanent item{parsed.length > 1 ? 's' : ''} in{' '}
                {groupedPreview.length} categor{groupedPreview.length > 1 ? 'ies' : 'y'}
              </div>
              <div className="max-h-44 space-y-2.5 overflow-y-auto pr-1">
                {groupedPreview.map(([cat, list]) => (
                  <div key={cat}>
                    <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#FBEAD6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8E5615]">
                      <FolderPlus className="h-3 w-3" />
                      {cat} ({list.length})
                    </div>
                    <ul className="space-y-1">
                      {list.map((line, i) => (
                        <li
                          key={`${cat}-${line.name}-${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-slate-200/70"
                        >
                          <span className="truncate font-semibold text-slate-800">{line.name}</span>
                          <span className="tabular-nums shrink-0 font-bold text-[#146356]">
                            {line.price > 0 ? formatRs(line.price) : 'Rs. 0'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={handleSave}
            className="h-12 flex-[1.6] rounded-2xl bg-[#146356] text-sm font-bold text-white shadow-sm transition hover:bg-[#0F4E44] disabled:bg-slate-300"
          >
            Save {parsed.length > 0 ? `${parsed.length} Items` : 'to Catalog'}
          </button>
        </div>
      </div>
    </div>
  )
}
