import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronRight,
  FileSpreadsheet,
  GripVertical,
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
  Scale,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Target,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LazyPhotoPreview } from '../components/LazyPhotoPreview'
import { ThermalReceipt } from '../components/ThermalReceipt'
import { BulkAddModal } from '../components/modals/BulkAddModal'
import { HeldBillsModal } from '../components/modals/HeldBillsModal'
import { OutsideItemModal, type OutsideItemPayload } from '../components/modals/OutsideItemModal'
import { PrePrintConfirmModal } from '../components/modals/PrePrintConfirmModal'
import { QuickItemModal } from '../components/modals/QuickItemModal'
import { ScrapBillModal } from '../components/modals/ScrapBillModal'
import { ACCOUNT_CHANNELS, MONEY_SOURCES } from '../lib/financeHelpers'
import {
  formatAmountPlain,
  formatRs,
  getPktDateKey,
  matchesSearchQuery,
  normalizeSearchText,
  sanitizeNumberInput,
  validateUdhaarCustomer,
} from '../lib/format'
import type {
  AccountChannel,
  CartItem,
  CatalogItem,
  CustomerKhataEntry,
  HeldBill,
  MoneySource,
  PaymentMethod,
  Receipt,
  ScrapCategory,
  ScrapLineItem,
  ShopSettings,
} from '../types'

export interface StaffHistoryDay {
  dateKey: string
  label: string
  bills: number
  sales: number
  commission: number
  earning: number
}

interface StaffPersonalEarnings {
  todaySales: number
  todayBills: number
  todayCommission: number
  monthSales: number
  targetPct: number
  targetAchieved: boolean
  targetBonus: number
  totalEarning: number
  history: StaffHistoryDay[]
}

interface RegisterTabProps {
  catalog: CatalogItem[]
  cart: CartItem[]
  customerName: string
  customerPhone?: string
  paymentMethod: PaymentMethod
  transferChannel?: AccountChannel
  isUdhaar?: boolean
  isSplitPayment?: boolean
  splitCash?: number
  splitOnline?: number
  activeSalesmen?: string[]
  salesman: string
  customTotal: number | null
  advancePaid?: number | null
  billScrapItems?: ScrapLineItem[]
  cashRefundSource?: MoneySource
  scrapCategories?: ScrapCategory[]
  customerKhata?: CustomerKhataEntry[]
  invoiceNumber: string
  heldBills: HeldBill[]
  requiresApproval?: boolean
  isStaff?: boolean
  allowCloudPhoto?: boolean
  focusSearchSignal?: number
  staffEarnings?: StaffPersonalEarnings | null
  settings: ShopSettings
  onAddCatalogItem: (item: CatalogItem, insertAtIndex?: number) => void
  onAddCartItems: (
    items: CartItem[],
    saveOptions?: { saveToCatalog: boolean; defaultCategory: string; categoriesById: Record<string, string> },
    insertAtIndex?: number,
  ) => void
  onAddOutsideItem?: (payload: OutsideItemPayload, insertAtIndex?: number) => void
  onDirectScrapBuy?: (payload: {
    line: ScrapLineItem
    source: MoneySource
    customerName?: string
  }) => void
  canSaveToCatalog?: boolean
  canShare?: boolean
  onQuickAddItem: (
    payload: {
      name: string
      price: number
      qty: number
      saveToCatalog: boolean
      category: string
    },
    insertAtIndex?: number,
  ) => void
  onUpdateCartItem: (
    id: string,
    patch: Partial<Pick<CartItem, 'price' | 'qty' | 'name' | 'warranty' | 'showWarranty'>>,
  ) => void
  onMoveCartItem?: (fromIndex: number, toIndex: number) => void
  onRemoveCartItem: (id: string) => void
  onClearCart: () => void
  onChangeCustomerName: (name: string) => void
  onChangeCustomerPhone?: (phone: string) => void
  onChangePaymentMethod: (method: PaymentMethod) => void
  onChangeTransferChannel?: (channel: AccountChannel) => void
  onChangeIsUdhaar?: (val: boolean) => void
  onChangeIsSplitPayment?: (val: boolean) => void
  onChangeSplitCash?: (amount: number) => void
  onChangeSplitOnline?: (amount: number) => void
  onChangeSalesman: (name: string) => void
  onChangeCustomTotal: (total: number | null) => void
  onChangeAdvancePaid?: (amount: number | null) => void
  onChangeBillScrapItems?: (items: ScrapLineItem[]) => void
  onChangeCashRefundSource?: (src: MoneySource) => void
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
  onHoldBill: () => void
  onResumeHeldBill: (bill: HeldBill) => void
  onDeleteHeldBill: (id: string) => void
  onSaveBill: () => void
  onPrintLan: (
    receiptNode: HTMLElement | null,
    overrides?: { salesman?: string; customerName?: string; customerPhone?: string },
  ) => void
  onShareReceipt: (receiptNode: HTMLElement | null) => void
}

type PaymentUiOption = 'Cash' | 'Split' | 'Transfer'
const PAYMENT_UI_OPTIONS: PaymentUiOption[] = ['Cash', 'Split', 'Transfer']

export function RegisterTab({
  catalog,
  cart,
  customerName,
  customerPhone = '',
  paymentMethod,
  transferChannel = 'bank',
  isUdhaar = false,
  isSplitPayment = false,
  splitCash = 0,
  splitOnline = 0,
  activeSalesmen,
  salesman,
  customTotal,
  advancePaid = null,
  billScrapItems = [],
  cashRefundSource = 'upar_galla',
  scrapCategories = [],
  customerKhata = [],
  invoiceNumber,
  heldBills,
  requiresApproval = false,
  isStaff = false,
  allowCloudPhoto = true,
  focusSearchSignal = 0,
  staffEarnings = null,
  settings,
  onAddCatalogItem,
  onAddCartItems,
  onAddOutsideItem,
  onDirectScrapBuy,
  canSaveToCatalog = true,
  canShare = true,
  onQuickAddItem,
  onUpdateCartItem,
  onMoveCartItem,
  onRemoveCartItem,
  onClearCart,
  onChangeCustomerName,
  onChangeCustomerPhone,
  onChangePaymentMethod,
  onChangeTransferChannel,
  onChangeIsUdhaar,
  onChangeIsSplitPayment,
  onChangeSplitCash,
  onChangeSplitOnline,
  onChangeSalesman,
  onChangeCustomTotal,
  onChangeAdvancePaid,
  onChangeBillScrapItems,
  onChangeCashRefundSource,
  onToast,
  onHoldBill,
  onResumeHeldBill,
  onDeleteHeldBill,
  onSaveBill,
  onPrintLan,
  onShareReceipt,
}: RegisterTabProps) {
  const [search, setSearch] = useState('')
  const billingSalesmen = useMemo(() => {
    const base = activeSalesmen && activeSalesmen.length > 0 ? activeSalesmen : settings.salesmen
    return base.length > 0 ? base : ['Counter']
  }, [activeSalesmen, settings.salesmen])
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [quickInitialName, setQuickInitialName] = useState('')
  const searchNavigatedRef = useRef(false)
  const [outsideOpen, setOutsideOpen] = useState(false)
  const [scrapModalMode, setScrapModalMode] = useState<'exchange' | 'buy' | null>(null)
  const [heldOpen, setHeldOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [panelTab, setPanelTab] = useState<'bill' | 'receipt'>('bill')
  const [editingNameId, setEditingNameId] = useState<string | null>(null)
  const [expandedWarrantyId, setExpandedWarrantyId] = useState<string | null>(null)
  const [paidInput, setPaidInput] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyDays, setHistoryDays] = useState<6 | 7 | 14>(6)
  const [desktopLayout, setDesktopLayout] = useState<'invoice' | 'cards'>(() => {
    try {
      return localStorage.getItem('hanan_register_desktop_layout') === 'cards' ? 'cards' : 'invoice'
    } catch {
      return 'invoice'
    }
  })
  const [invoiceSearchOpen, setInvoiceSearchOpen] = useState(false)
  const [highlightIdx, setHighlightIdx] = useState(-1)
  const [mobileSearchFocused, setMobileSearchFocused] = useState(false)
  const [prePrintOpen, setPrePrintOpen] = useState(false)
  const [insertAfterIndex, setInsertAfterIndex] = useState<number | null>(null)
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const pendingPrintNodeRef = useRef<HTMLElement | null>(null)

  const desktopReceiptRef = useRef<HTMLDivElement>(null)
  const mobileReceiptRef = useRef<HTMLDivElement>(null)
  const invoiceSearchRef = useRef<HTMLInputElement>(null)
  const mobileSearchRef = useRef<HTMLInputElement>(null)
  const invoiceSearchWrapRef = useRef<HTMLDivElement>(null)
  const cashReceivedRef = useRef<HTMLInputElement>(null)
  const printBtnRef = useRef<HTMLButtonElement>(null)
  const mobileCustomerNameRef = useRef<HTMLInputElement>(null)
  const mobileCustomerPhoneRef = useRef<HTMLInputElement>(null)
  const desktopCustomerNameRef = useRef<HTMLInputElement>(null)
  const desktopCustomerPhoneRef = useRef<HTMLInputElement>(null)
  const lastCashTabRef = useRef<number>(0)
  const priceInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const mobileDrawerPriceRefs = useRef<(HTMLInputElement | null)[]>([])
  const desktopCardsPriceRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (insertAfterIndex !== null && (cart.length === 0 || insertAfterIndex >= cart.length)) {
      setInsertAfterIndex(null)
    }
  }, [cart.length, insertAfterIndex])

  const consumeInsertAtIndex = (): number | undefined => {
    if (insertAfterIndex === null || insertAfterIndex < 0 || insertAfterIndex >= cart.length) {
      return undefined
    }
    const target = insertAfterIndex + 1
    setInsertAfterIndex(null)
    return target
  }

  const startInsertAfter = (index: number, closeMobileDrawer = false) => {
    setInsertAfterIndex(index)
    setSearch('')
    setHighlightIdx(-1)
    searchNavigatedRef.current = false
    setInvoiceSearchOpen(false)
    if (closeMobileDrawer) {
      setDrawerOpen(false)
      window.setTimeout(() => mobileSearchRef.current?.focus({ preventScroll: true }), 80)
    } else if (typeof window !== 'undefined' && window.innerWidth >= 1024 && desktopLayout === 'invoice') {
      window.setTimeout(() => invoiceSearchRef.current?.focus(), 30)
    }
    onToast?.(`Item #${index + 1} ke baad add karne ke liye item search karein`, 'info')
  }

  const focusPriceRow = (index: number) => {
    const el = priceInputRefs.current[index]
    if (!el) return false
    setInvoiceSearchOpen(false)
    el.focus()
    el.select()
    el.scrollIntoView({ block: 'nearest' })
    return true
  }

  const handleTapMobileCatalogItem = (item: CatalogItem) => {
    const wasSearchingMobile =
      window.innerWidth < 1024 &&
      (search.trim().length > 0 || document.activeElement === mobileSearchRef.current)
    onAddCatalogItem(item, consumeInsertAtIndex())
    if (wasSearchingMobile) {
      if (search.trim().length > 0) setSearch('')
      mobileSearchRef.current?.focus({ preventScroll: true })
    }
  }

  const switchDesktopLayout = (mode: 'invoice' | 'cards') => {
    setDesktopLayout(mode)
    try {
      localStorage.setItem('hanan_register_desktop_layout', mode)
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth < 1024) return
    if (desktopLayout !== 'invoice') return
    setInvoiceSearchOpen(false)
    const id = window.setTimeout(() => {
      invoiceSearchRef.current?.focus()
    }, 60)
    return () => window.clearTimeout(id)
  }, [focusSearchSignal, desktopLayout])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'i' || e.key === 'I')) {
        e.preventDefault()
        invoiceSearchRef.current?.focus()
        setInvoiceSearchOpen(Boolean(invoiceSearchRef.current?.value.trim()))
      } else if (e.key === 'F9') {
        e.preventDefault()
        // Jump straight to Cash Received input (desktop Sale Invoice)
        if (cashReceivedRef.current) {
          setInvoiceSearchOpen(false)
          cashReceivedRef.current.focus()
          cashReceivedRef.current.select()
          cashReceivedRef.current.scrollIntoView({ block: 'nearest' })
        }
      }
    }
    const onClickOutside = (e: MouseEvent) => {
      if (
        invoiceSearchWrapRef.current &&
        !invoiceSearchWrapRef.current.contains(e.target as Node)
      ) {
        setInvoiceSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClickOutside)
    }
  }, [])

  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])
  const photoMap = useMemo(() => {
    const m = new Map<string, boolean>()
    for (const i of activeCatalog) {
      if (i.hasPhoto) m.set(i.id, true)
    }
    return m
  }, [activeCatalog])
  const stockMap = useMemo(() => {
    const m = new Map<string, { main: number; godown: number }>()
    for (const i of activeCatalog) {
      m.set(i.id, {
        main: i.stockByLocation?.main ?? 0,
        godown: i.stockByLocation?.godown ?? 0,
      })
    }
    return m
  }, [activeCatalog])

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(activeCatalog.map((i) => i.category || 'General')))],
    [activeCatalog],
  )

  const hasSearchQuery = normalizeSearchText(search).length > 0

  const filteredCatalog = useMemo(() => {
    const q = normalizeSearchText(search)
    const matched = activeCatalog.filter((item) => {
      // When user types a search query, search across ALL categories so nothing stays hidden!
      if (!q && selectedCategory !== 'All' && (item.category || 'General') !== selectedCategory) {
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
  }, [activeCatalog, search, selectedCategory])

  // Count how many separate lines exist per catalog item
  const countByItemId = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of cart) {
      if (c.itemId) {
        map.set(c.itemId, (map.get(c.itemId) ?? 0) + 1)
      }
    }
    return map
  }, [cart])

  const subtotal = useMemo(
    () => Math.round(cart.reduce((sum, i) => sum + i.price * i.qty, 0)),
    [cart],
  )
  const totalPcs = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart])
  const effectiveTotal = customTotal !== null ? Math.max(0, customTotal) : subtotal
  const discount =
    customTotal !== null && customTotal < subtotal ? Math.max(0, subtotal - customTotal) : 0
  const receiptSubtotal = effectiveTotal > subtotal ? effectiveTotal : subtotal
  const scrapCredit = useMemo(
    () => Math.round(billScrapItems.reduce((sum, s) => sum + Math.max(0, s.amount || 0), 0)),
    [billScrapItems],
  )
  const netAfterScrap = Math.max(0, effectiveTotal - scrapCredit)
  const cashRefundToCustomer = Math.max(0, scrapCredit - effectiveTotal)

  const clampedAdvance =
    advancePaid !== null && advancePaid > 0
      ? Math.min(netAfterScrap, Math.max(0, Math.round(advancePaid)))
      : 0

  const rawSplitCash = Math.max(0, Math.round(splitCash))
  const rawSplitOnline = Math.max(0, Math.round(splitOnline))
  const useSplit = isSplitPayment && !isUdhaar && (rawSplitCash > 0 || rawSplitOnline > 0)
  const effectiveSplitOnline = useSplit ? Math.min(netAfterScrap, rawSplitOnline) : 0
  const effectiveSplitCash = useSplit
    ? Math.min(Math.max(0, netAfterScrap - effectiveSplitOnline), rawSplitCash)
    : 0
  const splitEnteredTotal = rawSplitCash + rawSplitOnline

  const remainingBalance = useSplit
    ? Math.max(0, netAfterScrap - (effectiveSplitCash + effectiveSplitOnline))
    : isUdhaar
      ? Math.max(0, netAfterScrap - clampedAdvance)
      : clampedAdvance > 0
        ? Math.max(0, netAfterScrap - clampedAdvance)
        : 0

  const needsCustomerInfo = isUdhaar || remainingBalance > 0
  const ensureCustomerInfoForAction = (view: 'mobile' | 'desktop'): boolean => {
    if (!needsCustomerInfo) return true
    const check = validateUdhaarCustomer(customerName, customerPhone)
    if (check.ok) return true
    onToast?.(check.message, 'error')
    if (panelTab === 'receipt') setPanelTab('bill')
    if (view === 'mobile') setDrawerOpen(true)
    window.setTimeout(() => {
      if (view === 'mobile') {
        if (check.missingName) mobileCustomerNameRef.current?.focus()
        else mobileCustomerPhoneRef.current?.focus()
      } else {
        if (check.missingName) desktopCustomerNameRef.current?.focus()
        else desktopCustomerPhoneRef.current?.focus()
      }
    }, 60)
    return false
  }

  const cashReceivedVal = paidInput.trim() ? Math.round(sanitizeNumberInput(paidInput)) : 0
  const changeToReturn = isUdhaar
    ? 0
    : useSplit
      ? Math.max(
          0,
          rawSplitCash > Math.max(0, netAfterScrap - effectiveSplitOnline)
            ? rawSplitCash - Math.max(0, netAfterScrap - effectiveSplitOnline)
            : cashReceivedVal > effectiveSplitCash && effectiveSplitCash > 0
              ? cashReceivedVal - effectiveSplitCash
              : 0,
        )
      : cashReceivedVal > netAfterScrap && netAfterScrap > 0
        ? cashReceivedVal - netAfterScrap
        : 0

  const liveReceipt: Receipt = useMemo(() => {
    const now = Date.now()
    const liveBreakdown = useSplit
      ? [
          ...(effectiveSplitCash > 0
            ? [{ id: 'prev_cash', source: 'cash' as const, amount: effectiveSplitCash, at: now }]
            : []),
          ...(effectiveSplitOnline > 0
            ? [{ id: 'prev_on', source: transferChannel, amount: effectiveSplitOnline, at: now }]
            : []),
        ]
      : !isUdhaar && paymentMethod === 'Transfer' && netAfterScrap > 0
        ? [
            {
              id: 'prev_tr',
              source: transferChannel,
              amount: clampedAdvance > 0 ? clampedAdvance : netAfterScrap,
              at: now,
            },
          ]
        : undefined
    return {
      id: 'live-preview',
      invoiceNumber,
      createdAt: now,
      customerName: customerName.trim() || undefined,
      salesman: salesman || billingSalesmen[0] || 'Staff',
      paymentMethod: useSplit
        ? effectiveSplitOnline > effectiveSplitCash
          ? 'Transfer'
          : 'Cash'
        : paymentMethod,
      transferChannel:
        useSplit && effectiveSplitOnline > 0
          ? transferChannel
          : !useSplit && paymentMethod === 'Transfer'
            ? transferChannel
            : undefined,
      paymentBreakdown: liveBreakdown && liveBreakdown.length > 0 ? liveBreakdown : undefined,
      items: cart,
      subtotal: receiptSubtotal,
      discount,
      total: effectiveTotal,
      scrapItems: billScrapItems.length > 0 ? billScrapItems : undefined,
      scrapCredit: scrapCredit > 0 ? scrapCredit : undefined,
      cashRefundToCustomer: cashRefundToCustomer > 0 ? cashRefundToCustomer : undefined,
      cashRefundSource: cashRefundToCustomer > 0 ? cashRefundSource : undefined,
      paidAmount: useSplit
        ? effectiveSplitCash + effectiveSplitOnline
        : isUdhaar
          ? clampedAdvance
          : clampedAdvance > 0
            ? clampedAdvance
            : netAfterScrap,
      advancePaid:
        useSplit && remainingBalance > 0
          ? effectiveSplitCash + effectiveSplitOnline
          : clampedAdvance > 0
            ? clampedAdvance
            : undefined,
      remainingBalance: remainingBalance > 0 ? remainingBalance : undefined,
      note: isUdhaar && remainingBalance > 0 ? 'Udhaar' : undefined,
      status: 'Saved',
      paperWidthMm: settings.paper.widthMm,
      marginMm: settings.paper.marginMm,
    }
  }, [
    invoiceNumber,
    customerName,
    salesman,
    paymentMethod,
    transferChannel,
    useSplit,
    effectiveSplitCash,
    effectiveSplitOnline,
    cart,
    receiptSubtotal,
    discount,
    effectiveTotal,
    billScrapItems,
    scrapCredit,
    cashRefundToCustomer,
    cashRefundSource,
    isUdhaar,
    clampedAdvance,
    netAfterScrap,
    remainingBalance,
    settings,
  ])

  const activeReceiptNode = () =>
    drawerOpen ? mobileReceiptRef.current : desktopReceiptRef.current

  const handleDiscountChange = (raw: string) => {
    const d = Math.max(0, Math.round(sanitizeNumberInput(raw)))
    if (!raw.trim() || d === 0) {
      onChangeCustomTotal(null)
    } else {
      onChangeCustomTotal(Math.max(0, subtotal - d))
    }
  }

  const handleGrandTotalInput = (raw: string) => {
    if (!raw.trim()) {
      onChangeCustomTotal(null)
      return
    }
    const target = Math.max(0, Math.round(sanitizeNumberInput(raw)))
    // Allow lump-sum Grand Total even when item prices are 0 (target > subtotal)
    onChangeCustomTotal(target)
  }

  const renderBillAndReceiptBody = (isMobileDrawer: boolean) => (
    <div className="flex h-full min-h-0 flex-col bg-[#F6F4EE]">
      {/* Drawer Header matching Screenshots 2 & 3 */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2.5">
        <h2 className="text-[17px] font-bold tracking-tight text-[#1C211E]">
          {panelTab === 'bill' ? `Current Bill (${cart.length})` : 'Receipt Preview'}
        </h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPanelTab(panelTab === 'bill' ? 'receipt' : 'bill')}
            className="text-xs font-bold text-[#146356] transition hover:opacity-80"
          >
            {panelTab === 'bill' ? 'Receipt Preview' : 'Back to Bill'}
          </button>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              title="Clear bill"
              aria-label="Clear current bill"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>
          )}
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close bill drawer"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#4C5550] ring-1 ring-[#E5E2D9]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">
        {panelTab === 'bill' ? (
          <div className="space-y-3">
            {/* Cart Items Group Card — matching Screenshots 2 & 3 */}
            <div className="overflow-hidden rounded-3xl bg-white shadow-2xs ring-1 ring-[#EBE8DF]">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                  <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6F4EE] text-[#6A736E]">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-[#1C211E]">Your bill is empty</p>
                  <p className="mt-1 max-w-[230px] text-xs text-[#6A736E]">
                    Tap any item, use Add List, or add a Quick Item to start billing.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F0EDE5]">
                  {cart.map((item, idx) => {
                    const isEditingName = editingNameId === item.id
                    const isWarrantyOpen = expandedWarrantyId === item.id
                    const hasActiveWarranty = Boolean(item.showWarranty && item.warranty?.trim())
                    const lineAmt = Math.round(item.price * item.qty)
                    const toggleWarrantyOpen = () =>
                      setExpandedWarrantyId((prev) => (prev === item.id ? null : item.id))
                    const isInsertTarget = insertAfterIndex === idx
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 transition ${
                          isInsertTarget ? 'border-b-2 border-[#146356] bg-[#E2EFEA]/35' : ''
                        }`}
                        onClick={(e) => {
                          // Tapping the empty card surface toggles the Warranty editor
                          const target = e.target as HTMLElement
                          if (target.closest('input, button')) return
                          toggleWarrantyOpen()
                        }}
                      >
                        {/* Row 1: Editable Item Name + Active Warranty Shield Badge + Line Total */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            {isEditingName ? (
                              <input
                                type="text"
                                autoFocus
                                value={item.name}
                                onChange={(e) =>
                                  onUpdateCartItem(item.id, { name: e.target.value })
                                }
                                onBlur={() => setEditingNameId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === 'Escape') {
                                    setEditingNameId(null)
                                  }
                                }}
                                aria-label="Edit item name"
                                className="h-8 w-full rounded-lg border border-[#146356] bg-[#F6F4EE]/60 px-2 text-sm font-semibold text-[#1C211E] focus:outline-none"
                              />
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="tabular-nums shrink-0 rounded bg-[#F0EDE5] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5A625D]">
                                  {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  tabIndex={isMobileDrawer ? -1 : undefined}
                                  onClick={toggleWarrantyOpen}
                                  title="Tap to show/hide warranty"
                                  className="min-w-0 truncate text-left text-[14.5px] font-semibold text-[#1C211E] hover:text-[#146356]"
                                >
                                  {item.name}
                                </button>
                                {item.itemId && (item.hasPhoto || photoMap.has(item.itemId)) && (
                                  <LazyPhotoPreview
                                    size="xs"
                                    itemId={item.itemId}
                                    itemName={item.name}
                                    hasPhoto
                                    allowCloud={allowCloudPhoto}
                                  />
                                )}
                                {hasActiveWarranty && (
                                  <button
                                    type="button"
                                    tabIndex={isMobileDrawer ? -1 : undefined}
                                    onClick={toggleWarrantyOpen}
                                    title={`Warranty: ${item.warranty?.trim()} (tap to edit)`}
                                    aria-label={`Warranty active: ${item.warranty?.trim()}`}
                                    className="flex shrink-0 items-center justify-center transition hover:scale-110 active:scale-95"
                                  >
                                    <svg
                                      viewBox="0 0 24 24"
                                      className="h-[17px] w-[17px]"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d="M12 2.5L4.5 5.6v5.7c0 5 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.7 7.5-10.7V5.6L12 2.5z"
                                        fill="#C86D24"
                                      />
                                      <path
                                        d="M9 12.2l2.1 2.1 4.1-4.3"
                                        fill="none"
                                        stroke="#ffffff"
                                        strokeWidth="2.3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  tabIndex={isMobileDrawer ? -1 : undefined}
                                  onClick={() => setEditingNameId(item.id)}
                                  title="Rename item"
                                  aria-label={`Rename ${item.name}`}
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8A918C] transition hover:bg-[#F6F4EE] hover:text-[#146356]"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            tabIndex={isMobileDrawer ? -1 : undefined}
                            onClick={toggleWarrantyOpen}
                            title="Tap to show/hide warranty"
                            className="tabular-nums shrink-0 text-[14.5px] font-bold text-[#146356]"
                          >
                            {formatRs(lineAmt)}
                          </button>
                        </div>

                        {/* Row 2: Price box (each) + Qty Stepper — Screenshot 3 clean look */}
                        <div className="mt-2.5 flex items-center justify-between gap-2.5">
                          <div className="flex flex-1 items-center justify-between rounded-xl border border-[#CBC8BE] bg-[#F6F4EE]/75 px-3 py-2 focus-within:border-[#146356] focus-within:bg-white">
                            <div className="flex min-w-0 flex-1 items-center gap-1">
                              <span className="text-xs font-semibold text-[#4C5550]">Rs.</span>
                              <input
                                ref={(el) => {
                                  const arr = isMobileDrawer
                                    ? mobileDrawerPriceRefs.current
                                    : desktopCardsPriceRefs.current
                                  arr[idx] = el
                                }}
                                type="number"
                                inputMode="numeric"
                                enterKeyHint={idx + 1 < cart.length ? 'next' : 'done'}
                                min="0"
                                aria-label={`Price for ${item.name}`}
                                value={item.price === 0 ? '' : item.price}
                                placeholder="0"
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  onUpdateCartItem(item.id, {
                                    price: Math.max(
                                      0,
                                      Math.round(sanitizeNumberInput(e.target.value)),
                                    ),
                                  })
                                }
                                onKeyDown={(e) => {
                                  if (
                                    (e.key === 'Tab' && !e.shiftKey) ||
                                    e.key === 'Enter'
                                  ) {
                                    const arr = isMobileDrawer
                                      ? mobileDrawerPriceRefs.current
                                      : desktopCardsPriceRefs.current
                                    if (idx + 1 < cart.length) {
                                      const nextEl = arr[idx + 1]
                                      if (nextEl) {
                                        e.preventDefault()
                                        nextEl.focus({ preventScroll: true })
                                        nextEl.select()
                                        nextEl.scrollIntoView({ block: 'nearest' })
                                      }
                                    } else if (e.key === 'Enter') {
                                      e.preventDefault()
                                      e.currentTarget.blur()
                                    }
                                  }
                                }}
                                className="tabular-nums w-full bg-transparent text-sm font-bold text-[#1C211E] placeholder:text-[#4C5550] focus:outline-none"
                              />
                            </div>
                            <span className="ml-1 shrink-0 text-[11px] font-medium text-[#757E78]">
                              each
                            </span>
                          </div>

                          <div className="flex h-[38px] items-center rounded-xl bg-[#F6F4EE] px-1">
                            <button
                              type="button"
                              tabIndex={isMobileDrawer ? -1 : undefined}
                              onClick={() =>
                                item.qty <= 1
                                  ? onRemoveCartItem(item.id)
                                  : onUpdateCartItem(item.id, { qty: item.qty - 1 })
                              }
                              aria-label={item.qty <= 1 ? 'Remove item' : 'Decrease quantity'}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg transition active:scale-95 ${
                                item.qty <= 1
                                  ? 'text-rose-600 hover:bg-rose-50'
                                  : 'text-[#1C211E] hover:bg-white'
                              }`}
                            >
                              {item.qty <= 1 ? (
                                <Trash2 className="h-4 w-4" />
                              ) : (
                                <Minus className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              tabIndex={isMobileDrawer ? -1 : undefined}
                              aria-label={`Quantity for ${item.name}`}
                              value={item.qty}
                              onChange={(e) =>
                                onUpdateCartItem(item.id, {
                                  qty: Math.max(
                                    1,
                                    Math.round(sanitizeNumberInput(e.target.value)) || 1,
                                  ),
                                })
                              }
                              className="tabular-nums w-8 bg-transparent text-center text-sm font-bold text-[#1C211E] focus:outline-none"
                            />
                            <button
                              type="button"
                              tabIndex={isMobileDrawer ? -1 : undefined}
                              onClick={() => onUpdateCartItem(item.id, { qty: item.qty + 1 })}
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#1C211E] transition hover:bg-white active:scale-95"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Reorder (Up/Down) & Insert Forgotten Item After This Row */}
                        <div className="mt-2 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1">
                            {onMoveCartItem && cart.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  tabIndex={isMobileDrawer ? -1 : undefined}
                                  disabled={idx === 0}
                                  onClick={() => {
                                    setInsertAfterIndex(null)
                                    onMoveCartItem(idx, idx - 1)
                                  }}
                                  title="Upar le jayein"
                                  aria-label={`Move ${item.name} up`}
                                  className="inline-flex h-6 w-7 items-center justify-center rounded-md border border-[#DCD8CD] bg-[#FAF9F5] text-[#4C5550] transition hover:bg-[#E2EFEA] hover:text-[#146356] disabled:opacity-35"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  tabIndex={isMobileDrawer ? -1 : undefined}
                                  disabled={idx === cart.length - 1}
                                  onClick={() => {
                                    setInsertAfterIndex(null)
                                    onMoveCartItem(idx, idx + 1)
                                  }}
                                  title="Neeche le jayein"
                                  aria-label={`Move ${item.name} down`}
                                  className="inline-flex h-6 w-7 items-center justify-center rounded-md border border-[#DCD8CD] bg-[#FAF9F5] text-[#4C5550] transition hover:bg-[#E2EFEA] hover:text-[#146356] disabled:opacity-35"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            tabIndex={isMobileDrawer ? -1 : undefined}
                            onClick={() =>
                              isInsertTarget
                                ? setInsertAfterIndex(null)
                                : startInsertAfter(idx, isMobileDrawer)
                            }
                            title={`Item #${idx + 1} ke baad naya item daalein`}
                            className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[10.5px] font-bold transition ${
                              isInsertTarget
                                ? 'bg-[#146356] text-white'
                                : 'border border-[#D4D1C7] bg-[#FAF9F5] text-[#146356] hover:bg-[#E2EFEA]'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            {isInsertTarget ? 'Cancel' : 'Iske baad +'}
                          </button>
                        </div>

                        {/* Warranty input — ONLY visible after clicking product; closing keeps orange shield badge */}
                        {isWarrantyOpen && (
                          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#CFCBC2] bg-[#FAF9F5] px-3 py-2 focus-within:border-[#146356] focus-within:bg-white">
                            <ShieldCheck
                              className={`h-4 w-4 shrink-0 ${
                                hasActiveWarranty ? 'text-[#C86D24]' : 'text-[#7C857F]'
                              }`}
                            />
                            <input
                              type="text"
                              autoFocus
                              value={item.warranty || ''}
                              onChange={(e) => {
                                const val = e.target.value
                                onUpdateCartItem(item.id, {
                                  warranty: val,
                                  showWarranty: val.trim().length > 0,
                                })
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') {
                                  setExpandedWarrantyId(null)
                                }
                              }}
                              placeholder="Warranty note (optional, e.g. 1 Year)"
                              aria-label={`Warranty for ${item.name}`}
                              className="w-full bg-transparent text-xs font-medium text-[#1C211E] placeholder:text-[#88908B] focus:outline-none"
                            />
                            {Boolean(item.warranty?.trim()) && !item.showWarranty && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateCartItem(item.id, { showWarranty: true })
                                  setExpandedWarrantyId(null)
                                }}
                                className="shrink-0 rounded-lg bg-[#C86D24] px-2 py-0.5 text-[10.5px] font-bold text-white hover:opacity-90"
                              >
                                Apply
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedWarrantyId(null)}
                              aria-label="Hide warranty input"
                              className="text-[#88908B] hover:text-[#1C211E]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Bottom + Add Item / Add List row inside card — matching Screenshots 2 & 3 */}
              <div className="grid grid-cols-2 border-t border-[#F0EDE5]">
                <button
                  type="button"
                  onClick={() => setQuickOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 text-xs font-bold text-[#146356] transition hover:bg-[#F6F4EE]/70"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
                <button
                  type="button"
                  onClick={() => setBulkOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 border-l border-[#F0EDE5] text-xs font-bold text-[#146356] transition hover:bg-[#F6F4EE]/70"
                >
                  <ListPlus className="h-4 w-4" />
                  Add List
                </button>
              </div>
            </div>

            {/* Payment Pills: Cash | Split | Transfer | Udhaar */}
            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENT_UI_OPTIONS.map((id) => {
                const active =
                  !isUdhaar && (id === 'Split' ? isSplitPayment : !isSplitPayment && paymentMethod === id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onChangeIsUdhaar?.(false)
                      if (id === 'Split') {
                        onChangeIsSplitPayment?.(true)
                        onChangePaymentMethod('Cash')
                      } else {
                        onChangeIsSplitPayment?.(false)
                        onChangePaymentMethod(id)
                      }
                    }}
                    className={`h-10 rounded-xl text-xs font-bold transition active:scale-[0.97] ${
                      active
                        ? id === 'Split'
                          ? 'bg-violet-600 text-white shadow-2xs ring-1 ring-violet-700'
                          : 'bg-[#FBEAD6] text-[#1C211E] shadow-2xs ring-1 ring-[#ECCDA5]'
                        : 'border border-[#DDD9CF] bg-white/80 text-[#5A625D] hover:bg-white'
                    }`}
                  >
                    {id}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  onChangeIsSplitPayment?.(false)
                  onChangeIsUdhaar?.(true)
                  onChangePaymentMethod('Cash')
                }}
                className={`h-10 rounded-xl text-xs font-extrabold transition active:scale-[0.97] ${
                  isUdhaar
                    ? 'bg-amber-500 text-white shadow-2xs ring-1 ring-amber-600'
                    : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                Udhaar
              </button>
            </div>

            {!isUdhaar && isSplitPayment && (
              <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/75 p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold uppercase text-violet-800">
                      Cash (Rs.)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={splitCash > 0 ? formatAmountPlain(splitCash) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '')
                        const c = digits ? Math.max(0, Math.round(Number(digits))) : 0
                        onChangeSplitCash?.(c)
                        if (netAfterScrap > 0 && c <= netAfterScrap) {
                          onChangeSplitOnline?.(Math.max(0, netAfterScrap - c))
                        } else if (c > netAfterScrap) {
                          onChangeSplitOnline?.(0)
                        }
                      }}
                      placeholder="0"
                      className="tabular-nums h-9 w-full rounded-lg border border-violet-300 bg-white px-2.5 text-sm font-extrabold text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold uppercase text-violet-800">
                      {transferChannel === 'jazzcash'
                        ? 'JazzCash'
                        : transferChannel === 'easypaisa'
                          ? 'EasyPaisa'
                          : 'Meezan Bank'}{' '}
                      (Rs.)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={splitOnline > 0 ? formatAmountPlain(splitOnline) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '')
                        const o = digits ? Math.max(0, Math.round(Number(digits))) : 0
                        onChangeSplitOnline?.(o)
                      }}
                      placeholder="0"
                      className="tabular-nums h-9 w-full rounded-lg border border-violet-300 bg-white px-2.5 text-sm font-extrabold text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {ACCOUNT_CHANNELS.map((ch) => {
                    const selected = transferChannel === ch.id
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onChangeTransferChannel?.(ch.id)}
                        className={`h-8 rounded-lg text-[10.5px] font-extrabold transition ${
                          selected
                            ? ch.id === 'jazzcash'
                              ? 'bg-rose-600 text-white'
                              : ch.id === 'easypaisa'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-sky-600 text-white'
                            : 'bg-white text-slate-700 ring-1 ring-slate-200'
                        }`}
                      >
                        {ch.label}
                      </button>
                    )
                  })}
                </div>
                {netAfterScrap > 0 && splitEnteredTotal > 0 && (
                  <div
                    className={`flex items-center justify-between rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                      remainingBalance > 0
                        ? 'bg-rose-100 text-rose-800'
                        : changeToReturn > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    <span>
                      {remainingBalance > 0
                        ? 'Baqi / Credit'
                        : changeToReturn > 0
                          ? 'Baki Wapis (Change)'
                          : 'Split Match ✓'}
                    </span>
                    <span className="tabular-nums">
                      {remainingBalance > 0
                        ? formatRs(remainingBalance)
                        : changeToReturn > 0
                          ? formatRs(changeToReturn)
                          : formatRs(netAfterScrap)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {!isUdhaar && !isSplitPayment && paymentMethod === 'Transfer' && (
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-sky-200 bg-sky-50/80 p-1.5">
                {ACCOUNT_CHANNELS.map((ch) => {
                  const selected = transferChannel === ch.id
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onChangeTransferChannel?.(ch.id)}
                      className={`h-9 rounded-lg text-[11.5px] font-extrabold transition active:scale-[0.97] ${
                        selected
                          ? ch.id === 'jazzcash'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : ch.id === 'easypaisa'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-sky-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {ch.label}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Discount & Paid row */}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={discount > 0 ? discount : ''}
                onChange={(e) => handleDiscountChange(e.target.value)}
                placeholder="Discount (Rs.)"
                aria-label="Discount amount"
                className="tabular-nums h-11 w-full rounded-xl border border-[#C9C6BC] bg-[#F6F4EE] px-3.5 text-sm font-medium text-[#1C211E] placeholder:text-[#6E7771] focus:border-[#146356] focus:bg-white focus:outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                placeholder="Paid (Rs.)"
                aria-label="Paid amount"
                className="tabular-nums h-11 w-full rounded-xl border border-[#C9C6BC] bg-[#F6F4EE] px-3.5 text-sm font-medium text-[#1C211E] placeholder:text-[#6E7771] focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Customer Name (with autocomplete suggestions from Customer Khata when Udhaar!) */}
            <div className="space-y-2">
              <div
                className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 focus-within:border-[#146356] focus-within:bg-white ${
                  needsCustomerInfo ? 'border-amber-400 bg-amber-50/70' : 'border-[#C9C6BC] bg-[#F6F4EE]'
                }`}
              >
                <UserRound className={`h-4 w-4 shrink-0 ${needsCustomerInfo ? 'text-amber-700' : 'text-[#5A625D]'}`} />
                <input
                  ref={mobileCustomerNameRef}
                  type="text"
                  required={needsCustomerInfo}
                  list={isUdhaar && !isStaff && customerKhata.length > 0 ? 'udhaar-customers-list' : undefined}
                  value={customerName}
                  onChange={(e) => {
                    const val = e.target.value
                    onChangeCustomerName(val)
                    if (isUdhaar && !isStaff && onChangeCustomerPhone) {
                      const match = customerKhata.find(
                        (c) => c.name.toLowerCase() === val.trim().toLowerCase(),
                      )
                      if (match?.phone) onChangeCustomerPhone(match.phone)
                    }
                  }}
                  placeholder={needsCustomerInfo ? 'Customer Name * (Zaroori)' : 'Customer Name (optional)'}
                  aria-label="Customer Name"
                  className="w-full bg-transparent text-sm font-medium text-[#1C211E] placeholder:text-[#6E7771] focus:outline-none"
                />
                {isUdhaar && !isStaff && customerKhata.length > 0 && (
                  <datalist id="udhaar-customers-list">
                    {customerKhata.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                )}
              </div>
              {onChangeCustomerPhone && (
                <input
                  ref={mobileCustomerPhoneRef}
                  type="tel"
                  inputMode="tel"
                  required={needsCustomerInfo}
                  value={customerPhone}
                  onChange={(e) => onChangeCustomerPhone(e.target.value)}
                  placeholder={needsCustomerInfo ? 'Phone Number * (Zaroori - 03xx...)' : 'Customer Phone / WhatsApp (optional)'}
                  aria-label="Customer Phone"
                  className={`h-10 w-full rounded-xl border px-3.5 text-xs font-semibold text-[#1C211E] focus:bg-white focus:outline-none ${
                    needsCustomerInfo
                      ? 'border-amber-400 bg-amber-50/70 placeholder:text-amber-800/75 focus:border-amber-500'
                      : 'border-[#DDD9CF] bg-[#F8F6F1] placeholder:text-[#6E7771] focus:border-[#146356]'
                  }`}
                />
              )}
              {needsCustomerInfo && (
                <p className="px-1 text-[10.5px] font-bold text-amber-800">
                  * Udhaar / Baqi bill ke liye Customer ka Naam aur Phone Number zaroori hai
                </p>
              )}
            </div>

            {/* Salesman: locked badge for staff, selectable pills + input for owner/offline */}
            {isStaff ? (
              <div className="flex h-11 items-center justify-between rounded-xl border border-[#C5DDD4] bg-[#E2EFEA]/70 px-3.5">
                <span className="text-xs font-semibold text-[#50665E]">Salesman</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#146356] ring-1 ring-[#B8D2C8]">
                  <UserRound className="h-3.5 w-3.5" />
                  {salesman || 'Staff'}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#4C5550]">Salesman (optional)</div>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                  {billingSalesmen.map((name) => {
                    const active = salesman === name
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => onChangeSalesman(name)}
                        className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#FBEAD6] text-[#1C211E] ring-1 ring-[#ECCDA5]'
                            : 'border border-[#DDD9CF] bg-white/85 text-[#4C5550] hover:bg-white'
                        }`}
                      >
                        {name}
                      </button>
                    )
                  })}
                </div>
                <input
                  type="text"
                  value={salesman}
                  onChange={(e) => onChangeSalesman(e.target.value)}
                  placeholder="Salesman Name"
                  aria-label="Salesman Name"
                  className="h-11 w-full rounded-xl border border-[#C9C6BC] bg-[#F6F4EE] px-3.5 text-sm font-medium text-[#1C211E] placeholder:text-[#6E7771] focus:border-[#146356] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {/* Soft Mint Subtotal, Scrap Exchange & Grand Total Card */}
            <div className="rounded-2xl bg-[#E2EFEA] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#2C423B]">
                <span>Subtotal ({totalPcs} pcs)</span>
                <span className="tabular-nums font-bold">{formatRs(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="mt-1 flex items-center justify-between text-xs font-bold text-[#A0641B]">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatRs(discount)}</span>
                </div>
              )}
              <div className="my-2.5 border-t border-[#C5DDD4]" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#1C211E]">Grand Total</div>
                  <div className="text-[10.5px] text-[#50665E]">Tap to set custom</div>
                </div>
                <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#B8D2C8] bg-white px-3 py-1.5 focus-within:border-[#146356]">
                  <span className="text-xs font-bold text-[#146356]">Rs.</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    aria-label="Custom Grand Total"
                    value={customTotal !== null ? customTotal : effectiveTotal > 0 ? effectiveTotal : ''}
                    placeholder="0"
                    onChange={(e) => handleGrandTotalInput(e.target.value)}
                    className="tabular-nums w-24 bg-transparent text-right text-base font-extrabold text-[#1C211E] placeholder:text-[#757E78] focus:outline-none"
                  />
                </div>
              </div>

              {/* Scrap Kaato / Badlo (Purane Bartan Exchange on Bill) */}
              {onChangeBillScrapItems && scrapCategories.length > 0 && (
                <div className="mt-2.5 border-t border-[#C5DDD4] pt-2.5">
                  {billScrapItems.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setScrapModalMode('exchange')}
                      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#146356] bg-white/80 text-xs font-extrabold text-[#146356] hover:bg-white"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      + Scrap Kaato / Badlo (Purane Bartan)
                    </button>
                  ) : (
                    <div className="space-y-1.5 rounded-xl border border-[#B8D2C8] bg-white p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#146356]">
                          Less: Scrap / Purane Bartan
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setScrapModalMode('exchange')}
                            className="text-[11px] font-bold text-[#146356] underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeBillScrapItems([])}
                            className="text-[11px] font-bold text-rose-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      {billScrapItems.map((sc) => (
                        <div key={sc.id} className="flex justify-between font-semibold text-slate-700">
                          <span>
                            {sc.categoryName} ({sc.weightKg} kg)
                          </span>
                          <span className="tabular-nums text-rose-700">-{formatRs(sc.amount)}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-xs font-extrabold text-slate-900">
                        <span>{cashRefundToCustomer > 0 ? 'Customer ko Cash Wapis' : 'Net Payable'}</span>
                        <span className={`tabular-nums text-sm ${cashRefundToCustomer > 0 ? 'text-amber-700' : 'text-[#146356]'}`}>
                          {formatRs(cashRefundToCustomer > 0 ? cashRefundToCustomer : netAfterScrap)}
                        </span>
                      </div>
                      {cashRefundToCustomer > 0 && onChangeCashRefundSource && (
                        <select
                          value={cashRefundSource}
                          onChange={(e) => onChangeCashRefundSource(e.target.value as MoneySource)}
                          className="h-9 w-full rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-bold text-amber-950"
                        >
                          {MONEY_SOURCES.map((m) => (
                            <option key={m.id} value={m.id}>
                              Wapis from: {m.shortLabel}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Advance / Biyana / Udhaar Baqi */}
              {netAfterScrap > 0 && onChangeAdvancePaid && (
                <div className="mt-2.5 border-t border-[#C5DDD4] pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C211E]">
                        {isUdhaar ? 'Abhi Kitne Diye? (0 = Kul Udhaar)' : 'Advance / Biyana (optional)'}
                      </div>
                      <div className="text-[10px] text-[#50665E]">
                        {isUdhaar ? 'Baqi Customer Udhaar Khata mein jayega' : 'Leave empty if paid in full'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#ECCDA5] bg-[#FAF3E8] px-2.5 py-1 focus-within:border-[#C86D24]">
                      <span className="text-[11px] font-bold text-[#8E5615]">Rs.</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max={netAfterScrap}
                        aria-label="Advance Paid (Biyana)"
                        value={advancePaid !== null && advancePaid > 0 ? advancePaid : ''}
                        placeholder="0"
                        onChange={(e) => {
                          const raw = e.target.value.trim()
                          if (!raw) {
                            onChangeAdvancePaid(null)
                            return
                          }
                          const val = Math.max(0, Math.round(sanitizeNumberInput(raw)))
                          onChangeAdvancePaid(Math.min(netAfterScrap, val))
                        }}
                        className="tabular-nums w-20 bg-transparent text-right text-sm font-extrabold text-[#1C211E] placeholder:text-[#9A8A76] focus:outline-none"
                      />
                    </div>
                  </div>
                  {remainingBalance > 0 && (
                    <div className="mt-1.5 flex items-center justify-between rounded-lg bg-[#FBEAD6] px-2.5 py-1.5 text-xs font-extrabold text-[#8E5615]">
                      <span>{isUdhaar ? 'Udhaar / Baqi Raqam' : 'Baqi Raqam'}</span>
                      <span className="tabular-nums">{formatRs(remainingBalance)}</span>
                    </div>
                  )}
                </div>
              )}

              {changeToReturn > 0 && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                  <span>Baki Wapis (Change)</span>
                  <span className="tabular-nums text-sm font-black">
                    {formatRs(changeToReturn)}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-2">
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
      <div className="shrink-0 space-y-2 border-t border-[#E5E2D9] bg-white p-3.5 pb-safe">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={cart.length === 0 && billScrapItems.length === 0}
            onClick={() => {
              if (!isStaff && !requiresApproval) {
                pendingPrintNodeRef.current = activeReceiptNode()
                setPrePrintOpen(true)
                return
              }
              if (!ensureCustomerInfoForAction('mobile')) return
              onPrintLan(activeReceiptNode())
              setPaidInput('')
              setEditingNameId(null)
              setExpandedWarrantyId(null)
              setPanelTab('bill')
              setDrawerOpen(false)
            }}
            className={`flex h-12 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-white shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300 ${
              requiresApproval
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#146356] hover:bg-[#0F4E44]'
            }`}
          >
            <Printer className="h-4 w-4" />
            {requiresApproval ? 'Send to Approve' : 'Print Receipt'}
          </button>
          <button
            type="button"
            disabled={(cart.length === 0 && billScrapItems.length === 0) || !canShare}
            title={!canShare ? 'Share disabled by Owner' : undefined}
            onClick={() => {
              if (!canShare) return
              if (!ensureCustomerInfoForAction('mobile')) return
              if (panelTab !== 'receipt') {
                setPanelTab('receipt')
                setTimeout(() => onShareReceipt(activeReceiptNode()), 140)
              } else {
                onShareReceipt(activeReceiptNode())
              }
            }}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-[#FBEAD6] text-sm font-bold text-[#1C211E] ring-1 ring-[#ECCDA5] transition hover:bg-[#F5DDC0] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" />
            Share
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={cart.length === 0 && billScrapItems.length === 0}
            onClick={() => {
              onHoldBill()
              setPaidInput('')
              setEditingNameId(null)
              setExpandedWarrantyId(null)
              setPanelTab('bill')
              setDrawerOpen(false)
            }}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#ECCDA5] bg-[#FAF3E8] text-xs font-bold text-[#8E5615] transition hover:bg-[#FBEAD6] disabled:opacity-50"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Hold Bill
          </button>
          <button
            type="button"
            disabled={cart.length === 0 && billScrapItems.length === 0}
            onClick={() => {
              if (!ensureCustomerInfoForAction('mobile')) return
              onSaveBill()
              setPaidInput('')
              setEditingNameId(null)
              setExpandedWarrantyId(null)
              setPanelTab('bill')
              setDrawerOpen(false)
            }}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#DCD8CD] bg-[#F6F4EE] text-xs font-bold text-[#1C211E] transition hover:bg-[#EDE9DF] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Save Bill
          </button>
        </div>
      </div>
    </div>
  )

  const todayPktDate = getPktDateKey(Date.now())
  const invoiceDropdownItems = useMemo(
    () => (invoiceSearchOpen && search.trim().length > 0 ? filteredCatalog.slice(0, 12) : []),
    [invoiceSearchOpen, search, filteredCatalog],
  )

  const handleSelectInvoiceItem = (item: CatalogItem) => {
    onAddCatalogItem(item, consumeInsertAtIndex())
    setSearch('')
    setHighlightIdx(-1)
    searchNavigatedRef.current = false
    setInvoiceSearchOpen(false)
    setTimeout(() => invoiceSearchRef.current?.focus(), 20)
  }

  const handleInvoiceSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      const firstPrice = priceInputRefs.current.find(Boolean)
      if (firstPrice) {
        e.preventDefault()
        setInvoiceSearchOpen(false)
        firstPrice.focus()
        firstPrice.select()
        firstPrice.scrollIntoView({ block: 'nearest' })
      }
      return
    }
    if (e.key === 'ArrowDown') {
      if (!search.trim()) return
      e.preventDefault()
      setInvoiceSearchOpen(true)
      const len = filteredCatalog.slice(0, 12).length
      if (len === 0) return
      searchNavigatedRef.current = true
      const next = highlightIdx < 0 ? 0 : (highlightIdx + 1) % len
      setHighlightIdx(next)
      setTimeout(() => {
        const el = invoiceSearchWrapRef.current?.querySelector(`[data-opt-idx="${next}"]`)
        el?.scrollIntoView({ block: 'nearest' })
      }, 0)
    } else if (e.key === 'ArrowUp') {
      if (!search.trim()) return
      e.preventDefault()
      setInvoiceSearchOpen(true)
      const len = filteredCatalog.slice(0, 12).length
      if (len === 0) return
      searchNavigatedRef.current = true
      const next = highlightIdx < 0 ? len - 1 : (highlightIdx - 1 + len) % len
      setHighlightIdx(next)
      setTimeout(() => {
        const el = invoiceSearchWrapRef.current?.querySelector(`[data-opt-idx="${next}"]`)
        el?.scrollIntoView({ block: 'nearest' })
      }, 0)
    } else if (e.key === 'Escape') {
      if (invoiceSearchOpen) {
        setInvoiceSearchOpen(false)
        setHighlightIdx(-1)
        searchNavigatedRef.current = false
      } else if (insertAfterIndex !== null) {
        setInsertAfterIndex(null)
      }
    } else if (e.key === 'Enter') {
      const q = normalizeSearchText(search)
      const list = filteredCatalog.slice(0, 12)
      if (!q) {
        return
      }
      e.preventDefault()
      if (e.repeat) return
      const exactBarcode = activeCatalog.find(
        (i) =>
          normalizeSearchText(i.barcode) === q ||
          normalizeSearchText(i.sku) === q,
      )
      const exactName = activeCatalog.find((i) => normalizeSearchText(i.name) === q)
      const safeIdx = list.length > 0 ? Math.min(Math.max(0, highlightIdx), list.length - 1) : 0
      const navigatedPick =
        searchNavigatedRef.current && highlightIdx >= 0 && list.length > 0
          ? list[safeIdx]
          : undefined
      const pick = navigatedPick || exactBarcode || exactName
      if (pick) {
        handleSelectInvoiceItem(pick)
      } else {
        setQuickInitialName(search.trim())
        setInvoiceSearchOpen(false)
        setHighlightIdx(-1)
        searchNavigatedRef.current = false
        setQuickOpen(true)
      }
    }
  }

  const handleMobileSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    const q = normalizeSearchText(search)
    if (!q) {
      mobileSearchRef.current?.blur()
      return
    }
    e.preventDefault()
    if (e.repeat) return
    const exactBarcode = activeCatalog.find(
      (i) =>
        normalizeSearchText(i.barcode) === q ||
        normalizeSearchText(i.sku) === q,
    )
    if (exactBarcode) {
      onAddCatalogItem(exactBarcode, consumeInsertAtIndex())
      setSearch('')
      onToast?.(`Added: ${exactBarcode.name}`, 'success')
      return
    }
    const exactName = activeCatalog.find((i) => normalizeSearchText(i.name) === q)
    if (exactName) {
      onAddCatalogItem(exactName, consumeInsertAtIndex())
      setSearch('')
      onToast?.(`Added: ${exactName.name}`, 'success')
      return
    }
    if (filteredCatalog.length === 0) {
      setQuickInitialName(search.trim())
      mobileSearchRef.current?.blur()
      setQuickOpen(true)
      return
    }
    if (filteredCatalog.length === 1) {
      onAddCatalogItem(filteredCatalog[0], consumeInsertAtIndex())
      setSearch('')
      onToast?.(`Added: ${filteredCatalog[0].name}`, 'success')
      return
    }
    // Dismiss mobile keyboard so all matching results are visible
    mobileSearchRef.current?.blur()
  }

  const renderDesktopInvoiceWorkspace = () => (
    <div className="hidden min-h-0 flex-1 flex-col gap-3 lg:flex">
      {/* Staff Personal Banner (compact single strip on PC) */}
      {isStaff && staffEarnings && (
        <div className="shrink-0 rounded-2xl border border-[#C5DDD4] bg-[#E2EFEA]/90 px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                  Commission Today:{' '}
                </span>
                <span className="tabular-nums text-sm font-extrabold text-[#146356]">
                  {formatRs(staffEarnings.todayCommission)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                  Today Sale:{' '}
                </span>
                <span className="tabular-nums text-sm font-extrabold text-[#1C211E]">
                  {formatRs(staffEarnings.todaySales)} ({staffEarnings.todayBills})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                  staffEarnings.targetAchieved
                    ? 'border-emerald-300 bg-emerald-600 text-white'
                    : 'border-amber-300 bg-amber-100 text-amber-950'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                {staffEarnings.targetAchieved
                  ? `Target Complete! +${formatRs(staffEarnings.targetBonus)}`
                  : `Baqi Target: ${formatRs(Math.max(0, 150000 - staffEarnings.todaySales))}`}
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen((p) => !p)}
                className="rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-[#146356] ring-1 ring-[#B8D2C8] hover:bg-[#F6F4EE]"
              >
                {historyOpen ? 'Hide History' : 'My History'}
              </button>
            </div>
          </div>
          {historyOpen && (
            <div className="mt-2.5 rounded-xl border border-[#C5DDD4] bg-white p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold text-[#1C211E]">
                  My History (PKT Days)
                </span>
                <div className="flex gap-1">
                  {([6, 7, 14] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setHistoryDays(d)}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        historyDays === d
                          ? 'bg-[#146356] text-white'
                          : 'bg-[#F6F4EE] text-[#4C5550]'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
              <div className="max-h-40 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-white text-[9.5px] font-bold uppercase text-slate-500">
                    <tr className="border-b border-slate-100">
                      <th className="py-1">Date</th>
                      <th className="py-1 text-center">Bills</th>
                      <th className="py-1 text-right">Sales</th>
                      <th className="py-1 text-right">Comm.</th>
                      <th className="py-1 text-right">Earning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffEarnings.history.slice(0, historyDays).map((day) => (
                      <tr key={day.dateKey}>
                        <td className="py-1.5 font-bold text-slate-800">{day.label}</td>
                        <td className="tabular-nums py-1.5 text-center text-slate-600">{day.bills}</td>
                        <td className="tabular-nums py-1.5 text-right font-semibold text-slate-800">
                          {formatRs(day.sales)}
                        </td>
                        <td className="tabular-nums py-1.5 text-right font-semibold text-[#146356]">
                          {formatRs(day.commission)}
                        </td>
                        <td className="tabular-nums py-1.5 text-right font-extrabold text-[#1C211E]">
                          {formatRs(day.earning)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top Sale Invoice Header Strip (Clean Hanan Emerald) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#146356] px-4 py-2.5 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
            <ReceiptText className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-sm font-extrabold tracking-tight">Sale Invoice</h1>
            <span className="rounded-lg bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold">
              {invoiceNumber}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/90">
              <Calendar className="h-3 w-3" />
              {todayPktDate}
            </span>
            <span className="tabular-nums rounded-lg bg-[#FBEAD6] px-2 py-0.5 text-[11px] font-extrabold text-[#1C211E]">
              {cart.length} line{cart.length === 1 ? '' : 's'} • {totalPcs} pcs
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="flex h-8 items-center gap-1 rounded-lg bg-white/15 px-2.5 text-[11px] font-bold text-white transition hover:bg-white/25"
          >
            <ListPlus className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setOutsideOpen(true)}
            className="flex h-8 items-center gap-1 rounded-lg bg-amber-400/95 px-2.5 text-[11px] font-extrabold text-amber-950 transition hover:bg-amber-300"
          >
            <Store className="h-3.5 w-3.5" />
            Outside
          </button>
          <button
            type="button"
            onClick={() => setHeldOpen(true)}
            className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
              heldBills.length > 0
                ? 'bg-white text-[#146356]'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Held{heldBills.length > 0 ? ` (${heldBills.length})` : ''}
          </button>
          {scrapCategories.length > 0 && onChangeBillScrapItems && (
            <button
              type="button"
              onClick={() => setScrapModalMode('exchange')}
              className="flex h-8 items-center gap-1 rounded-lg bg-emerald-300/25 px-2.5 text-[11px] font-extrabold text-white ring-1 ring-white/30 transition hover:bg-emerald-300/35"
            >
              <Scale className="h-3.5 w-3.5" />
              Scrap{billScrapItems.length > 0 ? ` (-${formatRs(scrapCredit)})` : ''}
            </button>
          )}
          {!isStaff && onDirectScrapBuy && scrapCategories.length > 0 && (
            <button
              type="button"
              onClick={() => setScrapModalMode('buy')}
              className="flex h-8 items-center gap-1 rounded-lg bg-[#0F4E44] px-2.5 text-[11px] font-bold text-white ring-1 ring-white/25 transition hover:bg-black/25"
            >
              <Scale className="h-3.5 w-3.5" />
              Scrap Buy
            </button>
          )}
          <button
            type="button"
            onClick={() => setPanelTab('receipt')}
            className="flex h-8 items-center gap-1 rounded-lg bg-[#FBEAD6] px-2.5 text-[11px] font-extrabold text-[#1C211E] transition hover:bg-[#F5DDC0]"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => switchDesktopLayout('cards')}
            title="Switch to Visual Product Cards View"
            className="flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-bold text-white/95 ring-1 ring-white/25 transition hover:bg-white/20"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Fast Entry Bar (2 Crisp Rows — Inspired by BILLTEN, Way Cleaner) */}
      <div className="shrink-0 space-y-2.5 rounded-2xl border border-[#E5E2D9] bg-white p-3 shadow-2xs">
        <div className="grid grid-cols-12 gap-2.5">
          {/* Category Filter */}
          <div className="col-span-2">
            <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#6A736E]">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-10 w-full rounded-xl border border-[#D4D1C7] bg-[#F6F4EE]/70 px-2.5 text-xs font-semibold text-[#1C211E] focus:border-[#146356] focus:bg-white focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Search & Scan Item (F1 / Alt+I) with Instant Autocomplete Dropdown */}
          <div ref={invoiceSearchWrapRef} className="relative col-span-6">
            <label className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#146356]">
              <span>Search &amp; Scan Item (F1 / Alt + I)</span>
              {insertAfterIndex !== null && cart[insertAfterIndex] ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#146356] px-1.5 py-0.5 text-[9.5px] font-bold normal-case text-white">
                  #{insertAfterIndex + 1} ke baad insert
                  <button
                    type="button"
                    onClick={() => setInsertAfterIndex(null)}
                    aria-label="Cancel insert position"
                    className="ml-0.5 rounded hover:bg-white/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : (
                <span className="font-medium normal-case text-[#6A736E]">
                  ↓ se select • Enter se add
                </span>
              )}
            </label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#146356]" />
                <input
                  ref={invoiceSearchRef}
                  type="text"
                  value={search}
                  onFocus={() => {
                    if (search.trim().length > 0) setInvoiceSearchOpen(true)
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setSearch(nextVal)
                    setHighlightIdx(-1)
                    searchNavigatedRef.current = false
                    setInvoiceSearchOpen(nextVal.trim().length > 0)
                  }}
                  onKeyDown={handleInvoiceSearchKeyDown}
                  placeholder={
                    insertAfterIndex !== null && cart[insertAfterIndex]
                      ? `Item #${insertAfterIndex + 1} (${cart[insertAfterIndex].name}) ke baad naya item...`
                      : 'Barcode scan karein ya item ka naam likhein...'
                  }
                  aria-label="Search and scan item"
                  className={`h-10 w-full rounded-xl border-2 pr-8 pl-9 text-sm font-semibold text-[#1C211E] placeholder:text-[#7C857F] focus:bg-white focus:outline-none ${
                    insertAfterIndex !== null
                      ? 'border-[#146356] bg-[#E2EFEA]/40 focus:border-[#0F4E44]'
                      : 'border-[#146356]/50 bg-[#F6F4EE]/40 focus:border-[#146356]'
                  }`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setHighlightIdx(-1)
                      searchNavigatedRef.current = false
                      setInvoiceSearchOpen(false)
                      invoiceSearchRef.current?.focus()
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuickInitialName('')
                  setQuickOpen(true)
                }}
                title="Add Quick One-Off Item"
                aria-label="Add Quick Item"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBEAD6] text-[#8E5615] ring-1 ring-[#ECCDA5] transition hover:bg-[#F5DDC0]"
              >
                <Plus className="h-4.5 w-4.5" />
              </button>
            </div>

            {invoiceSearchOpen && search.trim().length > 0 && (
              <div className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-[#D4D1C7] bg-white p-1.5 shadow-2xl">
                {invoiceDropdownItems.length === 0 ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-3 text-xs text-slate-500">
                    <span>&quot;{search}&quot; nahi mila — Enter se Quick Add!</span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setQuickInitialName(search.trim())
                        setInvoiceSearchOpen(false)
                        setQuickOpen(true)
                      }}
                      className="rounded-lg bg-[#146356] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      + Quick Item
                    </button>
                  </div>
                ) : (
                  invoiceDropdownItems.map((item, idx) => {
                    const mainStock = item.stockByLocation?.main ?? 0
                    const godownStock = item.stockByLocation?.godown ?? 0
                    const active = idx === highlightIdx
                    return (
                      <div
                        key={item.id}
                        data-opt-idx={idx}
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onMouseDown={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return
                          e.preventDefault()
                          handleSelectInvoiceItem(item)
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                          active ? 'bg-[#E2EFEA] ring-1 ring-[#146356]/30' : 'hover:bg-[#F6F4EE]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-bold text-[#1C211E]">
                                {item.name}
                              </span>
                              <LazyPhotoPreview
                                size="xs"
                                itemId={item.id}
                                itemName={item.name}
                                hasPhoto={item.hasPhoto}
                                allowCloud={allowCloudPhoto}
                              />
                            </div>
                            <div className="flex items-center gap-2 text-[10.5px] text-[#6A736E]">
                              <span>{item.category}</span>
                              {item.barcode && <span className="font-mono">{item.barcode}</span>}
                              <span
                                className={`rounded px-1.5 py-0.2 font-bold ${
                                  mainStock <= 0
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                P:{mainStock}
                                {godownStock > 0 ? ` • G:${godownStock}` : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="tabular-nums shrink-0 font-mono text-xs font-extrabold text-[#146356]">
                          Rs. {formatAmountPlain(item.price)}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            )}
          </div>

          {/* Customer Name */}
          <div className="col-span-4">
            <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#6A736E]">
              {needsCustomerInfo ? (
                <span className="text-amber-800">Customer Name &amp; Phone * (Zaroori)</span>
              ) : (
                'Customer Name'
              )}
            </label>
            <div className="flex gap-1.5">
              <div
                className={`flex h-10 flex-1 items-center gap-1.5 rounded-xl border px-2.5 focus-within:border-[#146356] focus-within:bg-white ${
                  needsCustomerInfo ? 'border-amber-400 bg-amber-50/70' : 'border-[#D4D1C7] bg-[#F6F4EE]/70'
                }`}
              >
                <UserRound className={`h-3.5 w-3.5 shrink-0 ${needsCustomerInfo ? 'text-amber-700' : 'text-[#5A625D]'}`} />
                <input
                  ref={desktopCustomerNameRef}
                  type="text"
                  required={needsCustomerInfo}
                  list={isUdhaar && !isStaff && customerKhata.length > 0 ? 'invoice-udhaar-list' : undefined}
                  value={customerName}
                  onChange={(e) => {
                    const val = e.target.value
                    onChangeCustomerName(val)
                    if (isUdhaar && !isStaff && onChangeCustomerPhone) {
                      const match = customerKhata.find(
                        (c) => c.name.toLowerCase() === val.trim().toLowerCase(),
                      )
                      if (match?.phone) onChangeCustomerPhone(match.phone)
                    }
                  }}
                  placeholder={needsCustomerInfo ? 'Customer Name *' : 'Walking Customer'}
                  aria-label="Customer Name"
                  className="w-full bg-transparent text-xs font-semibold text-[#1C211E] placeholder:text-[#7C857F] focus:outline-none"
                />
                {isUdhaar && !isStaff && customerKhata.length > 0 && (
                  <datalist id="invoice-udhaar-list">
                    {customerKhata.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                )}
              </div>
              {onChangeCustomerPhone && (
                <input
                  ref={desktopCustomerPhoneRef}
                  type="tel"
                  inputMode="tel"
                  required={needsCustomerInfo}
                  value={customerPhone}
                  onChange={(e) => onChangeCustomerPhone(e.target.value)}
                  placeholder={needsCustomerInfo ? 'Phone *' : 'Phone #'}
                  aria-label="Customer Phone"
                  className={`h-10 w-32 rounded-xl border px-2.5 text-xs font-semibold text-[#1C211E] focus:bg-white focus:outline-none ${
                    needsCustomerInfo
                      ? 'border-amber-400 bg-amber-50/70 placeholder:text-amber-800/75 focus:border-amber-500'
                      : 'border-[#DDD9CF] bg-[#F8F6F1] placeholder:text-[#6E7771] focus:border-[#146356]'
                  }`}
                />
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Salesman + Payment Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EDE5] pt-2">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6A736E]">
              Salesman:
            </span>
            {isStaff ? (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#E2EFEA] px-2.5 text-xs font-extrabold text-[#146356] ring-1 ring-[#B8D2C8]">
                <UserRound className="h-3.5 w-3.5" />
                {salesman || 'Staff'}
              </span>
            ) : (
              <select
                value={salesman}
                onChange={(e) => onChangeSalesman(e.target.value)}
                aria-label="Salesman"
                className="h-8 rounded-lg border border-[#D4D1C7] bg-[#F6F4EE]/80 px-2.5 text-xs font-bold text-[#1C211E] focus:border-[#146356] focus:bg-white focus:outline-none"
              >
                {billingSalesmen.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="mr-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6A736E]">
              Payment:
            </span>
            {PAYMENT_UI_OPTIONS.map((id) => {
              const active =
                !isUdhaar && (id === 'Split' ? isSplitPayment : !isSplitPayment && paymentMethod === id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onChangeIsUdhaar?.(false)
                    if (id === 'Split') {
                      onChangeIsSplitPayment?.(true)
                      onChangePaymentMethod('Cash')
                    } else {
                      onChangeIsSplitPayment?.(false)
                      onChangePaymentMethod(id)
                    }
                  }}
                  className={`h-8 rounded-lg px-3 text-xs font-bold transition ${
                    active
                      ? id === 'Split'
                        ? 'bg-violet-600 text-white shadow-2xs'
                        : 'bg-[#146356] text-white shadow-2xs'
                      : 'border border-[#D4D1C7] bg-[#F6F4EE]/60 text-[#4C5550] hover:bg-white'
                  }`}
                >
                  {id}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => {
                onChangeIsSplitPayment?.(false)
                onChangeIsUdhaar?.(true)
                onChangePaymentMethod('Cash')
              }}
              className={`h-8 rounded-lg px-3 text-xs font-extrabold transition ${
                isUdhaar
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              Udhaar
            </button>
            {!isUdhaar && !isSplitPayment && paymentMethod === 'Transfer' && (
              <div className="ml-1 flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/90 p-0.5">
                {ACCOUNT_CHANNELS.map((ch) => {
                  const selected = transferChannel === ch.id
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onChangeTransferChannel?.(ch.id)}
                      className={`h-7 rounded-md px-2.5 text-[11px] font-extrabold transition ${
                        selected
                          ? ch.id === 'jazzcash'
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : ch.id === 'easypaisa'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'bg-sky-600 text-white shadow-2xs'
                          : 'bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {ch.label}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
        {!isUdhaar && isSplitPayment && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/80 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-extrabold uppercase text-violet-900">Cash:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={splitCash > 0 ? formatAmountPlain(splitCash) : ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '')
                    const c = digits ? Math.max(0, Math.round(Number(digits))) : 0
                    onChangeSplitCash?.(c)
                    if (netAfterScrap > 0 && c <= netAfterScrap) {
                      onChangeSplitOnline?.(Math.max(0, netAfterScrap - c))
                    } else if (c > netAfterScrap) {
                      onChangeSplitOnline?.(0)
                    }
                  }}
                  placeholder="0"
                  className="tabular-nums h-8 w-24 rounded-lg border border-violet-300 bg-white px-2 text-xs font-extrabold text-slate-900 focus:border-violet-600 focus:outline-none"
                />
              </div>
              <span className="text-xs font-black text-violet-400">+</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-extrabold uppercase text-violet-900">
                  {transferChannel === 'jazzcash'
                    ? 'JazzCash'
                    : transferChannel === 'easypaisa'
                      ? 'EasyPaisa'
                      : 'Meezan'}
                  :
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={splitOnline > 0 ? formatAmountPlain(splitOnline) : ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '')
                    const o = digits ? Math.max(0, Math.round(Number(digits))) : 0
                    onChangeSplitOnline?.(o)
                  }}
                  placeholder="0"
                  className="tabular-nums h-8 w-24 rounded-lg border border-violet-300 bg-white px-2 text-xs font-extrabold text-slate-900 focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-violet-200 bg-white p-0.5">
                {ACCOUNT_CHANNELS.map((ch) => {
                  const selected = transferChannel === ch.id
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onChangeTransferChannel?.(ch.id)}
                      className={`h-6 rounded-md px-2 text-[10px] font-extrabold transition ${
                        selected
                          ? ch.id === 'jazzcash'
                            ? 'bg-rose-600 text-white'
                            : ch.id === 'easypaisa'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-sky-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {ch.label}
                    </button>
                  )
                })}
              </div>
            </div>
            {netAfterScrap > 0 && splitEnteredTotal > 0 && (
              <span
                className={`tabular-nums rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                  remainingBalance > 0
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {remainingBalance > 0
                  ? `Baqi / Credit: ${formatRs(remainingBalance)}`
                  : changeToReturn > 0
                    ? `Baki Wapis: ${formatRs(changeToReturn)}`
                    : `✓ Match (${formatRs(netAfterScrap)})`}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Hero Full-Width Bill Items Table */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-[#E2EFEA] text-[11px] font-extrabold uppercase tracking-wider text-[#1C211E]">
              <tr>
                <th className="w-24 px-2 py-2.5 text-center">#</th>
                <th className="px-3 py-2.5">Item Name</th>
                <th className="w-36 px-3 py-2.5 text-right">
                  Price (Rs.)
                  <kbd className="ml-1 rounded bg-[#146356]/15 px-1 py-0.5 text-[9px] font-extrabold text-[#146356]">
                    Tab
                  </kbd>
                </th>
                <th className="w-32 px-3 py-2.5 text-center">Qty</th>
                <th className="w-32 px-3 py-2.5 text-right">Total (Rs.)</th>
                <th className="w-24 px-2 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE5]">
              {cart.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6F4EE] text-[#146356]">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-[#1C211E]">Bill abhi khali hai</p>
                    <p className="mt-1 text-xs text-[#6A736E]">
                      Upar <span className="font-bold text-[#146356]">Search &amp; Scan Item (F1 / Alt+I)</span> se item likhein ya neeche se add karein.
                    </p>
                  </td>
                </tr>
              ) : (
                cart.map((item, idx) => {
                  const isEditingName = editingNameId === item.id
                  const isWarrantyOpen = expandedWarrantyId === item.id
                  const hasActiveWarranty = Boolean(item.showWarranty && item.warranty?.trim())
                  const lineAmt = Math.round(item.price * item.qty)
                  const stockInfo = item.itemId ? stockMap.get(item.itemId) : undefined
                  const isInsertTarget = insertAfterIndex === idx
                  const isDragOver = dragOverIdx === idx && dragFromIdx !== null && dragFromIdx !== idx
                  const toggleWarrantyOpen = () =>
                    setExpandedWarrantyId((prev) => (prev === item.id ? null : item.id))

                  return (
                    <tr
                      key={item.id}
                      draggable={Boolean(onMoveCartItem && cart.length > 1 && !isEditingName)}
                      onDragStart={(e) => {
                        if (!onMoveCartItem || isEditingName) return
                        setDragFromIdx(idx)
                        setDragOverIdx(idx)
                        e.dataTransfer.effectAllowed = 'move'
                        try {
                          e.dataTransfer.setData('text/plain', String(idx))
                        } catch {
                          // ignore dataTransfer errors
                        }
                      }}
                      onDragOver={(e) => {
                        if (dragFromIdx === null) return
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverIdx !== idx) setDragOverIdx(idx)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragFromIdx !== null && dragFromIdx !== idx && onMoveCartItem) {
                          setInsertAfterIndex(null)
                          onMoveCartItem(dragFromIdx, idx)
                        }
                        setDragFromIdx(null)
                        setDragOverIdx(null)
                      }}
                      onDragEnd={() => {
                        setDragFromIdx(null)
                        setDragOverIdx(null)
                      }}
                      className={`group transition ${
                        dragFromIdx === idx
                          ? 'bg-[#E2EFEA]/60 opacity-60'
                          : isDragOver
                            ? dragFromIdx !== null && dragFromIdx < idx
                              ? 'border-b-2 border-[#146356] bg-[#E2EFEA]/45'
                              : 'border-t-2 border-[#146356] bg-[#E2EFEA]/45'
                            : isInsertTarget
                              ? 'border-b-2 border-[#146356] bg-[#E2EFEA]/35'
                              : 'hover:bg-[#FAF9F5]'
                      }`}
                      onClick={(e) => {
                        const target = e.target as HTMLElement
                        if (target.closest('input, button, select')) return
                        toggleWarrantyOpen()
                      }}
                    >
                      <td className="tabular-nums px-1.5 py-2 text-center text-xs font-bold text-[#6A736E]">
                        <div className="flex items-center justify-center gap-0.5">
                          {onMoveCartItem && cart.length > 1 && (
                            <span
                              title="Drag karke upar / neeche karein"
                              className="cursor-grab text-[#9AA29C] active:cursor-grabbing group-hover:text-[#146356]"
                            >
                              <GripVertical className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <span className="min-w-[1.2rem] text-center">{idx + 1}</span>
                          {onMoveCartItem && cart.length > 1 && (
                            <div className="flex flex-col leading-none">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => {
                                  setInsertAfterIndex(null)
                                  onMoveCartItem(idx, idx - 1)
                                }}
                                title="Upar le jayein"
                                aria-label={`Move ${item.name} up`}
                                className="flex h-3.5 w-4 items-center justify-center rounded text-[#6A736E] hover:bg-[#E2EFEA] hover:text-[#146356] disabled:opacity-25"
                              >
                                <ArrowUp className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === cart.length - 1}
                                onClick={() => {
                                  setInsertAfterIndex(null)
                                  onMoveCartItem(idx, idx + 1)
                                }}
                                title="Neeche le jayein"
                                aria-label={`Move ${item.name} down`}
                                className="flex h-3.5 w-4 items-center justify-center rounded text-[#6A736E] hover:bg-[#E2EFEA] hover:text-[#146356] disabled:opacity-25"
                              >
                                <ArrowDown className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {isEditingName ? (
                          <input
                            type="text"
                            autoFocus
                            value={item.name}
                            onChange={(e) => onUpdateCartItem(item.id, { name: e.target.value })}
                            onBlur={() => setEditingNameId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') setEditingNameId(null)
                            }}
                            aria-label="Edit item name"
                            className="h-8 w-full max-w-md rounded-lg border border-[#146356] bg-white px-2.5 text-sm font-semibold text-[#1C211E] focus:outline-none"
                          />
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={toggleWarrantyOpen}
                              title="Click to show/hide warranty"
                              className="text-left text-[13.5px] font-bold text-[#1C211E] hover:text-[#146356]"
                            >
                              {item.name}
                            </button>
                            {item.itemId && (item.hasPhoto || photoMap.has(item.itemId)) && (
                              <LazyPhotoPreview
                                size="xs"
                                itemId={item.itemId}
                                itemName={item.name}
                                hasPhoto
                                allowCloud={allowCloudPhoto}
                              />
                            )}
                            {item.isOutsideItem && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-900">
                                Outside
                              </span>
                            )}
                            {stockInfo && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                                  stockInfo.main <= 0
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                Stock: {stockInfo.main}
                              </span>
                            )}
                            {hasActiveWarranty && (
                              <button
                                type="button"
                                onClick={toggleWarrantyOpen}
                                title={`Warranty: ${item.warranty?.trim()}`}
                                className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-[#C86D24] ring-1 ring-amber-200"
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {item.warranty?.trim()}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingNameId(item.id)}
                              title="Rename item"
                              className="flex h-6 w-6 items-center justify-center rounded-md text-[#8A918C] opacity-70 transition hover:bg-[#E2EFEA] hover:text-[#146356] hover:opacity-100"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        {isWarrantyOpen && (
                          <div className="mt-1.5 flex max-w-md items-center gap-1.5 rounded-lg border border-[#CFCBC2] bg-[#FAF9F5] px-2.5 py-1.5 focus-within:border-[#146356] focus-within:bg-white">
                            <ShieldCheck
                              className={`h-3.5 w-3.5 shrink-0 ${
                                hasActiveWarranty ? 'text-[#C86D24]' : 'text-[#7C857F]'
                              }`}
                            />
                            <input
                              type="text"
                              autoFocus
                              value={item.warranty || ''}
                              onChange={(e) => {
                                const val = e.target.value
                                onUpdateCartItem(item.id, {
                                  warranty: val,
                                  showWarranty: val.trim().length > 0,
                                })
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') {
                                  setExpandedWarrantyId(null)
                                }
                              }}
                              placeholder="Warranty note (optional, e.g. 1 Year)"
                              className="w-full bg-transparent text-xs font-medium text-[#1C211E] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setExpandedWarrantyId(null)}
                              className="text-[#88908B] hover:text-[#1C211E]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          ref={(el) => {
                            priceInputRefs.current[idx] = el
                          }}
                          type="text"
                          inputMode="numeric"
                          aria-label={`Price for ${item.name}`}
                          value={item.price === 0 ? '' : formatAmountPlain(item.price)}
                          placeholder="0"
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/[^\d]/g, '')
                            onUpdateCartItem(item.id, {
                              price: digits ? Math.max(0, Math.round(Number(digits))) : 0,
                            })
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                              e.preventDefault()
                              if (idx + 1 < cart.length) {
                                focusPriceRow(idx + 1)
                              }
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault()
                              if (idx - 1 >= 0) {
                                focusPriceRow(idx - 1)
                              }
                            } else if (e.key === 'Enter') {
                              e.preventDefault()
                              if (idx + 1 < cart.length) {
                                focusPriceRow(idx + 1)
                              } else {
                                invoiceSearchRef.current?.focus()
                              }
                            } else if (e.key === 'Delete') {
                              e.preventDefault()
                              const remainingCount = cart.length - 1
                              onRemoveCartItem(item.id)
                              window.setTimeout(() => {
                                if (remainingCount <= 0) {
                                  invoiceSearchRef.current?.focus()
                                } else {
                                  const nextIdx = Math.min(idx, remainingCount - 1)
                                  focusPriceRow(nextIdx)
                                }
                              }, 25)
                            } else if (e.key === 'Escape') {
                              e.preventDefault()
                              invoiceSearchRef.current?.focus()
                            }
                          }}
                          title="↑↓ row • Enter next • Delete item • Esc search"
                          className="tabular-nums h-9 w-28 rounded-lg border border-[#D4D1C7] bg-[#F6F4EE]/70 px-2.5 text-right text-sm font-bold text-[#1C211E] placeholder:text-[#8A918C] focus:border-[#146356] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#146356]/25"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="mx-auto flex h-9 w-28 items-center justify-between rounded-lg bg-[#F6F4EE] px-1">
                          <button
                            type="button"
                            onClick={() =>
                              item.qty <= 1
                                ? onRemoveCartItem(item.id)
                                : onUpdateCartItem(item.id, { qty: item.qty - 1 })
                            }
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[#1C211E] hover:bg-white"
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
                                qty: Math.max(
                                  1,
                                  Math.round(sanitizeNumberInput(e.target.value)) || 1,
                                ),
                              })
                            }
                            className="tabular-nums w-9 bg-transparent text-center text-sm font-bold text-[#1C211E] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => onUpdateCartItem(item.id, { qty: item.qty + 1 })}
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[#1C211E] hover:bg-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right text-sm font-extrabold text-[#146356]">
                        {formatRs(lineAmt)}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              isInsertTarget ? setInsertAfterIndex(null) : startInsertAfter(idx)
                            }
                            title={
                              isInsertTarget
                                ? 'Insert cancel karein'
                                : `Item #${idx + 1} ke baad naya item daalein`
                            }
                            aria-label={`Insert item after ${item.name}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                              isInsertTarget
                                ? 'bg-[#146356] text-white'
                                : 'text-[#146356] hover:bg-[#E2EFEA]'
                            }`}
                          >
                            {isInsertTarget ? (
                              <X className="h-4 w-4" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInsertAfterIndex(null)
                              onRemoveCartItem(item.id)
                            }}
                            aria-label={`Remove ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Bottom Quick-Add Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#E5E2D9] bg-[#FAF9F5] px-3 py-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4D1C7] bg-white px-3 text-[11.5px] font-bold text-[#146356] hover:bg-[#E2EFEA]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </button>
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4D1C7] bg-white px-3 text-[11.5px] font-bold text-[#146356] hover:bg-[#E2EFEA]"
            >
              <ListPlus className="h-3.5 w-3.5" />
              Add List
            </button>
            <button
              type="button"
              onClick={() => setOutsideOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 text-[11.5px] font-bold text-amber-900 hover:bg-amber-100"
            >
              <Store className="h-3.5 w-3.5" />
              Outside Item
            </button>
            {scrapCategories.length > 0 && onChangeBillScrapItems && (
              <button
                type="button"
                onClick={() => setScrapModalMode('exchange')}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-[11.5px] font-bold text-[#146356] hover:bg-emerald-100"
              >
                <Scale className="h-3.5 w-3.5" />
                + Scrap Kaato
              </button>
            )}
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Bill
            </button>
          )}
        </div>
      </div>

      {/* Bottom Compact Summary & Action Dock (Inspired by BILLTEN, Clean 2-Part Bar) */}
      <div className="grid shrink-0 grid-cols-12 gap-3 rounded-2xl border border-[#E5E2D9] bg-white p-3 shadow-sm">
        {/* Left: Discount, Advance/Biyana, Cash Paid & Scrap Info */}
        <div className="col-span-5 flex flex-col justify-between gap-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-[#6A736E]">
                Discount (Rs.)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={discount > 0 ? formatAmountPlain(discount) : ''}
                onChange={(e) => handleDiscountChange(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="0"
                className="tabular-nums h-9 w-full rounded-xl border border-[#D4D1C7] bg-[#F6F4EE]/70 px-2.5 text-sm font-bold text-[#1C211E] focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-[#8E5615]">
                {isUdhaar ? 'Abhi Diye (Rs.)' : 'Advance / Biyana'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                disabled={netAfterScrap <= 0 || !onChangeAdvancePaid}
                value={
                  advancePaid !== null && advancePaid > 0 ? formatAmountPlain(advancePaid) : ''
                }
                placeholder="0"
                onChange={(e) => {
                  if (!onChangeAdvancePaid) return
                  const digits = e.target.value.replace(/[^\d]/g, '')
                  if (!digits) {
                    onChangeAdvancePaid(null)
                    return
                  }
                  const val = Math.max(0, Math.round(Number(digits)))
                  onChangeAdvancePaid(Math.min(netAfterScrap, val))
                }}
                className="tabular-nums h-9 w-full rounded-xl border border-[#ECCDA5] bg-[#FAF3E8] px-2.5 text-sm font-bold text-[#1C211E] focus:border-[#C86D24] focus:bg-white focus:outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-[#146356]">
                Baki (Wapis)
              </label>
              <div
                className={`tabular-nums flex h-9 w-full items-center justify-center rounded-xl border px-2.5 text-sm font-black transition ${
                  changeToReturn > 0
                    ? 'border-emerald-400 bg-emerald-600 text-white shadow-xs'
                    : 'border-[#D4D1C7] bg-[#F6F4EE]/80 text-[#1C211E]'
                }`}
              >
                {formatRs(changeToReturn)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              disabled={cart.length === 0 && billScrapItems.length === 0}
              onClick={() => {
                onHoldBill()
                setPaidInput('')
                setEditingNameId(null)
                setExpandedWarrantyId(null)
                setPanelTab('bill')
              }}
              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#ECCDA5] bg-[#FAF3E8] px-2.5 text-[11px] font-extrabold text-[#8E5615] transition hover:bg-[#FBEAD6] disabled:opacity-50"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Hold
            </button>
            {billScrapItems.length > 0 ? (
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[#B8D2C8] bg-[#E2EFEA]/70 px-2.5 py-1">
                <div className="min-w-0 truncate text-[10.5px] font-bold text-[#146356]">
                  Scrap: {billScrapItems.map((s) => `${s.categoryName} ${s.weightKg}kg`).join(', ')} (-{formatRs(scrapCredit)})
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {cashRefundToCustomer > 0 && onChangeCashRefundSource && (
                    <select
                      value={cashRefundSource}
                      onChange={(e) => onChangeCashRefundSource(e.target.value as MoneySource)}
                      className="h-6 rounded border border-amber-300 bg-amber-50 px-1 text-[10px] font-bold text-amber-950"
                    >
                      {MONEY_SOURCES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.shortLabel}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setScrapModalMode('exchange')}
                    className="text-[10.5px] font-bold text-[#146356] underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeBillScrapItems?.([])}
                    className="text-[11px] font-bold text-rose-600"
                  >
                    ×
                  </button>
                </div>
              </div>
            ) : (
              <div className="min-w-0 truncate text-[10px] font-medium text-[#6A736E]">
                <span className="font-bold text-[#146356]">Tab</span> Price •{' '}
                <span className="font-bold text-[#146356]">Esc</span> Search •{' '}
                <span className="font-bold text-[#146356]">F9</span> Cash → Print
              </div>
            )}
          </div>
        </div>

        {/* Right: 6 Colorful Summary Tiles + Action Buttons */}
        <div className="col-span-7 flex flex-col justify-between gap-2">
          <div className="grid grid-cols-6 gap-2">
            {scrapCredit > 0 ? (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-center">
                  <div className="text-[9px] font-bold uppercase text-slate-500">Bill Total</div>
                  <div className="flex items-center justify-center gap-0.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Custom Grand Total"
                      value={
                        customTotal !== null
                          ? customTotal > 0
                            ? formatAmountPlain(customTotal)
                            : ''
                          : effectiveTotal > 0
                            ? formatAmountPlain(effectiveTotal)
                            : ''
                      }
                      placeholder="0"
                      onChange={(e) => handleGrandTotalInput(e.target.value.replace(/[^\d]/g, ''))}
                      className="tabular-nums w-full bg-transparent text-center text-xs font-black text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50 px-2 py-1.5 text-center">
                  <div className="text-[9px] font-bold uppercase text-teal-700">Scrap Less</div>
                  <div className="tabular-nums text-xs font-black text-rose-700">
                    -{formatAmountPlain(scrapCredit)}
                  </div>
                </div>
                <div
                  className={`col-span-2 rounded-xl border px-2.5 py-1.5 text-center text-white shadow-xs ${
                    cashRefundToCustomer > 0
                      ? 'border-amber-400 bg-amber-600'
                      : 'border-emerald-300 bg-emerald-600'
                  }`}
                >
                  <div
                    className={`text-[9px] font-bold uppercase ${
                      cashRefundToCustomer > 0 ? 'text-amber-100' : 'text-emerald-100'
                    }`}
                  >
                    {cashRefundToCustomer > 0 ? 'Cash Wapis (Customer)' : 'Net Payable (Lena Hai)'}
                  </div>
                  <div className="tabular-nums text-base font-black leading-tight">
                    {formatRs(cashRefundToCustomer > 0 ? cashRefundToCustomer : netAfterScrap)}
                  </div>
                </div>
                <div
                  className={`rounded-xl border px-2 py-1.5 text-center ${
                    remainingBalance > 0
                      ? 'border-rose-200 bg-rose-50'
                      : 'border-amber-200 bg-amber-50'
                  }`}
                >
                  <div
                    className={`text-[9px] font-bold uppercase ${
                      remainingBalance > 0 ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {remainingBalance > 0 ? 'Credit / Baqi' : 'Discount'}
                  </div>
                  <div
                    className={`tabular-nums text-xs font-black ${
                      remainingBalance > 0 ? 'text-rose-900' : 'text-amber-900'
                    }`}
                  >
                    {formatAmountPlain(remainingBalance > 0 ? remainingBalance : discount)}
                  </div>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50 px-2 py-1.5 text-center">
                  <div className="text-[9px] font-bold uppercase text-sky-700">Total Pcs</div>
                  <div className="tabular-nums text-xs font-black text-sky-900">{totalPcs}</div>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center">
                  <div className="text-[9.5px] font-bold uppercase text-slate-500">Sub Total</div>
                  <div className="tabular-nums text-xs font-black text-slate-900">
                    {formatAmountPlain(subtotal)}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-2 py-1.5 text-center">
                  <div className="text-[9.5px] font-bold uppercase text-amber-700">Discount</div>
                  <div className="tabular-nums text-xs font-black text-amber-900">
                    {formatAmountPlain(discount)}
                  </div>
                </div>
                <div className="col-span-2 rounded-xl border border-emerald-300 bg-emerald-600 px-2.5 py-1 text-center text-white shadow-xs">
                  <div className="text-[9.5px] font-bold uppercase text-emerald-100">
                    Grand Total (Editable)
                  </div>
                  <div className="flex items-center justify-center gap-0.5">
                    <span className="text-[11px] font-bold text-emerald-100">Rs.</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Custom Grand Total"
                      value={
                        customTotal !== null
                          ? customTotal > 0
                            ? formatAmountPlain(customTotal)
                            : ''
                          : effectiveTotal > 0
                            ? formatAmountPlain(effectiveTotal)
                            : ''
                      }
                      placeholder="0"
                      onChange={(e) => handleGrandTotalInput(e.target.value.replace(/[^\d]/g, ''))}
                      className="tabular-nums w-28 bg-transparent text-center text-sm font-black text-white placeholder:text-emerald-200 focus:outline-none"
                    />
                  </div>
                </div>
                <div
                  className={`rounded-xl border px-2 py-1.5 text-center ${
                    remainingBalance > 0
                      ? 'border-rose-200 bg-rose-50'
                      : 'border-teal-200 bg-teal-50'
                  }`}
                >
                  <div
                    className={`text-[9.5px] font-bold uppercase ${
                      remainingBalance > 0 ? 'text-rose-700' : 'text-teal-700'
                    }`}
                  >
                    {remainingBalance > 0 ? 'Credit / Baqi' : 'Scrap Less'}
                  </div>
                  <div
                    className={`tabular-nums text-xs font-black ${
                      remainingBalance > 0 ? 'text-rose-900' : 'text-teal-900'
                    }`}
                  >
                    {formatAmountPlain(remainingBalance > 0 ? remainingBalance : 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50 px-2 py-1.5 text-center">
                  <div className="text-[9.5px] font-bold uppercase text-sky-700">Total Pcs</div>
                  <div className="tabular-nums text-xs font-black text-sky-900">{totalPcs}</div>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              ref={printBtnRef}
              type="button"
              disabled={cart.length === 0 && billScrapItems.length === 0}
              onClick={() => {
                if (!isStaff && !requiresApproval) {
                  pendingPrintNodeRef.current = activeReceiptNode()
                  setPrePrintOpen(true)
                  return
                }
                if (!ensureCustomerInfoForAction('desktop')) return
                onPrintLan(activeReceiptNode())
                setPaidInput('')
                setEditingNameId(null)
                setExpandedWarrantyId(null)
                setPanelTab('bill')
                setTimeout(() => invoiceSearchRef.current?.focus(), 60)
              }}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold text-white shadow-xs transition focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300 ${
                requiresApproval
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#146356] hover:bg-[#0F4E44]'
              }`}
            >
              <Printer className="h-4 w-4" />
              {requiresApproval ? 'Send Approve' : 'Print & Save'}
            </button>
            <button
              type="button"
              disabled={cart.length === 0 && billScrapItems.length === 0}
              onClick={() => {
                if (!ensureCustomerInfoForAction('desktop')) return
                onSaveBill()
                setPaidInput('')
                setEditingNameId(null)
                setExpandedWarrantyId(null)
                setPanelTab('bill')
              }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#146356] bg-[#E2EFEA] text-xs font-extrabold text-[#146356] transition hover:bg-[#cfe5dc] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Only
            </button>
            <button
              type="button"
              disabled={(cart.length === 0 && billScrapItems.length === 0) || !canShare}
              onClick={() => {
                if (!canShare) return
                if (!ensureCustomerInfoForAction('desktop')) return
                setPanelTab('receipt')
                setTimeout(() => onShareReceipt(desktopReceiptRef.current), 140)
              }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FBEAD6] text-xs font-extrabold text-[#1C211E] ring-1 ring-[#ECCDA5] transition hover:bg-[#F5DDC0] disabled:opacity-50"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            <div className="flex h-10 items-center gap-1 rounded-xl border-2 border-[#146356]/50 bg-[#F6F4EE]/80 px-2 focus-within:border-[#146356] focus-within:bg-white">
              <div className="flex shrink-0 flex-col leading-none">
                <span className="text-[8px] font-extrabold uppercase text-[#146356]">Cash</span>
                <kbd className="mt-0.5 rounded bg-[#146356]/15 px-1 py-0.2 text-[8px] font-extrabold text-[#146356]">
                  F9
                </kbd>
              </div>
              <input
                ref={cashReceivedRef}
                type="text"
                inputMode="numeric"
                aria-label="Cash Received (F9)"
                value={
                  paidInput.trim() && sanitizeNumberInput(paidInput) > 0
                    ? formatAmountPlain(Math.round(sanitizeNumberInput(paidInput)))
                    : paidInput
                }
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '')
                  setPaidInput(digits)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (cart.length > 0 || billScrapItems.length > 0)) {
                    e.preventDefault()
                    e.stopPropagation()
                    if (e.repeat) return
                    printBtnRef.current?.click()
                    return
                  }
                  if (e.key === 'Tab' && !e.shiftKey) {
                    if (cart.length === 0) return
                    e.preventDefault()
                    const now = Date.now()
                    if (now - lastCashTabRef.current < 550) {
                      lastCashTabRef.current = 0
                      printBtnRef.current?.click()
                    } else {
                      lastCashTabRef.current = now
                      printBtnRef.current?.focus()
                    }
                  }
                }}
                placeholder="0"
                className="tabular-nums h-full min-w-0 flex-1 bg-transparent text-right text-sm font-black text-[#1C211E] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Receipt Preview Modal for Desktop Invoice View */}
      {panelTab === 'receipt' && (
        <div
          className="fixed inset-0 z-[80] hidden items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px] lg:flex"
          onClick={() => setPanelTab('bill')}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-[#F6F4EE] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E2D9] bg-white px-4 py-3">
              <h3 className="text-sm font-extrabold text-[#1C211E]">Thermal Receipt Preview</h3>
              <button
                type="button"
                onClick={() => setPanelTab('bill')}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <ThermalReceipt
                ref={desktopReceiptRef}
                id="desktop-thermal-preview"
                receipt={liveReceipt}
                settings={settings}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#E5E2D9] bg-white p-3">
              <button
                type="button"
                disabled={cart.length === 0 && billScrapItems.length === 0}
                onClick={() => {
                  if (!ensureCustomerInfoForAction('desktop')) return
                  onPrintLan(desktopReceiptRef.current)
                  setPaidInput('')
                  setPanelTab('bill')
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#146356] text-xs font-extrabold text-white"
              >
                <Printer className="h-4 w-4" />
                {requiresApproval ? 'Send to Approve' : 'Print Receipt'}
              </button>
              <button
                type="button"
                disabled={(cart.length === 0 && billScrapItems.length === 0) || !canShare}
                onClick={() => {
                  if (!ensureCustomerInfoForAction('desktop')) return
                  onShareReceipt(desktopReceiptRef.current)
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FBEAD6] text-xs font-extrabold text-[#1C211E] ring-1 ring-[#ECCDA5]"
              >
                <Share2 className="h-4 w-4" />
                Share
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div
      className={
        desktopLayout === 'invoice'
          ? 'mx-auto w-full max-w-[1440px] lg:flex lg:h-[calc(100vh-64px)] lg:flex-col lg:px-4 lg:py-3'
          : 'mx-auto w-full max-w-7xl lg:grid lg:h-[calc(100vh-64px)] lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-5 lg:px-5 lg:py-4 xl:grid-cols-[minmax(0,1fr)_430px]'
      }
    >
      {desktopLayout === 'invoice' && renderDesktopInvoiceWorkspace()}

      {/* Left Column: Catalog (Always shown on Mobile; shown on Desktop when Cards View is active) */}
      <div
        className={`min-h-0 min-w-0 flex-col px-4 pt-3 pb-36 lg:p-0 ${
          desktopLayout === 'invoice' ? 'flex lg:hidden' : 'flex'
        }`}
      >
        {/* Staff Personal Commission, 150k Target & My History (ONLY their own stats!) */}
        {isStaff && staffEarnings && (
          <div className={`mb-3 rounded-2xl border border-[#C5DDD4] bg-[#E2EFEA]/85 p-3 ${hasSearchQuery || mobileSearchFocused ? 'hidden lg:block' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                  My Commission Today
                </div>
                <div className="tabular-nums text-sm font-extrabold text-[#146356]">
                  {formatRs(staffEarnings.todayCommission)}
                </div>
                <div className="text-[10px] font-semibold text-[#50665E]">
                  {staffEarnings.todayBills} bill{staffEarnings.todayBills === 1 ? '' : 's'} • Sale{' '}
                  {formatRs(staffEarnings.todaySales)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                  Total Earning Today
                </div>
                <div className="tabular-nums text-sm font-extrabold text-[#1C211E]">
                  {formatRs(staffEarnings.totalEarning)}
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen((prev) => !prev)}
                  className="mt-1 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-[#146356] ring-1 ring-[#B8D2C8] transition hover:bg-[#F6F4EE]"
                >
                  {historyOpen ? 'Hide History' : 'My History'}
                </button>
              </div>
            </div>
            <div className="mt-2.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-[#2C423B]">
                <span className="inline-flex items-center gap-1">
                  <Target className="h-3.5 w-3.5 text-[#146356]" />
                  Aaj ka Target: {formatRs(staffEarnings.todaySales)} / Rs. 150,000 ({staffEarnings.targetPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#C5DDD4]">
                <div
                  style={{ width: `${staffEarnings.targetPct}%` }}
                  className={`h-full rounded-full transition-all ${
                    staffEarnings.targetAchieved ? 'bg-emerald-600' : 'bg-[#146356]'
                  }`}
                />
              </div>
              <div
                className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  staffEarnings.targetAchieved
                    ? 'border-emerald-300 bg-emerald-600 text-white'
                    : 'border-amber-300 bg-amber-100 text-amber-950'
                }`}
              >
                <span className="text-[11px] font-extrabold uppercase tracking-wide">
                  {staffEarnings.targetAchieved ? 'Target Complete!' : 'Baqi Target (150k)'}
                </span>
                <span className="tabular-nums text-lg font-black leading-none tracking-tight">
                  {staffEarnings.targetAchieved
                    ? `+${formatRs(staffEarnings.targetBonus)} Bonus!`
                    : formatRs(Math.max(0, 150000 - staffEarnings.todaySales))}
                </span>
              </div>
            </div>

            {historyOpen && (
              <div className="mt-3 rounded-xl border border-[#C5DDD4] bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold text-[#1C211E]">
                    My History (PKT Days)
                  </span>
                  <div className="flex gap-1">
                    {([6, 7, 14] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setHistoryDays(d)}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          historyDays === d
                            ? 'bg-[#146356] text-white'
                            : 'bg-[#F6F4EE] text-[#4C5550]'
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-[10.5px]">
                    <thead className="sticky top-0 bg-white text-[9.5px] font-bold uppercase text-slate-500">
                      <tr className="border-b border-slate-100">
                        <th className="py-1">Date</th>
                        <th className="py-1 text-center">Bills</th>
                        <th className="py-1 text-right">Sales</th>
                        <th className="py-1 text-right">Comm.</th>
                        <th className="py-1 text-right">Earning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staffEarnings.history.slice(0, historyDays).map((day) => (
                        <tr key={day.dateKey}>
                          <td className="py-1.5 font-bold text-slate-800">{day.label}</td>
                          <td className="tabular-nums py-1.5 text-center text-slate-600">{day.bills}</td>
                          <td className="tabular-nums py-1.5 text-right font-semibold text-slate-800">
                            {formatRs(day.sales)}
                          </td>
                          <td className="tabular-nums py-1.5 text-right font-semibold text-[#146356]">
                            {formatRs(day.commission)}
                          </td>
                          <td className="tabular-nums py-1.5 text-right font-extrabold text-[#1C211E]">
                            {formatRs(day.earning)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Peach Toolbar Pills + Search Pill */}
        <div className="space-y-3">
          <div className={`grid-cols-4 gap-1.5 sm:gap-2 ${hasSearchQuery || mobileSearchFocused ? 'hidden lg:grid' : 'grid'}`}>
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="flex h-10 items-center justify-center gap-1 rounded-2xl bg-[#FBEAD6] px-2 text-[11px] font-bold text-[#1C211E] transition hover:bg-[#F5DDC0] active:scale-[0.98]"
            >
              <ListPlus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">List</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="flex h-10 items-center justify-center gap-1 rounded-2xl bg-[#FBEAD6] px-2 text-[11px] font-bold text-[#1C211E] transition hover:bg-[#F5DDC0] active:scale-[0.98]"
            >
              <PlusCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Quick</span>
            </button>
            <button
              type="button"
              onClick={() => setOutsideOpen(true)}
              className="flex h-10 items-center justify-center gap-1 rounded-2xl border border-amber-300 bg-amber-50 px-2 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100 active:scale-[0.98]"
            >
              <Store className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Outside</span>
            </button>
            <button
              type="button"
              onClick={() => setHeldOpen(true)}
              className={`relative flex h-10 items-center justify-center gap-1 rounded-2xl px-2 text-[11px] font-bold transition active:scale-[0.98] ${
                heldBills.length > 0
                  ? 'bg-[#146356] text-white'
                  : 'bg-[#FBEAD6] text-[#1C211E] hover:bg-[#F5DDC0]'
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Held</span>
              {heldBills.length > 0 && (
                <span className="tabular-nums flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[9.5px] font-extrabold text-[#146356]">
                  {heldBills.length}
                </span>
              )}
            </button>
          </div>

          {scrapCategories.length > 0 && (onChangeBillScrapItems || (!isStaff && onDirectScrapBuy)) && (
            <div className={`gap-1.5 ${hasSearchQuery || mobileSearchFocused ? 'hidden lg:grid' : 'grid'} ${!isStaff && onDirectScrapBuy ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {onChangeBillScrapItems && (
                <button
                  type="button"
                  onClick={() => setScrapModalMode('exchange')}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-extrabold text-[#146356] transition hover:bg-emerald-100 active:scale-[0.98]"
                >
                  <Scale className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Scrap Kaato{billScrapItems.length > 0 ? ` (-${formatRs(scrapCredit)})` : ' (Bill se)'}
                  </span>
                </button>
              )}
              {!isStaff && onDirectScrapBuy && (
                <button
                  type="button"
                  onClick={() => setScrapModalMode('buy')}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-[#146356] bg-[#146356] px-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#0F4E44] active:scale-[0.98]"
                >
                  <Scale className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Scrap Kharid (Cash Do)</span>
                </button>
              )}
            </div>
          )}

          {insertAfterIndex !== null && cart[insertAfterIndex] && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#146356] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs">
              <span className="truncate">
                Item #{insertAfterIndex + 1} ({cart[insertAfterIndex].name}) ke baad add hoga
              </span>
              <button
                type="button"
                onClick={() => setInsertAfterIndex(null)}
                className="shrink-0 rounded-lg bg-white/20 px-2 py-0.5 text-[10px] font-extrabold hover:bg-white/30"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-[#5A625D]" />
              <input
                ref={mobileSearchRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={search}
                onFocus={() => setMobileSearchFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setMobileSearchFocused(false), 180)
                }}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleMobileSearchKeyDown}
                placeholder="Search items by name or code..."
                aria-label="Search register catalog"
                className="h-12 w-full rounded-full border border-[#CBC8BE] bg-[#F6F4EE] pr-10 pl-11 text-sm font-medium text-[#1C211E] placeholder:text-[#6E7771] focus:border-[#146356] focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearch('')
                    mobileSearchRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#5A625D] shadow-2xs hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex h-12 shrink-0 items-center rounded-full border border-[#CBC8BE] bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  viewMode === 'grid'
                    ? 'bg-[#FBEAD6] text-[#1C211E]'
                    : 'text-[#6E7771] hover:text-[#1C211E]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  viewMode === 'list'
                    ? 'bg-[#FBEAD6] text-[#1C211E]'
                    : 'text-[#6E7771] hover:text-[#1C211E]'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => switchDesktopLayout('invoice')}
                title="Switch to Sale Invoice Table View"
                aria-label="Invoice table view"
                className="ml-1 hidden h-9 items-center gap-1 rounded-full bg-[#146356] px-3 text-[11px] font-extrabold text-white transition hover:bg-[#0F4E44] lg:flex"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Invoice
              </button>
            </div>
          </div>

          {/* Category Chips */}
          <div className={`no-scrollbar -mx-4 gap-1.5 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:px-0 ${hasSearchQuery ? 'hidden lg:flex' : 'flex'}`}>
            {categories.map((cat) => {
              const active = selectedCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#146356] text-white'
                      : 'border border-[#DDD9CF] bg-white/80 text-[#4C5550] hover:bg-white'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>

        {/* Clean White Product Tiles — matching Screenshot 4 */}
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-0.5">
          {filteredCatalog.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CBC8BE] bg-white/70 px-6 py-10 text-center">
              <p className="text-sm font-semibold text-[#1C211E]">
                No items match &quot;{search}&quot;
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setSelectedCategory('All')
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBC8BE] bg-white px-4 text-xs font-bold text-[#1C211E]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuickInitialName(search.trim())
                    setQuickOpen(true)
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FBEAD6] px-4 text-xs font-bold text-[#1C211E]"
                >
                  <PlusCircle className="h-4 w-4" />
                  Add as Quick Item
                </button>
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              {filteredCatalog.map((item) => {
                const linesCount = countByItemId.get(item.id) ?? 0
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onMouseDown={(e) => {
                      if (
                        window.innerWidth < 1024 &&
                        document.activeElement === mobileSearchRef.current
                      ) {
                        e.preventDefault()
                      }
                    }}
                    onClick={() => handleTapMobileCatalogItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleTapMobileCatalogItem(item)
                      }
                    }}
                    className={`relative flex min-h-[96px] cursor-pointer flex-col justify-between rounded-2xl bg-white p-4 text-left shadow-[0_1px_3px_rgba(28,33,30,0.04)] transition active:scale-[0.97] ${
                      linesCount > 0
                        ? 'ring-2 ring-[#146356]/50'
                        : 'ring-1 ring-[#ECE9E0] hover:ring-[#CFCBC0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-[#1C211E]">
                        {item.name}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <LazyPhotoPreview
                          itemId={item.id}
                          itemName={item.name}
                          hasPhoto={item.hasPhoto}
                          allowCloud={allowCloudPhoto}
                        />
                        {linesCount > 0 && (
                          <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FBEAD6] px-1.5 text-[10.5px] font-extrabold text-[#8E5615]">
                            ×{linesCount}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="tabular-nums mt-3 font-mono text-[13.5px] font-semibold text-[#146356]">
                      Rs. {formatAmountPlain(item.price)}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredCatalog.map((item) => {
                const linesCount = countByItemId.get(item.id) ?? 0
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onMouseDown={(e) => {
                      if (
                        window.innerWidth < 1024 &&
                        document.activeElement === mobileSearchRef.current
                      ) {
                        e.preventDefault()
                      }
                    }}
                    onClick={() => handleTapMobileCatalogItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleTapMobileCatalogItem(item)
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 text-left transition active:scale-[0.99] ${
                      linesCount > 0 ? 'ring-2 ring-[#146356]/50' : 'ring-1 ring-[#ECE9E0]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#1C211E]">
                          {item.name}
                        </span>
                        <LazyPhotoPreview
                          itemId={item.id}
                          itemName={item.name}
                          hasPhoto={item.hasPhoto}
                          allowCloud={allowCloudPhoto}
                        />
                        {linesCount > 0 && (
                          <span className="tabular-nums shrink-0 rounded-full bg-[#FBEAD6] px-2 py-0.5 text-[10px] font-extrabold text-[#8E5615]">
                            ×{linesCount}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#6E7771]">
                        {item.category} • {item.barcode || item.sku}
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-mono text-sm font-semibold text-[#146356]">
                      Rs. {formatAmountPlain(item.price)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column (Desktop / Tablet POS Terminal — shown in Cards View only) */}
      <aside
        className={`hidden min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl border border-[#E5E2D9] bg-[#F6F4EE] shadow-sm ${
          desktopLayout === 'cards' ? 'lg:flex' : ''
        }`}
      >
        {renderBillAndReceiptBody(false)}
      </aside>

      {/* Mobile Floating Cart Summary Bar */}
      <div className="fixed inset-x-0 bottom-[74px] z-30 px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#146356] px-4 py-3 text-white shadow-xl shadow-[#146356]/25 transition active:scale-[0.98]"
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBEAD6] text-[#1C211E]">
              <ReceiptText className="h-5 w-5" />
              {cart.length > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-[#146356] ring-2 ring-[#146356]">
                  {cart.length}
                </span>
              )}
            </div>
            <div className="text-left">
              <div className="text-[11px] font-medium text-[#D5E9E2]">
                {cart.length === 0
                  ? 'Current Bill (empty)'
                  : `${cart.length} line(s) • ${paymentMethod}${scrapCredit > 0 ? ` • Scrap -${formatAmountPlain(scrapCredit)}` : ''}`}
              </div>
              <div className="tabular-nums text-base font-extrabold leading-tight">
                {cashRefundToCustomer > 0
                  ? `Wapis: ${formatRs(cashRefundToCustomer)}`
                  : formatRs(scrapCredit > 0 ? netAfterScrap : effectiveTotal)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold">
            View Bill
            <ChevronRight className="h-4 w-4" />
          </div>
        </button>
      </div>

      {/* Mobile Slide-Up Bill & Receipt Sheet */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Current bill and thermal receipt"
            className="animate-slide-up flex h-[91vh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#F6F4EE] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 pb-0.5">
              <span className="h-1 w-10 rounded-full bg-[#4C5550]/45" />
            </div>
            {renderBillAndReceiptBody(true)}
          </div>
        </div>
      )}

      {/* Modals */}
      <BulkAddModal
        open={bulkOpen}
        catalog={activeCatalog}
        canSaveToCatalog={canSaveToCatalog}
        onClose={() => setBulkOpen(false)}
        onAddItems={(items, saveOptions) => {
          onAddCartItems(items, saveOptions, consumeInsertAtIndex())
          if (window.innerWidth < 1024) setDrawerOpen(true)
        }}
      />
      <QuickItemModal
        open={quickOpen}
        initialName={quickInitialName}
        categories={categories.filter((c) => c !== 'All')}
        canSaveToCatalog={canSaveToCatalog}
        onClose={() => {
          setQuickOpen(false)
          setQuickInitialName('')
        }}
        onSubmit={(payload) => {
          onQuickAddItem(payload, consumeInsertAtIndex())
          setSearch('')
          setQuickInitialName('')
          setHighlightIdx(-1)
          searchNavigatedRef.current = false
          setInvoiceSearchOpen(false)
          if (window.innerWidth >= 1024) {
            window.setTimeout(() => invoiceSearchRef.current?.focus(), 40)
          } else if (!drawerOpen) {
            window.setTimeout(() => mobileSearchRef.current?.focus({ preventScroll: true }), 40)
          }
        }}
      />
      <OutsideItemModal
        open={outsideOpen}
        salesmen={billingSalesmen}
        defaultSalesman={salesman}
        onClose={() => setOutsideOpen(false)}
        onSubmit={(payload) => {
          onAddOutsideItem?.(payload, consumeInsertAtIndex())
          if (window.innerWidth < 1024) setDrawerOpen(true)
        }}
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
      {scrapModalMode && (
        <ScrapBillModal
          open={Boolean(scrapModalMode)}
          mode={scrapModalMode}
          categories={scrapCategories}
          initialLines={scrapModalMode === 'exchange' ? billScrapItems : []}
          onClose={() => setScrapModalMode(null)}
          onSaveExchange={(lines) => {
            onChangeBillScrapItems?.(lines)
            if (lines.length > 0 && window.innerWidth < 1024) setDrawerOpen(true)
          }}
          onSaveDirectBuy={onDirectScrapBuy}
          onToast={(m, t) => onToast?.(m, t)}
        />
      )}
      <PrePrintConfirmModal
        open={prePrintOpen}
        salesmen={billingSalesmen}
        selectedSalesman={salesman}
        customerName={customerName}
        customerPhone={customerPhone}
        requiresApproval={requiresApproval}
        requireCustomerInfo={needsCustomerInfo}
        onCancel={() => setPrePrintOpen(false)}
        onConfirm={(data) => {
          if (needsCustomerInfo) {
            const check = validateUdhaarCustomer(data.customerName, data.customerPhone)
            if (!check.ok) {
              onToast?.(check.message, 'error')
              return
            }
          }
          setPrePrintOpen(false)
          onChangeSalesman(data.salesman)
          if (data.customerName !== customerName) onChangeCustomerName(data.customerName)
          if (onChangeCustomerPhone && data.customerPhone !== customerPhone) {
            onChangeCustomerPhone(data.customerPhone)
          }
          onPrintLan(pendingPrintNodeRef.current, data)
          setPaidInput('')
          setEditingNameId(null)
          setExpandedWarrantyId(null)
          setPanelTab('bill')
          setDrawerOpen(false)
          setTimeout(() => invoiceSearchRef.current?.focus(), 60)
        }}
      />
    </div>
  )
}
