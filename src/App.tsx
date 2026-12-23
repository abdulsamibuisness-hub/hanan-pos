import {
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  WifiOff,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Toast, type ToastMessage } from './components/Toast'
import { ditherImageToMonochrome } from './lib/dithering'
import { printViaLanOrFallback } from './lib/escpos'
import { formatInvoiceNumber, generateId } from './lib/format'
import { shareReceiptImage } from './lib/receiptExport'
import { DEFAULT_SETTINGS } from './lib/seedData'
import {
  loadAllData,
  resetAllData,
  saveDraft,
  saveItems,
  saveReceipts,
  saveSettings,
} from './lib/storage'
import { ItemsTab } from './tabs/ItemsTab'
import { ReceiptsTab } from './tabs/ReceiptsTab'
import { RegisterTab } from './tabs/RegisterTab'
import { SettingsTab } from './tabs/SettingsTab'
import type {
  CartItem,
  CatalogItem,
  PaymentMethod,
  Receipt,
  ReceiptStatus,
  ShopSettings,
  TabId,
} from './types'

const TABS: { id: TabId; label: string; icon: typeof ShoppingCart }[] = [
  { id: 'register', label: 'Register', icon: ShoppingCart },
  { id: 'items', label: 'Items', icon: Package },
  { id: 'receipts', label: 'Receipts', icon: ReceiptText },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function App() {
  const [hydrated, setHydrated] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('register')
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS)

  // Current active bill (draft)
  const [cart, setCart] = useState<CartItem[]>([])
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash')
  const [salesman, setSalesman] = useState<string>(DEFAULT_SETTINGS.defaultSalesman)
  const [customTotal, setCustomTotal] = useState<number | null>(null)

  const [isDithering, setIsDithering] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'error' = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      setToast({ id: Date.now(), text, tone })
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200)
    },
    [],
  )

  // Initial offline hydration
  useEffect(() => {
    let active = true
    loadAllData().then((data) => {
      if (!active) return
      setCatalog(data.items)
      setReceipts(data.receipts)
      setSettings(data.settings)
      if (data.draft) {
        setCart(data.draft.items || [])
        setPaymentMethod(data.draft.paymentMethod || 'Cash')
        setSalesman(data.draft.salesman || data.settings.defaultSalesman)
        setCustomTotal(data.draft.customTotal ?? null)
      } else {
        setSalesman(data.settings.defaultSalesman || data.settings.salesmen[0])
      }
      setHydrated(true)
    })
    return () => {
      active = false
    }
  }, [])

  // Persist changes to IndexedDB + localStorage
  useEffect(() => {
    if (!hydrated) return
    void saveItems(catalog)
  }, [catalog, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveReceipts(receipts)
  }, [receipts, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveSettings(settings)
  }, [settings, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveDraft({ items: cart, paymentMethod, salesman, customTotal })
  }, [cart, paymentMethod, salesman, customTotal, hydrated])

  // Keep valid salesman selected if staff list changes
  useEffect(() => {
    if (settings.salesmen.length > 0 && !settings.salesmen.includes(salesman)) {
      setSalesman(settings.defaultSalesman || settings.salesmen[0])
    }
  }, [settings.salesmen, settings.defaultSalesman, salesman])

  // Live 1-bit monochrome logo dithering pipeline
  useEffect(() => {
    if (!hydrated || !settings.originalLogoUrl) return
    let cancelled = false
    setIsDithering(true)
    ditherImageToMonochrome(settings.originalLogoUrl, {
      targetWidth: 220,
      threshold: settings.ditherThreshold,
      mode: settings.ditherMode,
    })
      .then((res) => {
        if (cancelled) return
        setSettings((prev) =>
          prev.ditheredLogoUrl === res.dataUrl
            ? prev
            : { ...prev, ditheredLogoUrl: res.dataUrl },
        )
      })
      .catch(() => {
        // Fallback keeps original logo with grayscale contrast filter
      })
      .finally(() => {
        if (!cancelled) setIsDithering(false)
      })
    return () => {
      cancelled = true
    }
  }, [hydrated, settings.originalLogoUrl, settings.ditherThreshold, settings.ditherMode])

  const nextInvoiceNumber = useMemo(
    () => formatInvoiceNumber(settings.invoicePrefix, settings.nextInvoiceSeq),
    [settings.invoicePrefix, settings.nextInvoiceSeq],
  )

  const totalCartPcs = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart])

  const handleUpdateSettings = useCallback((patch: Partial<ShopSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  // Cart Operations
  const handleAddCatalogItem = useCallback(
    (item: CatalogItem) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.itemId === item.id && c.price === item.price)
        if (existing) {
          return prev.map((c) => (c.id === existing.id ? { ...c, qty: c.qty + 1 } : c))
        }
        return [
          ...prev,
          {
            id: generateId('cart'),
            itemId: item.id,
            name: item.name,
            price: item.price,
            qty: 1,
            warranty: item.warranty,
          },
        ]
      })
      showToast(`Added ${item.name}`, 'success')
    },
    [showToast],
  )

  const handleAddCartItems = useCallback(
    (items: CartItem[]) => {
      setCart((prev) => [...prev, ...items])
      showToast(`Added ${items.length} item${items.length > 1 ? 's' : ''} to bill`, 'success')
    },
    [showToast],
  )

  const handleQuickAddItem = useCallback(
    (payload: {
      name: string
      price: number
      qty: number
      saveToCatalog: boolean
      category: string
    }) => {
      let createdCatalogId: string | undefined
      if (payload.saveToCatalog) {
        const newItem: CatalogItem = {
          id: generateId('itm'),
          name: payload.name,
          price: payload.price,
          category: payload.category,
          sku: `QK-${Date.now().toString().slice(-4)}`,
          updatedAt: Date.now(),
        }
        createdCatalogId = newItem.id
        setCatalog((prev) => [newItem, ...prev])
      }
      setCart((prev) => [
        ...prev,
        {
          id: generateId('cart'),
          itemId: createdCatalogId,
          name: payload.name,
          price: payload.price,
          qty: payload.qty,
        },
      ])
      showToast(
        payload.saveToCatalog
          ? `Added & saved "${payload.name}" to catalog`
          : `Added "${payload.name}" to bill`,
        'success',
      )
    },
    [showToast],
  )

  const handleUpdateCartItem = useCallback(
    (id: string, patch: Partial<Pick<CartItem, 'price' | 'qty' | 'name'>>) => {
      setCart((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
    },
    [],
  )

  const handleRemoveCartItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const handleClearCart = useCallback(() => {
    setCart([])
    setCustomTotal(null)
    showToast('Bill cleared.', 'info')
  }, [showToast])

  const buildCurrentReceipt = useCallback(
    (status: ReceiptStatus): Receipt => {
      const subtotal = Math.round(cart.reduce((s, i) => s + i.price * i.qty, 0))
      const total = customTotal !== null ? Math.max(0, Math.min(customTotal, subtotal)) : subtotal
      return {
        id: generateId('rcp'),
        invoiceNumber: nextInvoiceNumber,
        createdAt: Date.now(),
        salesman: salesman || settings.salesmen[0] || 'Staff',
        paymentMethod,
        items: cart.map((i) => ({ ...i })),
        subtotal,
        discount: Math.max(0, subtotal - total),
        total,
        status,
        paperWidthMm: settings.paper.widthMm,
        marginMm: settings.paper.marginMm,
      }
    },
    [cart, customTotal, nextInvoiceNumber, salesman, paymentMethod, settings],
  )

  const commitReceipt = useCallback(
    (receipt: Receipt, clearAfter: boolean) => {
      setReceipts((prev) => [receipt, ...prev])
      setSettings((prev) => ({ ...prev, nextInvoiceSeq: prev.nextInvoiceSeq + 1 }))
      if (clearAfter) {
        setCart([])
        setCustomTotal(null)
      }
    },
    [],
  )

  const handleSaveBill = useCallback(() => {
    if (cart.length === 0) return
    const receipt = buildCurrentReceipt('Saved')
    commitReceipt(receipt, true)
    showToast(`Saved bill ${receipt.invoiceNumber}`, 'success')
  }, [cart.length, buildCurrentReceipt, commitReceipt, showToast])

  const handlePrintLan = useCallback(
    async (receiptNode: HTMLElement | null) => {
      if (cart.length === 0) return
      const draftReceipt = buildCurrentReceipt('Sent to Print')
      const result = await printViaLanOrFallback(draftReceipt, settings, {
        allowBrowserDialog: Boolean(receiptNode),
      })
      const finalReceipt: Receipt = { ...draftReceipt, status: result.status }
      commitReceipt(finalReceipt, false)
      showToast(result.message, result.ok ? 'success' : 'error')
    },
    [cart.length, buildCurrentReceipt, settings, commitReceipt, showToast],
  )

  const handleShareReceipt = useCallback(
    async (receiptNode: HTMLElement | null) => {
      if (cart.length === 0) return
      const draftReceipt = buildCurrentReceipt('Shared')
      try {
        const res = await shareReceiptImage(receiptNode, draftReceipt, settings)
        if (res.ok) {
          commitReceipt(draftReceipt, false)
          showToast(res.message, 'success')
        } else {
          showToast(res.message, 'info')
        }
      } catch {
        showToast('Could not export receipt image. Try opening Receipt Preview.', 'error')
      }
    },
    [cart.length, buildCurrentReceipt, settings, commitReceipt, showToast],
  )

  // Past Receipt Actions
  const handleReprint = useCallback(
    async (receipt: Receipt) => {
      const result = await printViaLanOrFallback(receipt, settings, {
        allowBrowserDialog: true,
      })
      setReceipts((prev) =>
        prev.map((r) => (r.id === receipt.id ? { ...r, status: result.status } : r)),
      )
      showToast(result.message, result.ok ? 'success' : 'error')
    },
    [settings, showToast],
  )

  const handleReshare = useCallback(
    async (receipt: Receipt, node: HTMLElement | null) => {
      try {
        const res = await shareReceiptImage(node, receipt, settings)
        if (res.ok) {
          setReceipts((prev) =>
            prev.map((r) => (r.id === receipt.id ? { ...r, status: 'Shared' } : r)),
          )
          showToast(res.message, 'success')
        }
      } catch {
        showToast('Failed to export receipt image.', 'error')
      }
    },
    [settings, showToast],
  )

  const handleDeleteReceipt = useCallback(
    (id: string) => {
      setReceipts((prev) => prev.filter((r) => r.id !== id))
      showToast('Receipt removed from history.', 'info')
    },
    [showToast],
  )

  // Catalog Actions
  const handleSaveCatalogItem = useCallback(
    (item: CatalogItem) => {
      setCatalog((prev) => {
        const exists = prev.some((i) => i.id === item.id)
        return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev]
      })
      showToast(`Saved "${item.name}"`, 'success')
    },
    [showToast],
  )

  const handleDeleteCatalogItem = useCallback(
    (id: string) => {
      setCatalog((prev) => prev.filter((i) => i.id !== id))
      showToast('Item deleted from catalog.', 'info')
    },
    [showToast],
  )

  const handleTestPrint = useCallback(async () => {
    const dummyReceipt: Receipt = {
      id: 'test-print',
      invoiceNumber: 'TEST-PRINT',
      createdAt: Date.now(),
      salesman: salesman || settings.defaultSalesman,
      paymentMethod: 'Cash',
      items: [],
      subtotal: 0,
      discount: 0,
      total: 0,
      status: 'Sent to Print',
      paperWidthMm: settings.paper.widthMm,
      marginMm: settings.paper.marginMm,
    }
    const result = await printViaLanOrFallback(dummyReceipt, settings, {
      isTestPrint: true,
      allowBrowserDialog: false,
    })
    showToast(result.message, result.ok ? 'success' : 'error')
  }, [salesman, settings, showToast])

  const handleResetAllData = useCallback(async () => {
    const fresh = await resetAllData()
    setCatalog(fresh.items)
    setReceipts(fresh.receipts)
    setSettings(fresh.settings)
    setCart([])
    setCustomTotal(null)
    setSalesman(fresh.settings.defaultSalesman)
    showToast('Restored default shop items, receipts & settings.', 'success')
  }, [showToast])

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F7] text-[#0F172A]">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Top App Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:h-16 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={settings.ditheredLogoUrl || settings.originalLogoUrl}
              alt="Hanan Crockery Centre"
              className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[15px]">
                {settings.shortName}
              </h1>
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500">
                <span className="truncate font-mono">{nextInvoiceNumber}</span>
                <span>•</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700">
                  <WifiOff className="h-2.5 w-2.5" />
                  Offline Ready
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  {id === 'register' && totalCartPcs > 0 && (
                    <span className="tabular-nums ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-extrabold text-white">
                      {totalCartPcs}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Paper / Printer indicator badge */}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 sm:inline-flex"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {settings.paper.widthMm}mm • {settings.printer.ip}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!hydrated ? (
          <div className="flex h-64 items-center justify-center text-sm font-medium text-slate-500">
            Loading offline store...
          </div>
        ) : activeTab === 'register' ? (
          <RegisterTab
            catalog={catalog}
            cart={cart}
            paymentMethod={paymentMethod}
            salesman={salesman}
            customTotal={customTotal}
            invoiceNumber={nextInvoiceNumber}
            settings={settings}
            onAddCatalogItem={handleAddCatalogItem}
            onAddCartItems={handleAddCartItems}
            onQuickAddItem={handleQuickAddItem}
            onUpdateCartItem={handleUpdateCartItem}
            onRemoveCartItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onChangePaymentMethod={setPaymentMethod}
            onChangeSalesman={setSalesman}
            onChangeCustomTotal={setCustomTotal}
            onSaveBill={handleSaveBill}
            onPrintLan={handlePrintLan}
            onShareReceipt={handleShareReceipt}
          />
        ) : activeTab === 'items' ? (
          <ItemsTab
            catalog={catalog}
            onSaveItem={handleSaveCatalogItem}
            onDeleteItem={handleDeleteCatalogItem}
            onQuickAddToCart={handleAddCatalogItem}
          />
        ) : activeTab === 'receipts' ? (
          <ReceiptsTab
            receipts={receipts}
            settings={settings}
            onReprint={handleReprint}
            onReshare={handleReshare}
            onDeleteReceipt={handleDeleteReceipt}
          />
        ) : (
          <SettingsTab
            settings={settings}
            isDithering={isDithering}
            onUpdateSettings={handleUpdateSettings}
            onTestPrint={handleTestPrint}
            onResetAllData={handleResetAllData}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom 4-Tab Navigation */}
      <nav
        aria-label="Bottom tab navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/98 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="mx-auto grid h-[62px] max-w-lg grid-cols-4 items-center px-2">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                  active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                  {id === 'register' && totalCartPcs > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-700 px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                      {totalCartPcs}
                    </span>
                  )}
                </div>
                <span className={`text-[10.5px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-teal-700" />
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default App
