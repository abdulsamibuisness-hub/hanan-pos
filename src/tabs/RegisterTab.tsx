import {
  ChevronRight,
  LayoutGrid,
  List,
  ListPlus,
  Lock,
  Minus,
  PauseCircle,
  Pencil,
  Plus,
  PlusCircle,
  Printer,
  ReceiptText,
  Save,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ThermalReceipt } from '../components/ThermalReceipt'
import { BulkAddModal } from '../components/modals/BulkAddModal'
import { HeldBillsModal } from '../components/modals/HeldBillsModal'
import { QuickItemModal } from '../components/modals/QuickItemModal'
import { formatAmountPlain, formatRs, sanitizeNumberInput } from '../lib/format'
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
  lockSalesman?: boolean
  customTotal: number | null
  invoiceNumber: string
  heldBills: HeldBill[]
  requiresApproval?: boolean
  settings: ShopSettings
  onAddCatalogItem: (item: CatalogItem) => void
  onAddCartItems: (
    items: CartItem[],
    saveOptions?: { saveToCatalog: boolean; defaultCategory: string; categoriesById: Record<string, string> },
  ) => void
  canSaveToCatalog?: boolean
  canShare?: boolean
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
  onChangeCustomTotal: (total:
