import {
  Building2,
  Edit3,
  History,
  PackagePlus,
  Plus,
  Printer,
  Search,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { BarcodePrintModal } from '../components/modals/BarcodePrintModal'
import { ItemFormModal } from '../components/modals/ItemFormModal'
import { ACCOUNT_CHANNELS } from '../lib/financeHelpers'
import { formatAmountPlain, formatRs, generateId, getPktDateKey, matchesSearchQuery, sanitizeNumberInput } from '../lib/format'
import type { BarcodeLabelItem } from '../lib/zebraBarcode'
import type {
  AccountChannel,
  CatalogItem,
  ProductCategory,
  PurchaseGrn,
  PurchaseGrnItem,
  Supplier,
} from '../types'

interface PurchasesTabProps {
  suppliers: Supplier[]
  grns: PurchaseGrn[]
  catalog: CatalogItem[]
  categoryDefs: ProductCategory[]
  companies: string[]
  shopShortName: string
  nextGrnNumber: string
  actorName: string
  allowCloudPhoto?: boolean
  onSaveSupplier: (supplier: Supplier) => void
  onDeleteSupplier: (id: string) => void
  onSaveGrn: (grn: PurchaseGrn, isEdit: boolean, oldGrn?: PurchaseGrn) => void
  onDeleteGrn: (grn: PurchaseGrn) => void
  onSaveCatalogItem: (item: CatalogItem) => void
  onQuickAddCategory?: (name: string) => void
  onQuickAddSubCategory?: (cat: string, sub: string) => void
  onQuickAddCompany?: (name: string) => void
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export function PurchasesTab({
  suppliers,
  grns,
  catalog,
  categoryDefs,
  companies,
  shopShortName,
  nextGrnNumber,
  actorName,
  allowCloudPhoto = true,
  onSaveSupplier,
  onDeleteSupplier,
  onSaveGrn,
  onDeleteGrn,
  onSaveCatalogItem,
  onQuickAddCategory,
  onQuickAddSubCategory,
  onQuickAddCompany,
  onToast,
}: PurchasesTabProps) {
  const [subTab, setSubTab] = useState<'grn' | 'history' | 'suppliers'>('grn')

  // GRN Form State
  const [editingGrn, setEditingGrn] = useState<PurchaseGrn | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('')
  const [dateKey, setDateKey] = useState(() => getPktDateKey(Date.now()))
  const [location, setLocation] = useState<'main' | 'godown'>('main')
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Udhaar' | 'Transfer'>('Udhaar')
  const [transferChannel, setTransferChannel] = useState<AccountChannel>('jazzcash')
  const [paidInput, setPaidInput] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<PurchaseGrnItem[]>([])

  // Product Search / Quick Create inside GRN
  const [productQuery, setProductQuery] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [newItemModalOpen, setNewItemModalOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // History Filters
  const [historySearch, setHistorySearch] = useState('')
  const [historySupplierFilter, setHistorySupplierFilter] = useState('all')
  const [historyLocFilter, setHistoryLocFilter] = useState<'all' | 'main' | 'godown'>('all')
  const [deleteConfirmGrn, setDeleteConfirmGrn] = useState<PurchaseGrn | null>(null)

  // Supplier Modal
  const [supplierModalOpen, setSupplierModalOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [supName, setSupName] = useState('')
  const [supPhone, setSupPhone] = useState('')
  const [supCompany, setSupCompany] = useState('')
  const [supCity, setSupCity] = useState('')
  const [supAddress, setSupAddress] = useState('')
  const [supOpening, setSupOpening] = useState('')
  const [supNotes, setSupNotes] = useState('')
  const [supSearch, setSupSearch] = useState('')

  // Zebra Barcode Print Modal
  const [barcodeModal, setBarcodeModal] = useState<{
    grnNumber: string
    items: BarcodeLabelItem[]
  } | null>(null)

  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])
  const activeGrns = useMemo(
    () =>
      grns
        .filter((g) => !g.deletedAt)
        .sort((a, b) => (b.dateKey.localeCompare(a.dateKey) || b.createdAt - a.createdAt)),
    [grns],
  )

  const searchResults = useMemo(() => {
    const q = productQuery.trim()
    if (!q) return []
    return activeCatalog
      .filter((i) => matchesSearchQuery([i.name, i.company, i.barcode, i.sku, i.category], q))
      .slice(0, 10)
  }, [activeCatalog, productQuery])

  const totalQty = useMemo(
    () => items.reduce((s, r) => s + Math.max(0, Math.round(r.qty || 0)), 0),
    [items],
  )
  const totalAmount = useMemo(
    () => Math.round(items.reduce((s, r) => s + Math.max(0, Math.round(r.qty * r.costPrice)), 0)),
    [items],
  )
  const paidNum =
    paymentMethod === 'Udhaar'
      ? Math.min(totalAmount, Math.max(0, Math.round(sanitizeNumberInput(paidInput))))
      : totalAmount
  const remainingBalance = Math.max(0, totalAmount - paidNum)

  const resetGrnForm = () => {
    setEditingGrn(null)
    setSupplierId('')
    setSupplierInvoiceNo('')
    setDateKey(getPktDateKey(Date.now()))
    setLocation('main')
    setPaymentMethod('Udhaar')
    setTransferChannel('jazzcash')
    setPaidInput('')
    setNotes('')
    setItems([])
    setProductQuery('')
    setDropdownOpen(false)
  }

  const addCatalogItemToGrn = (cat: CatalogItem) => {
    const code = (cat.barcode || cat.sku || '').trim() || `IT-${Date.now().toString().slice(-4)}`
    setItems((prev) => {
      const existingIdx = prev.findIndex((r) => r.itemId && r.itemId === cat.id)
      if (existingIdx >= 0) {
        return prev.map((r, i) =>
          i === existingIdx
            ? { ...r, qty: r.qty + 1, lineTotal: (r.qty + 1) * r.costPrice }
            : r,
        )
      }
      const cost = Math.max(0, Math.round(cat.purchaseCost || 0))
      return [
        ...prev,
        {
          id: generateId('grni'),
          itemId: cat.id,
          barcode: code,
          sku: cat.sku,
          name: cat.name,
          category: cat.category,
          company: cat.company,
          qty: 1,
          costPrice: cost,
          salePrice: Math.max(0, Math.round(cat.price || 0)),
          lineTotal: cost,
        },
      ]
    })
    setProductQuery('')
    setDropdownOpen(false)
    window.setTimeout(() => searchInputRef.current?.focus(), 20)
  }

  const updateLine = (idx: number, patch: Partial<Pick<PurchaseGrnItem, 'qty' | 'costPrice' | 'salePrice'>>) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row
        const nextQty = patch.qty !== undefined ? Math.max(1, Math.round(patch.qty)) : row.qty
        const nextCost = patch.costPrice !== undefined ? Math.max(0, Math.round(patch.costPrice)) : row.costPrice
        const nextSale = patch.salePrice !== undefined ? Math.max(0, Math.round(patch.salePrice)) : row.salePrice
        return {
          ...row,
          qty: nextQty,
          costPrice: nextCost,
          salePrice: nextSale,
          lineTotal: nextQty * nextCost,
        }
      }),
    )
  }

  const openBarcodePrintForGrn = (grn: { grnNumber: string; items: PurchaseGrnItem[] }) => {
    setBarcodeModal({
      grnNumber: grn.grnNumber,
      items: grn.items.map((it) => ({
        id: it.id,
        barcode: it.barcode || it.sku || it.name,
        name: it.name,
        salePrice: it.salePrice,
        qty: it.qty,
        company: it.company,
      })),
    })
  }

  const handleSaveGrn = (printBarcodesAfter: boolean) => {
    const selectedSup = suppliers.find((s) => s.id === supplierId)
    if (!selectedSup) {
      onToast?.('Pehle Supplier / Purchaser select karein (ya + Add karein).', 'error')
      return
    }
    if (items.length === 0) {
      onToast?.('GRN mein kam az kam 1 product add karein.', 'error')
      return
    }
    const now = Date.now()
    const cleanItems: PurchaseGrnItem[] = items.map((r) => ({
      ...r,
      qty: Math.max(1, Math.round(r.qty)),
      costPrice: Math.max(0, Math.round(r.costPrice)),
      salePrice: Math.max(0, Math.round(r.salePrice)),
      lineTotal: Math.max(1, Math.round(r.qty)) * Math.max(0, Math.round(r.costPrice)),
    }))
    const finalTotal = cleanItems.reduce((s, r) => s + r.lineTotal, 0)
    const finalQty = cleanItems.reduce((s, r) => s + r.qty, 0)
    const finalPaid =
      paymentMethod === 'Udhaar'
        ? Math.min(finalTotal, Math.max(0, Math.round(sanitizeNumberInput(paidInput))))
        : finalTotal

    const grn: PurchaseGrn = {
      id: editingGrn?.id ?? generateId('grn'),
      grnNumber: editingGrn?.grnNumber ?? nextGrnNumber,
      supplierId: selectedSup.id,
      supplierName: selectedSup.name,
      supplierInvoiceNo: supplierInvoiceNo.trim() || undefined,
      location,
      dateKey,
      paymentMethod,
      transferChannel: paymentMethod === 'Transfer' ? transferChannel : undefined,
      paidAmount: finalPaid,
      totalAmount: finalTotal,
      remainingBalance: Math.max(0, finalTotal - finalPaid),
      totalQty: finalQty,
      notes: notes.trim() || undefined,
      items: cleanItems,
      createdByName: editingGrn?.createdByName ?? actorName,
      createdAt: editingGrn?.createdAt ?? now,
      updatedAt: now,
    }

    onSaveGrn(grn, Boolean(editingGrn), editingGrn || undefined)
    if (printBarcodesAfter) {
      openBarcodePrintForGrn(grn)
    }
    resetGrnForm()
    setSubTab('history')
  }

  const startEditGrn = (grn: PurchaseGrn) => {
    setEditingGrn(grn)
    setSupplierId(grn.supplierId)
    setSupplierInvoiceNo(grn.supplierInvoiceNo || '')
    setDateKey(grn.dateKey)
    setLocation(grn.location)
    setPaymentMethod(grn.paymentMethod)
    setTransferChannel(grn.transferChannel || 'jazzcash')
    setPaidInput(grn.paymentMethod === 'Udhaar' && grn.paidAmount > 0 ? String(grn.paidAmount) : '')
    setNotes(grn.notes || '')
    setItems(grn.items.map((it) => ({ ...it })))
    setSubTab('grn')
  }

  const openAddSupplier = () => {
    setEditingSupplier(null)
    setSupName('')
    setSupPhone('')
    setSupCompany('')
    setSupCity('')
    setSupAddress('')
    setSupOpening('')
    setSupNotes('')
    setSupplierModalOpen(true)
  }

  const openEditSupplier = (sup: Supplier) => {
    setEditingSupplier(sup)
    setSupName(sup.name)
    setSupPhone(sup.phone || '')
    setSupCompany(sup.company || '')
    setSupCity(sup.city || '')
    setSupAddress(sup.address || '')
    setSupOpening(sup.openingBalance ? String(sup.openingBalance) : '')
    setSupNotes(sup.notes || '')
    setSupplierModalOpen(true)
  }

  const handleSaveSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = supName.trim()
    if (!cleanName) return
    const now = Date.now()
    const sup: Supplier = {
      id: editingSupplier?.id ?? generateId('sup'),
      name: cleanName,
      phone: supPhone.trim() || undefined,
      company: supCompany.trim() || undefined,
      city: supCity.trim() || undefined,
      address: supAddress.trim() || undefined,
      notes: supNotes.trim() || undefined,
      openingBalance: supOpening.trim()
        ? Math.max(0, Math.round(sanitizeNumberInput(supOpening)))
        : undefined,
      createdAt: editingSupplier?.createdAt ?? now,
      updatedAt: now,
    }
    onSaveSupplier(sup)
    setSupplierId(sup.id)
    setSupplierModalOpen(false)
  }

  // Stats for History & Suppliers
  const filteredGrns = useMemo(() => {
    return activeGrns.filter((g) => {
      if (historySupplierFilter !== 'all' && g.supplierId !== historySupplierFilter) return false
      if (historyLocFilter !== 'all' && g.location !== historyLocFilter) return false
      if (!historySearch.trim()) return true
      return matchesSearchQuery(
        [
          g.grnNumber,
          g.supplierInvoiceNo,
          g.supplierName,
          g.notes,
          ...g.items.map((i) => `${i.name} ${i.barcode}`),
        ],
        historySearch,
      )
    })
  }, [activeGrns, historySupplierFilter, historyLocFilter, historySearch])

  const historyTotals = useMemo(
    () =>
      filteredGrns.reduce(
        (acc, g) => ({
          amount: acc.amount + g.totalAmount,
          paid: acc.paid + g.paidAmount,
          due: acc.due + g.remainingBalance,
          qty: acc.qty + g.totalQty,
        }),
        { amount: 0, paid: 0, due: 0, qty: 0 },
      ),
    [filteredGrns],
  )

  const supplierStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number; paid: number; due: number }>()
    for (const g of activeGrns) {
      const cur = map.get(g.supplierId) || { count: 0, total: 0, paid: 0, due: 0 }
      cur.count += 1
      cur.total += g.totalAmount
      cur.paid += g.paidAmount
      cur.due += g.remainingBalance
      map.set(g.supplierId, cur)
    }
    return map
  }, [activeGrns])

  const filteredSuppliers = useMemo(() => {
    const q = supSearch.trim()
    return suppliers.filter((s) => !q || matchesSearchQuery([s.name, s.phone, s.company, s.city], q))
  }, [suppliers, supSearch])

  const totalSupplierPayable = useMemo(
    () =>
      suppliers.reduce(
        (s, sup) => s + (sup.openingBalance || 0) + (supplierStats.get(sup.id)?.due || 0),
        0,
      ),
    [suppliers, supplierStats],
  )

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
            <Truck className="h-5 w-5 text-[#146356]" />
            Purchase &amp; GRN
          </h2>
          <p className="text-xs text-slate-500">
            Suppliers, Goods Received Note (Plaza/Godown stock auto-add) &amp; Zebra 38×28mm Barcodes
          </p>
        </div>
        <div className="flex gap-1.5 rounded-2xl border border-[#E5E2D9] bg-white p-1 shadow-2xs">
          {[
            { id: 'grn' as const, label: editingGrn ? `Edit ${editingGrn.grnNumber}` : 'New GRN', icon: PackagePlus },
            { id: 'history' as const, label: `History (${activeGrns.length})`, icon: History },
            { id: 'suppliers' as const, label: `Suppliers (${suppliers.length})`, icon: Users },
          ].map((t) => {
            const Icon = t.icon
            const active = subTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition ${
                  active ? 'bg-[#146356] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ===== TAB 1: NEW / EDIT GRN ===== */}
      {subTab === 'grn' && (
        <div className="space-y-3.5">
          {editingGrn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950">
              <span>
                Editing <strong>{editingGrn.grnNumber}</strong> — save karne par purana stock reverse hoke naya stock auto-adjust hoga!
              </span>
              <button
                type="button"
                onClick={resetGrnForm}
                className="rounded-lg bg-amber-200 px-2.5 py-1 text-[11px] font-extrabold text-amber-950 hover:bg-amber-300"
              >
                Cancel Edit
              </button>
            </div>
          )}

          {/* Header Details Card */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs md:grid-cols-12">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-bold uppercase text-slate-500">GRN #</label>
              <div className="flex h-10 items-center rounded-xl border border-[#B8D2C8] bg-[#E2EFEA]/70 px-3 font-mono text-sm font-black text-[#0F4E44]">
                {editingGrn?.grnNumber || nextGrnNumber}
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[10.5px] font-bold uppercase text-slate-500">
                Supplier / Purchaser *
              </label>
              <div className="flex gap-1.5">
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                >
                  <option value="">Select Supplier…</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.company ? ` (${s.company})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={openAddSupplier}
                  title="Naya Supplier add karein"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8D2C8] bg-[#E2EFEA] text-[#146356] hover:bg-[#146356] hover:text-white"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-bold uppercase text-slate-500">
                Vendor Bill #
              </label>
              <input
                type="text"
                value={supplierInvoiceNo}
                onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                placeholder="e.g. INV-402"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-bold uppercase text-slate-500">Date</label>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-bold uppercase text-slate-500">
                Receive In
              </label>
              <div className="grid h-10 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setLocation('main')}
                  className={`rounded-lg text-[11px] font-extrabold transition ${
                    location === 'main' ? 'bg-[#146356] text-white' : 'text-slate-600'
                  }`}
                >
                  Plaza (P)
                </button>
                <button
                  type="button"
                  onClick={() => setLocation('godown')}
                  className={`rounded-lg text-[11px] font-extrabold transition ${
                    location === 'godown' ? 'bg-sky-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Godown
                </button>
              </div>
            </div>
          </div>

          {/* Search & Scan Products Bar */}
          <div className="relative rounded-2xl border border-[#E5E2D9] bg-white p-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#146356]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={productQuery}
                  onFocus={() => {
                    if (productQuery.trim()) setDropdownOpen(true)
                  }}
                  onChange={(e) => {
                    const val = e.target.value
                    setProductQuery(val)
                    setDropdownOpen(val.trim().length > 0)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && productQuery.trim()) {
                      e.preventDefault()
                      const q = productQuery.trim().toLowerCase()
                      const exact = activeCatalog.find(
                        (i) =>
                          (i.barcode || '').toLowerCase() === q ||
                          (i.sku || '').toLowerCase() === q ||
                          i.name.toLowerCase() === q,
                      )
                      const pick = exact || searchResults[0]
                      if (pick) addCatalogItemToGrn(pick)
                      else setNewItemModalOpen(true)
                    } else if (e.key === 'Escape') {
                      setDropdownOpen(false)
                    }
                  }}
                  placeholder="Barcode scan karein ya product naam likhein…"
                  className="h-11 w-full rounded-xl border-2 border-[#146356]/50 bg-[#F6F4EE]/40 pr-8 pl-9 text-sm font-semibold focus:border-[#146356] focus:bg-white focus:outline-none"
                />
                {productQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductQuery('')
                      setDropdownOpen(false)
                    }}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNewItemModalOpen(true)}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#FBEAD6] px-3.5 text-xs font-extrabold text-[#8E5615] ring-1 ring-[#ECCDA5] hover:bg-[#F5DDC0]"
              >
                <Plus className="h-4 w-4" />
                New Product
              </button>
            </div>

            {dropdownOpen && productQuery.trim().length > 0 && (
              <div className="absolute inset-x-3 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-[#D4D1C7] bg-white p-1.5 shadow-2xl">
                {searchResults.length === 0 ? (
                  <div className="flex items-center justify-between px-3 py-3 text-xs text-slate-500">
                    <span>&quot;{productQuery}&quot; nahi mila</span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setDropdownOpen(false)
                        setNewItemModalOpen(true)
                      }}
                      className="rounded-lg bg-[#146356] px-2.5 py-1 font-bold text-white"
                    >
                      + Create Product
                    </button>
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        addCatalogItemToGrn(item)
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-[#E2EFEA]"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">{item.name}</div>
                        <div className="font-mono text-[10.5px] text-slate-500">
                          {item.barcode || item.sku}
                          {item.company ? ` • ${item.company}` : ''} • P:{item.stockByLocation?.main ?? 0} G:{item.stockByLocation?.godown ?? 0}
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-[11px] font-bold">
                        <div className="text-amber-800">Cost: {formatRs(item.purchaseCost || 0)}</div>
                        <div className="text-[#146356]">Sale: {formatRs(item.price || 0)}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* GRN Line Items Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="bg-[#146356] text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                  <tr>
                    <th className="w-10 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Product &amp; Barcode</th>
                    <th className="w-24 px-3 py-2.5 text-center">Qty</th>
                    <th className="w-28 px-3 py-2.5 text-right">Cost Rate</th>
                    <th className="w-28 px-3 py-2.5 text-right">Sale Price</th>
                    <th className="w-28 px-3 py-2.5 text-right">Line Total</th>
                    <th className="w-12 px-2 py-2.5 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">
                        Upar barcode scan karein ya product naam likh kar GRN items add karein.
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-[#FAF9F5]">
                        <td className="tabular-nums px-3 py-2 text-center font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-bold text-slate-900">{row.name}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">
                            {row.barcode}{row.company ? ` • ${row.company}` : ''}
                          </div>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="1"
                            inputMode="numeric"
                            value={row.qty}
                            onChange={(e) =>
                              updateLine(idx, { qty: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                            }
                            className="tabular-nums h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 text-center text-xs font-extrabold focus:border-[#146356] focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            value={row.costPrice === 0 ? '' : row.costPrice}
                            placeholder="0"
                            onChange={(e) =>
                              updateLine(idx, { costPrice: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                            }
                            className="tabular-nums h-9 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2 text-right text-xs font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            value={row.salePrice === 0 ? '' : row.salePrice}
                            placeholder="0"
                            onChange={(e) =>
                              updateLine(idx, { salePrice: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                            }
                            className="tabular-nums h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 text-right text-xs font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="tabular-nums px-3 py-2 text-right font-black text-[#146356]">
                          {formatRs(row.lineTotal)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment & Save Footer */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-bold uppercase text-slate-500">Payment:</span>
                {(['Udhaar', 'Cash', 'Transfer'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`h-9 rounded-xl px-3.5 text-xs font-extrabold transition ${
                      paymentMethod === m
                        ? m === 'Udhaar'
                          ? 'bg-amber-500 text-white'
                          : 'bg-[#146356] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
                {paymentMethod === 'Transfer' && (
                  <select
                    value={transferChannel}
                    onChange={(e) => setTransferChannel(e.target.value as AccountChannel)}
                    className="h-9 rounded-xl border border-sky-300 bg-sky-50 px-2.5 text-xs font-bold text-sky-900"
                  >
                    {ACCOUNT_CHANNELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {paymentMethod === 'Udhaar' && (
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    placeholder="Abhi Paid (Rs., optional)"
                    className="tabular-nums h-10 rounded-xl border border-amber-300 bg-amber-50/40 px-3 text-xs font-bold"
                  />
                )}
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes / Bilty # / Remarks (optional)"
                  className={`h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium ${
                    paymentMethod === 'Udhaar' ? '' : 'sm:col-span-2'
                  }`}
                />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2.5 lg:col-span-5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-100 p-2">
                  <div className="text-[9.5px] font-bold uppercase text-slate-500">Total Pcs</div>
                  <div className="tabular-nums text-sm font-black text-slate-900">{formatAmountPlain(totalQty)}</div>
                </div>
                <div className="rounded-xl bg-[#E2EFEA] p-2">
                  <div className="text-[9.5px] font-bold uppercase text-[#146356]">Grand Total</div>
                  <div className="tabular-nums text-sm font-black text-[#0F4E44]">{formatRs(totalAmount)}</div>
                </div>
                <div className={`rounded-xl p-2 ${remainingBalance > 0 ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                  <div className={`text-[9.5px] font-bold uppercase ${remainingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {remainingBalance > 0 ? 'Payable' : 'Paid'}
                  </div>
                  <div className={`tabular-nums text-sm font-black ${remainingBalance > 0 ? 'text-rose-800' : 'text-emerald-800'}`}>
                    {formatRs(remainingBalance > 0 ? remainingBalance : paidNum)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={items.length === 0}
                  onClick={() => handleSaveGrn(false)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#146356] bg-white text-xs font-extrabold text-[#146356] hover:bg-[#E2EFEA] disabled:opacity-45"
                >
                  {editingGrn ? 'Update GRN' : 'Save GRN Only'}
                </button>
                <button
                  type="button"
                  disabled={items.length === 0}
                  onClick={() => handleSaveGrn(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#146356] text-xs font-extrabold text-white shadow-sm hover:bg-[#0F4E44] disabled:opacity-45"
                >
                  <Tag className="h-4 w-4" />
                  Save &amp; Print Barcodes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 2: GRN / INVOICE HISTORY ===== */}
      {subTab === 'history' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#146356] p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-teal-100">Total Purchases</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(historyTotals.amount)}</div>
              <div className="text-[10px] text-teal-100">{filteredGrns.length} GRNs • {historyTotals.qty} pcs</div>
            </div>
            <div className="rounded-2xl bg-emerald-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-emerald-100">Paid</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(historyTotals.paid)}</div>
            </div>
            <div className="rounded-2xl bg-amber-500 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-amber-50">Remaining / Payable</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(historyTotals.due)}</div>
            </div>
            <div className="rounded-2xl bg-slate-800 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-slate-300">Suppliers</div>
              <div className="tabular-nums mt-1 text-lg font-black">{suppliers.length}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E2D9] bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search GRN #, Vendor Inv #, Supplier, Item…"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-semibold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={historySupplierFilter}
              onChange={(e) => setHistorySupplierFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
            >
              <option value="all">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={historyLocFilter}
              onChange={(e) => setHistoryLocFilter(e.target.value as 'all' | 'main' | 'godown')}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
            >
              <option value="all">Plaza + Godown</option>
              <option value="main">Plaza (P)</option>
              <option value="godown">Godown (G)</option>
            </select>
          </div>

          {filteredGrns.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm font-semibold text-slate-500">
              Abhi koi GRN / Purchase invoice nahi mili.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredGrns.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#E2EFEA] px-2 py-0.5 font-mono text-xs font-black text-[#0F4E44]">
                        {g.grnNumber}
                      </span>
                      {g.supplierInvoiceNo && (
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                          Inv: {g.supplierInvoiceNo}
                        </span>
                      )}
                      <span className="text-sm font-extrabold text-slate-900">{g.supplierName}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          g.location === 'main'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-sky-50 text-sky-800'
                        }`}
                      >
                        {g.location === 'main' ? 'Plaza (P)' : 'Godown (G)'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                      <span>{g.dateKey}</span>
                      <span>{g.items.length} items • {g.totalQty} pcs</span>
                      <span>{g.paymentMethod}</span>
                      {g.notes && <span className="italic">{g.notes}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="mr-2 text-right">
                      <div className="tabular-nums text-sm font-black text-slate-900">
                        {formatRs(g.totalAmount)}
                      </div>
                      <div
                        className={`tabular-nums text-[10.5px] font-bold ${
                          g.remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {g.remainingBalance > 0 ? `Baqi: ${formatRs(g.remainingBalance)}` : 'Paid ✓'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBarcodePrintForGrn(g)}
                      title="Print Zebra Barcodes for all items in this GRN"
                      className="flex h-9 items-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white hover:bg-[#0F4E44]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Barcodes
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditGrn(g)}
                      title="Edit GRN"
                      className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmGrn(g)}
                      title="Delete GRN (reverse stock)"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 3: SUPPLIERS / PURCHASERS ===== */}
      {subTab === 'suppliers' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E2D9] bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={supSearch}
                onChange={(e) => setSupSearch(e.target.value)}
                placeholder="Search supplier name, phone, company, city…"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-semibold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-900">
              Total Payable: {formatRs(totalSupplierPayable)}
            </div>
            <button
              type="button"
              onClick={openAddSupplier}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Add Supplier
            </button>
          </div>

          {filteredSuppliers.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm font-semibold text-slate-500">
              Abhi koi supplier add nahi hua. Upar <strong>+ Add Supplier</strong> dabayein.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredSuppliers.map((sup) => {
                const st = supplierStats.get(sup.id) || { count: 0, total: 0, paid: 0, due: 0 }
                const payable = (sup.openingBalance || 0) + st.due
                return (
                  <div
                    key={sup.id}
                    className="rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 shrink-0 text-[#146356]" />
                          <h3 className="truncate text-sm font-extrabold text-slate-900">{sup.name}</h3>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {[sup.company, sup.city, sup.phone].filter(Boolean).join(' • ') || 'No extra details'}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSupplier(sup)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (st.count > 0) {
                              onToast?.('Is supplier ki GRNs mojood hain — pehle history check karein.', 'error')
                              return
                            }
                            onDeleteSupplier(sup.id)
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[9.5px] font-bold uppercase text-slate-400">GRNs</div>
                        <div className="tabular-nums font-black text-slate-900">{st.count}</div>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-2">
                        <div className="text-[9.5px] font-bold uppercase text-emerald-700">Total Buy</div>
                        <div className="tabular-nums font-black text-emerald-900">{formatRs(st.total)}</div>
                      </div>
                      <div className={`rounded-xl p-2 ${payable > 0 ? 'bg-rose-50' : 'bg-slate-50'}`}>
                        <div className={`text-[9.5px] font-bold uppercase ${payable > 0 ? 'text-rose-700' : 'text-slate-400'}`}>
                          Payable
                        </div>
                        <div className={`tabular-nums font-black ${payable > 0 ? 'text-rose-800' : 'text-slate-700'}`}>
                          {formatRs(payable)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        resetGrnForm()
                        setSupplierId(sup.id)
                        setSubTab('grn')
                      }}
                      className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#E2EFEA] text-xs font-extrabold text-[#146356] hover:bg-[#cfe5dc]"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      New GRN for {sup.name}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Supplier Add/Edit Modal */}
      {supplierModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSupplierModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSupplierSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-up w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingSupplier ? 'Edit Supplier' : '+ Add Supplier / Purchaser'}
              </h3>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <input
                type="text"
                required
                autoFocus
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Supplier Name *"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="Phone (03xx...)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
                />
                <input
                  type="text"
                  value={supCity}
                  onChange={(e) => setSupCity(e.target.value)}
                  placeholder="City (e.g. Lahore)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
                />
              </div>
              <input
                type="text"
                value={supCompany}
                onChange={(e) => setSupCompany(e.target.value)}
                placeholder="Company / Firm (optional)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
              />
              <input
                type="text"
                value={supAddress}
                onChange={(e) => setSupAddress(e.target.value)}
                placeholder="Address / Market (optional)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={supOpening}
                onChange={(e) => setSupOpening(e.target.value)}
                placeholder="Opening Payable Balance (optional)"
                className="tabular-nums h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
              />
              <input
                type="text"
                value={supNotes}
                onChange={(e) => setSupNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-[1.5] rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                {editingSupplier ? 'Save Changes' : 'Save Supplier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete GRN Confirmation */}
      {deleteConfirmGrn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setDeleteConfirmGrn(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Delete {deleteConfirmGrn.grnNumber}?
            </h3>
            <p className="text-xs text-slate-600">
              Is GRN ke <strong>{deleteConfirmGrn.totalQty} pcs</strong>{' '}
              <strong>{deleteConfirmGrn.location === 'main' ? 'Plaza (P)' : 'Godown (G)'}</strong> stock se reverse ho jayenge.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmGrn(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteGrn(deleteConfirmGrn)
                  setDeleteConfirmGrn(null)
                }}
                className="h-10 flex-1 rounded-xl bg-rose-600 text-xs font-extrabold text-white"
              >
                Delete GRN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Product right from GRN */}
      <ItemFormModal
        open={newItemModalOpen}
        item={null}
        existingCategories={categoryDefs.map((c) => c.name)}
        categoryDefs={categoryDefs}
        companies={companies}
        allowCloudPhoto={allowCloudPhoto}
        isOwner
        onQuickAddCategory={onQuickAddCategory}
        onQuickAddSubCategory={onQuickAddSubCategory}
        onQuickAddCompany={onQuickAddCompany}
        onClose={() => setNewItemModalOpen(false)}
        onSave={(newItem) => {
          onSaveCatalogItem(newItem)
          addCatalogItemToGrn(newItem)
        }}
      />

      {/* Zebra 38×28mm Single / Double Barcode Print Modal */}
      <BarcodePrintModal
        open={Boolean(barcodeModal)}
        grnNumber={barcodeModal?.grnNumber}
        items={barcodeModal?.items || []}
        shopShortName={shopShortName || 'Hanan Crockery Centre'}
        onClose={() => setBarcodeModal(null)}
        onToast={onToast}
      />
    </div>
  )
}
