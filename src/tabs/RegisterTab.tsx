import {
  Banknote,
  ChevronRight,
  CreditCard,
  Eraser,
  Landmark,
  LayoutGrid,
  List,
  ListPlus,
  Minus,
  PauseCircle,
  Pencil,
  Plus,
  PlusCircle,
  Printer,
  ReceiptText,
  RotateCcw,
  Save,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  UserRound,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ThermalReceipt } from '../components/ThermalReceipt'
import { BulkAddModal } from '../components/modals/BulkAddModal'
import { HeldBillsModal } from '../components/modals/HeldBillsModal'
import { QuickItemModal } from '../components/modals/QuickItemModal'
import { formatRs, sanitizeNumberInput } from '../lib/format'
import type {
  CartItem,
  CatalogItem,
  HeldBill,
  PaymentMethod,
  Receipt,
  ShopSettings,
} from '../types'

interface RegisterTabProps {
  catalog: CatalogItem[]
  cart: CartItem[]
  customerName: string
  paymentMethod: PaymentMethod
  salesman: string
  customTotal: number | null
  invoiceNumber: string
  heldBills: HeldBill[]
  settings: ShopSettings
  onAddCatalogItem: (item: CatalogItem) => void
  onAddCartItems: (items: CartItem[]) => void
  onQuickAddItem: (payload: {
    name: string
    price: number
    qty: number
    saveToCatalog: boolean
    category: string
  }) => void
  onUpdateCartItem: (
    id: string,
    patch: Partial<Pick<CartItem, 'price' | 'qty' | 'name' | 'warranty' | 'showWarranty'>>,
  ) => void
  onRemoveCartItem: (id: string) => void
  onClearCart: () => void
  onChangeCustomerName: (name: string) => void
  onChangePaymentMethod: (method: PaymentMethod) => void
  onChangeSalesman: (name: string) => void
  onChangeCustomTotal: (total: number | null) => void
  onHoldBill: () => void
  onResumeHeldBill: (bill: HeldBill) => void
  onDeleteHeldBill: (id: string) => void
  onSaveBill: () => void
  onPrintLan: (receiptNode: HTMLElement | null) => void
  onShareReceipt: (receiptNode: HTMLElement | null) => void
}

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'Card', label: 'Card', icon: CreditCard },
  { id: 'Transfer', label: 'Transfer', icon: Landmark },
]

export function RegisterTab({
  catalog,
  cart,
  customerName,
  paymentMethod,
  salesman,
  customTotal,
  invoiceNumber,
  heldBills,
  settings,
  onAddCatalogItem,
  onAddCartItems,
  onQuickAddItem,
  onUpdateCartItem,
  onRemoveCartItem,
  onClearCart,
  onChangeCustomerName,
  onChangePaymentMethod,
  onChangeSalesman,
  onChangeCustomTotal,
  onHoldBill,
  onResumeHeldBill,
  onDeleteHeldBill,
  onSaveBill,
  onPrintLan,
  onShareReceipt,
}: RegisterTabProps) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [heldOpen, setHeldOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [panelTab, setPanelTab] = useState<'bill' | 'receipt'>('bill')
  const [editingTotal, setEditingTotal] = useState(false)
  const [totalDraft, setTotalDraft] = useState('')

  const desktopReceiptRef = useRef<HTMLDivElement>(null)
  const mobileReceiptRef = useRef<HTMLDivElement>(null)

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(catalog.map((i) => i.category)))],
    [catalog],
  )

  const filteredCatalog = useMemo(() => {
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

  const qtyByItemId = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of cart) {
      if (c.itemId) {
        map.set(c.itemId, (map.get(c.itemId) ?? 0) + c.qty)
      }
    }
    return map
  }, [cart])

  const subtotal = useMemo(
    () => Math.round(cart.reduce((sum, i) => sum + i.price * i.qty, 0)),
    [cart],
  )
  const totalPcs = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart])
  const effectiveTotal = customTotal !== null ? Math.max(0, Math.min(customTotal, subtotal)) : subtotal
  const discount = Math.max(0, subtotal - effectiveTotal)

  const liveReceipt: Receipt = useMemo(
    () => ({
      id: 'live-preview',
      invoiceNumber,
      createdAt: Date.now(),
      customerName: customerName.trim() || undefined,
      salesman: salesman || settings.salesmen[0] || 'Staff',
      paymentMethod,
      items: cart,
      subtotal,
      discount,
      total: effectiveTotal,
      status: 'Saved',
      paperWidthMm: settings.paper.widthMm,
      marginMm: settings.paper.marginMm,
    }),
    [invoiceNumber, customerName, salesman, paymentMethod, cart, subtotal, discount, effectiveTotal, settings],
  )

  const startEditTotal = () => {
    setTotalDraft(String(effectiveTotal))
    setEditingTotal(true)
  }

  const commitEditTotal = () => {
    const val = Math.max(0, Math.round(sanitizeNumberInput(totalDraft)))
    if (val >= subtotal || totalDraft.trim() === '') {
      onChangeCustomTotal(null)
    } else {
      onChangeCustomTotal(val)
    }
    setEditingTotal(false)
  }

  const activeReceiptNode = () =>
    drawerOpen ? mobileReceiptRef.current : desktopReceiptRef.current

  const renderBillAndReceiptBody = (isMobileDrawer: boolean) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Sub-header switcher: Bill vs Thermal Receipt Preview */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-3">
        <div className="grid flex-1 grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setPanelTab('bill')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              panelTab === 'bill'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Bill ({totalPcs})
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('receipt')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              panelTab === 'receipt'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ReceiptText className="h-3.5 w-3.5" />
            Receipt Preview
          </button>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            title="Clear bill"
            aria-label="Clear current bill"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Eraser className="h-4 w-4" />
          </button>
        )}
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close bill drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {panelTab === 'bill' ? (
          <div className="space-y-3 p-4 pb-6">
            {/* Cart Items */}
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-6 text-center">
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-xs ring-1 ring-slate-200/70">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Your bill is empty</p>
                <p className="mt-1 max-w-[230px] text-xs text-slate-500">
                  Tap any catalog item, use Bulk Add, or enter a Quick Item to start billing.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs transition hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => onUpdateCartItem(item.id, { name: e.target.value })}
                          aria-label="Item name"
                          className="w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none focus:underline focus:decoration-teal-500"
                        />
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartItem(item.id, {
                                showWarranty: !item.showWarranty,
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold transition active:scale-95 ${
                              item.showWarranty
                                ? 'bg-teal-700 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {item.showWarranty
                              ? item.warranty?.trim()
                                ? `Warranty: ${item.warranty.trim()}`
                                : 'Warranty ON'
                              : '+ Warranty'}
                          </button>
                        </div>
                        {item.showWarranty && (
                          <div className="mt-2 space-y-1.5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={item.warranty || ''}
                                onChange={(e) =>
                                  onUpdateCartItem(item.id, {
                                    warranty: e.target.value,
                                    showWarranty: true,
                                  })
                                }
                                placeholder="e.g., 1 Year Motor Warranty"
                                aria-label={`Warranty for ${item.name}`}
                                className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11.5px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateCartItem(item.id, { showWarranty: false })
                                }
                                aria-label="Hide warranty from receipt"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {['1 Year Official', '6 Months', '7 Days Check'].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    onUpdateCartItem(item.id, {
                                      warranty: preset,
                                      showWarranty: true,
                                    })
                                  }
                                  className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200 transition hover:bg-teal-100"
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCartItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      {/* Inline editable Price (optional) */}
                      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-teal-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-600/15">
                        <span className="text-[11px] font-semibold text-slate-400">Rs.</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          aria-label={`Price for ${item.name}`}
                          value={item.price === 0 ? '' : item.price}
                          placeholder="Opt."
                          onChange={(e) =>
                            onUpdateCartItem(item.id, {
                              price: Math.max(0, Math.round(sanitizeNumberInput(e.target.value))),
                            })
                          }
                          className="tabular-nums w-20 bg-transparent text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>

                      {/* Inline Qty Stepper + direct input */}
                      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() =>
                            item.qty <= 1
                              ? onRemoveCartItem(item.id)
                              : onUpdateCartItem(item.id, { qty: item.qty - 1 })
                          }
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-l-xl text-slate-600 transition hover:bg-slate-200/70 active:scale-95"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          aria-label={`Quantity for ${item.name}`}
                          value={item.qty}
                          onChange={(e) =>
                            onUpdateCartItem(item.id, {
                              qty: Math.max(1, Math.round(sanitizeNumberInput(e.target.value)) || 1),
                            })
                          }
                          className="tabular-nums h-9 w-9 bg-transparent text-center text-sm font-bold text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdateCartItem(item.id, { qty: item.qty + 1 })}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-r-xl text-slate-600 transition hover:bg-slate-200/70 active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Line total */}
                      <div className="tabular-nums min-w-[74px] text-right text-sm font-extrabold text-slate-900">
                        {item.price * item.qty > 0 ? formatRs(item.price * item.qty) : '—'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Customer Name, Payment Method & Salesman */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <label
                  htmlFor={isMobileDrawer ? 'customer-mobile' : 'customer-desktop'}
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  <UserRound className="h-3 w-3" />
                  Customer Name <span className="font-normal lowercase text-slate-400">(optional)</span>
                </label>
                <input
                  id={isMobileDrawer ? 'customer-mobile' : 'customer-desktop'}
                  type="text"
                  value={customerName}
                  onChange={(e) => onChangeCustomerName(e.target.value)}
                  placeholder="Enter customer name for receipt..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Method
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_OPTIONS.map(({ id, label, icon: Icon }) => {
                    const active = paymentMethod === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangePaymentMethod(id)}
                        className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition active:scale-[0.97] ${
                          active
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor={isMobileDrawer ? 'salesman-mobile' : 'salesman-desktop'}
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  <User className="h-3 w-3" />
                  Salesman
                </label>
                <select
                  id={isMobileDrawer ? 'salesman-mobile' : 'salesman-desktop'}
                  value={salesman}
                  onChange={(e) => onChangeSalesman(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                >
                  {settings.salesmen.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Totals & Custom Grand Total (Auto-Discount) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Subtotal ({totalPcs} items)</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatRs(subtotal)}
                </span>
              </div>

              {discount > 0 && (
                <div className="mt-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    Discount (auto)
                    <button
                      type="button"
                      onClick={() => onChangeCustomTotal(null)}
                      className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Reset
                    </button>
                  </span>
                  <span className="tabular-nums font-bold text-amber-700">
                    - {formatRs(discount)}
                  </span>
                </div>
              )}

              <div className="my-3 border-t border-dashed border-slate-200" />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Grand Total
                  </div>
                  <div className="text-[10.5px] text-slate-400">
                    Tap total to apply custom discount
                  </div>
                </div>

                {editingTotal ? (
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center rounded-xl border-2 border-teal-600 bg-teal-50/40 px-2.5 py-1.5">
                      <span className="mr-1 text-xs font-bold text-teal-700">Rs.</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        autoFocus
                        value={totalDraft}
                        onChange={(e) => setTotalDraft(e.target.value)}
                        onBlur={commitEditTotal}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEditTotal()
                          if (e.key === 'Escape') setEditingTotal(false)
                        }}
                        aria-label="Custom Grand Total"
                        className="tabular-nums w-24 bg-transparent text-right text-lg font-extrabold text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={startEditTotal}
                    title="Click to set custom Grand Total and auto-calculate discount"
                    className="group flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-transparent bg-teal-50/80 px-3 py-1.5 text-right transition hover:border-teal-300 hover:bg-teal-50 disabled:cursor-default disabled:bg-slate-50"
                  >
                    <span className="tabular-nums text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                      {formatRs(effectiveTotal)}
                    </span>
                    {cart.length > 0 && (
                      <Pencil className="h-3.5 w-3.5 shrink-0 text-teal-700 opacity-70 transition group-hover:opacity-100" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#F4F5F7] px-4 py-5">
            <div className="mb-3 flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>
                Thermal {settings.paper.widthMm}mm • Margin {settings.paper.marginMm}mm
              </span>
              <span className="font-mono text-slate-600">{invoiceNumber}</span>
            </div>
            <ThermalReceipt
              ref={isMobileDrawer ? mobileReceiptRef : desktopReceiptRef}
              id={isMobileDrawer ? 'printable-thermal-receipt' : 'desktop-thermal-preview'}
              receipt={liveReceipt}
              settings={settings}
            />
          </div>
        )}
      </div>

      {/* Action Buttons Footer */}
      <div className="shrink-0 space-y-2 border-t border-slate-200 bg-white p-3.5 pb-safe">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => onPrintLan(activeReceiptNode())}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Printer className="h-4 w-4" />
            Print (LAN)
          </button>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              if (panelTab !== 'receipt') {
                setPanelTab('receipt')
                setTimeout(() => onShareReceipt(activeReceiptNode()), 120)
              } else {
                onShareReceipt(activeReceiptNode())
              }
            }}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-teal-700 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Share2 className="h-4 w-4" />
            Share Receipt
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onHoldBill()
              setDrawerOpen(false)
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 transition hover:bg-amber-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Hold Bill
          </button>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onSaveBill()
              setDrawerOpen(false)
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 transition hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Save Bill
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="mx-auto w-full max-w-7xl lg:grid lg:h-[calc(100vh-64px)] lg:grid-cols-[1fr_400px] lg:gap-5 lg:px-5 lg:py-4 xl:grid-cols-[1fr_430px]">
      {/* Left Column: Catalog Search & Quick Actions */}
      <div className="flex min-h-0 flex-col px-4 pt-3 pb-36 lg:p-0">
        {/* Search + Bulk Add + Quick Entry Toolbar */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or SKU..."
                aria-label="Search register catalog"
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex h-12 shrink-0 items-center rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  viewMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[1.2fr_1fr_auto] gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-teal-200 bg-teal-50/90 px-2.5 text-[11.5px] font-bold text-teal-800 transition hover:bg-teal-100/80 active:scale-[0.98]"
            >
              <ListPlus className="h-4 w-4 shrink-0" />
              <span className="truncate">Bulk Add List</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-2.5 text-[11.5px] font-bold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
            >
              <PlusCircle className="h-4 w-4 shrink-0 text-teal-700" />
              <span className="truncate">Quick Item</span>
            </button>
            <button
              type="button"
              onClick={() => setHeldOpen(true)}
              className={`relative flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3 text-[11.5px] font-bold transition active:scale-[0.98] ${
                heldBills.length > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <PauseCircle className="h-4 w-4 shrink-0" />
              <span>Held</span>
              {heldBills.length > 0 && (
                <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-extrabold text-white">
                  {heldBills.length}
                </span>
              )}
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
            {categories.map((cat) => {
              const active = selectedCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>

        {/* Catalog Grid / List */}
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-0.5">
          {filteredCatalog.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-700">No items match &quot;{search}&quot;</p>
              <button
                type="button"
                onClick={() => setQuickOpen(true)}
                className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white transition hover:bg-teal-800"
              >
                <PlusCircle className="h-4 w-4" />
                Add as Quick Item
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              {filteredCatalog.map((item) => {
                const inCartQty = qtyByItemId.get(item.id) ?? 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAddCatalogItem(item)}
                    className={`group relative flex min-h-[106px] flex-col justify-between rounded-2xl border p-3.5 text-left transition active:scale-[0.97] ${
                      inCartQty > 0
                        ? 'border-teal-600 bg-teal-50/40 shadow-xs ring-1 ring-teal-600/20'
                        : 'border-slate-200 bg-white shadow-2xs hover:border-teal-300 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                        {item.category}
                      </span>
                      {inCartQty > 0 && (
                        <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-teal-700 px-1.5 text-[10px] font-bold text-white">
                          {inCartQty}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 line-clamp-2 text-[13px] font-bold leading-snug text-slate-900">
                      {item.name}
                    </div>
                    <div className="mt-2.5 flex items-end justify-between gap-1">
                      <span className="tabular-nums text-sm font-extrabold text-teal-800">
                        {formatRs(item.price)}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition group-hover:bg-teal-700 group-hover:text-white">
                        <Plus className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredCatalog.map((item) => {
                const inCartQty = qtyByItemId.get(item.id) ?? 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAddCatalogItem(item)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${
                      inCartQty > 0
                        ? 'border-teal-600 bg-teal-50/40 ring-1 ring-teal-600/20'
                        : 'border-slate-200 bg-white hover:border-teal-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">
                          {item.name}
                        </span>
                        {inCartQty > 0 && (
                          <span className="tabular-nums shrink-0 rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            ×{inCartQty}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                        <span>{item.category}</span>
                        <span>•</span>
                        <span className="font-mono">{item.sku}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="tabular-nums text-sm font-extrabold text-teal-800">
                        {formatRs(item.price)}
                      </span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                        <Plus className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column (Desktop / Tablet POS Terminal) */}
      <aside className="hidden min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:flex">
        {renderBillAndReceiptBody(false)}
      </aside>

      {/* Mobile Floating Cart Summary Bar */}
      <div className="fixed inset-x-0 bottom-[74px] z-30 px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl shadow-slate-950/20 transition active:scale-[0.98]"
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600">
              <ShoppingBag className="h-5 w-5 text-white" />
              {totalPcs > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-slate-900 ring-2 ring-slate-900">
                  {totalPcs}
                </span>
              )}
            </div>
            <div className="text-left">
              <div className="text-[11px] font-medium text-slate-300">
                {cart.length === 0 ? 'Current Bill (empty)' : `${totalPcs} pcs • ${paymentMethod}`}
              </div>
              <div className="tabular-nums text-base font-extrabold leading-tight">
                {formatRs(effectiveTotal)}
                {discount > 0 && (
                  <span className="ml-1.5 text-[11px] font-semibold text-amber-300">
                    (-{formatRs(discount)})
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold">
            View Bill
            <ChevronRight className="h-4 w-4" />
          </div>
        </button>
      </div>

      {/* Mobile Slide-Up Bill & Receipt Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-950/55 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Current bill and thermal receipt"
            className="animate-slide-up flex h-[89vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center bg-white pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-slate-300" />
            </div>
            {renderBillAndReceiptBody(true)}
          </div>
        </div>
      )}

      {/* Modals */}
      <BulkAddModal
        open={bulkOpen}
        catalog={catalog}
        onClose={() => setBulkOpen(false)}
        onAddItems={(items) => {
          onAddCartItems(items)
          if (window.innerWidth < 1024) setDrawerOpen(true)
        }}
      />
      <QuickItemModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSubmit={onQuickAddItem}
      />
      <HeldBillsModal
        open={heldOpen}
        heldBills={heldBills}
        onClose={() => setHeldOpen(false)}
        onResume={(bill) => {
          onResumeHeldBill(bill)
          if (window.innerWidth < 1024) setDrawerOpen(true)
        }}
        onDelete={onDeleteHeldBill}
      />
    </div>
  )
}
