import { Check, FolderTree, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CatalogItem, ProductCategory } from '../../types'

interface CategoryManagerModalProps {
  open: boolean
  categories: ProductCategory[]
  catalog: CatalogItem[]
  onClose: () => void
  onAddCategory: (name: string) => void
  onRenameCategory: (oldName: string, newName: string) => void
  onDeleteCategory: (name: string) => void
  onAddSubCategory: (categoryName: string, subName: string) => void
  onRenameSubCategory: (categoryName: string, oldSub: string, newSub: string) => void
  onDeleteSubCategory: (categoryName: string, subName: string) => void
}

export function CategoryManagerModal({
  open,
  categories,
  catalog,
  onClose,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddSubCategory,
  onRenameSubCategory,
  onDeleteSubCategory,
}: CategoryManagerModalProps) {
  const [newCat, setNewCat] = useState('')
  const [editingCat, setEditingCat] = useState<string | null>(null)
  const [editCatDraft, setEditCatDraft] = useState('')
  const [subDrafts, setSubDrafts] = useState<Record<string, string>>({})
  const [editingSub, setEditingSub] = useState<{ cat: string; sub: string } | null>(null)
  const [editSubDraft, setEditSubDraft] = useState('')

  const counts = useMemo(() => {
    const catCount = new Map<string, number>()
    const subCount = new Map<string, number>()
    for (const item of catalog) {
      if (item.deletedAt) continue
      const cKey = (item.category || 'General').trim().toLowerCase()
      catCount.set(cKey, (catCount.get(cKey) ?? 0) + 1)
      if (item.subCategory?.trim()) {
        const sKey = `${cKey}::${item.subCategory.trim().toLowerCase()}`
        subCount.set(sKey, (subCount.get(sKey) ?? 0) + 1)
      }
    }
    return { catCount, subCount }
  }, [catalog])

  if (!open) return null

  const submitNewCategory = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newCat.trim()
    if (!clean) return
    onAddCategory(clean)
    setNewCat('')
  }

  const submitRenameCategory = (oldName: string) => {
    const clean = editCatDraft.trim()
    setEditingCat(null)
    if (!clean || clean.toLowerCase() === oldName.trim().toLowerCase()) return
    onRenameCategory(oldName, clean)
  }

  const submitNewSub = (catName: string) => {
    const clean = (subDrafts[catName] || '').trim()
    if (!clean) return
    onAddSubCategory(catName, clean)
    setSubDrafts((prev) => ({ ...prev, [catName]: '' }))
  }

  const submitRenameSub = (catName: string, oldSub: string) => {
    const clean = editSubDraft.trim()
    setEditingSub(null)
    if (!clean || clean.toLowerCase() === oldSub.trim().toLowerCase()) return
    onRenameSubCategory(catName, oldSub, clean)
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-up flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
              <FolderTree className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Categories &amp; Sub-Categories
              </h2>
              <p className="text-xs text-slate-500">
                Add, edit ya delete karein — products safe rahenge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close categories manager"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Add new category bar */}
        <form onSubmit={submitNewCategory} className="flex gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <input
            type="text"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Nayi Category likhein (e.g., Steel, Electronics)..."
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newCat.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-[#146356] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#0F4E44] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {categories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs font-semibold text-slate-500">
              Abhi koi category nahi hai — upar se add karein.
            </div>
          ) : (
            categories.map((cat) => {
              const cKey = cat.name.trim().toLowerCase()
              const itemCount = counts.catCount.get(cKey) ?? 0
              const isEditingThisCat = editingCat === cat.name
              return (
                <div
                  key={cat.name}
                  className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    {isEditingThisCat ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editCatDraft}
                          onChange={(e) => setEditCatDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              submitRenameCategory(cat.name)
                            } else if (e.key === 'Escape') {
                              setEditingCat(null)
                            }
                          }}
                          className="h-8 min-w-0 flex-1 rounded-lg border border-[#146356] bg-white px-2 text-xs font-bold text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => submitRenameCategory(cat.name)}
                          aria-label="Save category name"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#146356] text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCat(null)}
                          aria-label="Cancel rename"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-extrabold text-slate-900">
                            {cat.name}
                          </span>
                          <span className="tabular-nums shrink-0 rounded-full bg-[#E2EFEA] px-2 py-0.5 text-[10px] font-bold text-[#146356]">
                            {itemCount} items
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(cat.name)
                              setEditCatDraft(cat.name)
                            }}
                            title="Rename category"
                            aria-label={`Rename ${cat.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#146356]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const msg =
                                itemCount > 0
                                  ? `"${cat.name}" delete karein? Iske ${itemCount} items "General" mein shift ho jayenge (delete nahi honge).`
                                  : `"${cat.name}" category delete karein?`
                              if (window.confirm(msg)) onDeleteCategory(cat.name)
                            }}
                            title="Delete category"
                            aria-label={`Delete ${cat.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Sub-categories pills */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {cat.subCategories.map((sub) => {
                      const isEditingThisSub =
                        editingSub?.cat === cat.name && editingSub?.sub === sub
                      const sCount =
                        counts.subCount.get(`${cKey}::${sub.trim().toLowerCase()}`) ?? 0
                      if (isEditingThisSub) {
                        return (
                          <div key={sub} className="inline-flex items-center gap-1 rounded-lg border border-[#146356] bg-white p-0.5">
                            <input
                              type="text"
                              autoFocus
                              value={editSubDraft}
                              onChange={(e) => setEditSubDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  submitRenameSub(cat.name, sub)
                                } else if (e.key === 'Escape') {
                                  setEditingSub(null)
                                }
                              }}
                              className="h-6 w-24 px-1.5 text-[11px] font-bold text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => submitRenameSub(cat.name, sub)}
                              className="flex h-6 w-6 items-center justify-center rounded bg-[#146356] text-white"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          </div>
                        )
                      }
                      return (
                        <span
                          key={sub}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pr-1.5 pl-2.5 text-[11px] font-bold text-slate-700"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSub({ cat: cat.name, sub })
                              setEditSubDraft(sub)
                            }}
                            title="Tap to rename sub-category"
                            className="hover:text-[#146356]"
                          >
                            {sub}
                            {sCount > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-slate-400">
                                ({sCount})
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const msg =
                                sCount > 0
                                  ? `"${sub}" sub-category delete karein? Iske ${sCount} items se sirf sub-category hat jayegi.`
                                  : `"${sub}" sub-category delete karein?`
                              if (window.confirm(msg)) onDeleteSubCategory(cat.name, sub)
                            }}
                            aria-label={`Delete sub-category ${sub}`}
                            className="flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      )
                    })}

                    {/* Inline quick add sub-category */}
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={subDrafts[cat.name] || ''}
                        onChange={(e) =>
                          setSubDrafts((prev) => ({ ...prev, [cat.name]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            submitNewSub(cat.name)
                          }
                        }}
                        placeholder="+ Sub-category"
                        className="h-7 w-28 rounded-full border border-dashed border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 placeholder:text-slate-400 focus:border-[#146356] focus:outline-none"
                      />
                      {(subDrafts[cat.name] || '').trim() && (
                        <button
                          type="button"
                          onClick={() => submitNewSub(cat.name)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#146356] text-white"
                          aria-label={`Add sub-category to ${cat.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="border-t border-slate-100 p-3.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full rounded-2xl bg-[#146356] text-xs font-extrabold text-white shadow-xs hover:bg-[#0F4E44]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
