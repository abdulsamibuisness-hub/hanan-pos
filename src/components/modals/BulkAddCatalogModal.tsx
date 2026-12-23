import { ListPlus, Sparkles, X } from 'lucide-react'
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
}

function parseCatalogLines(text: string): ParsedCatalogLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((raw) => {
      // Optional trailing price: "dinner set 5500" or "tea set - 4200"
      const priceMatch = raw.match(/^(.+?)\s+(?:[-=@]\s*)?(?:rs\.?\s*)?(\d{1,7})$/i)
      if (priceMatch) {
        return {
          name: priceMatch[1].trim(),
          price: Math.max(0, parseInt(priceMatch[2], 10) || 0),
        }
      }
      return { name: raw, price: 0 }
    })
    .filter((l) => l.name.length > 0)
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
  const [category, setCategory] = useState(categories[0] || 'Crockery')

  const parsed = useMemo(() => parseCatalogLines(text), [text])

  if (!open) return null

  const handleSave = () => {
    if (parsed.length === 0) return
    const now = Date.now()
    const created: CatalogItem[] = parsed.map((line, idx) => ({
      id: generateId('itm'),
      name: line.name,
      category,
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ListPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 id="bulk-catalog-title" className="text-base font-bold text-slate-900">
                Bulk Add to Items Catalog
              </h2>
              <p className="text-xs text-slate-500">
                Har line aik permanent item ke taur par catalog mein save hogi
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
              htmlFor="bulk-cat-select"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Category for these items
            </label>
            <select
              id="bulk-cat-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bulk-cat-textarea"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Items List (one per line)
            </label>
            <textarea
              id="bulk-cat-textarea"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`6 Pcs Cup Chinni\nFruit Tokri Golden 1200\nBowl Set - 2500\nDonga Set`}
              autoFocus
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>Price optional hai (khali chhorein to Rs. 0 save hoga)</span>
              <button
                type="button"
                onClick={() =>
                  setText('6 Pcs Cup Chinni\nFruit Tokri Golden 1200\nBowl Set - 2500\nDonga Set')
                }
                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800"
              >
                <Sparkles className="h-3 w-3" />
                Fill example
              </button>
            </div>
          </div>

          {parsed.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Will save {parsed.length} permanent item{parsed.length > 1 ? 's' : ''} in{' '}
                <span className="text-teal-700">{category}</span>
              </div>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {parsed.map((line, i) => (
                  <li
                    key={`${line.name}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70"
                  >
                    <span className="truncate font-semibold text-slate-800">{line.name}</span>
                    <span className="tabular-nums shrink-0 font-bold text-slate-900">
                      {line.price > 0 ? formatRs(line.price) : 'Rs. 0'}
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
            className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.length === 0}
            onClick={handleSave}
            className="h-12 flex-[1.6] rounded-2xl bg-teal-700 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:bg-slate-300"
          >
            Save {parsed.length > 0 ? `${parsed.length} Items` : 'to Catalog'}
          </button>
        </div>
      </div>
    </div>
  )
}
