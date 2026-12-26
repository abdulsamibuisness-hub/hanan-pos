export type TabId =
  | 'register'
  | 'items'
  | 'receipts'
  | 'settings'
  | 'dashboard'
  | 'transfers'
  | 'dada_abu'
  | 'complaints'
  | 'outside_khata'
  | 'expenses'
  | 'galla'
  | 'customer_khata'
  | 'trash'

export type PaymentMethod = 'Cash' | 'Card' | 'Transfer'

export type StockLocationId = 'main' | 'godown' | 'branch2'

export const STOCK_LOCATIONS: { id: StockLocationId; label: string; shortLabel: string }[] = [
  { id: 'main', label: 'Main Shop', shortLabel: 'Main' },
  { id: 'godown', label: 'Godown', shortLabel: 'Godown' },
  { id: 'branch2', label: 'Second Branch', shortLabel: 'Branch 2' },
]

export type ReceiptStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Printed (LAN)'
  | 'Sent to Print'
  | 'Shared'
  | 'Saved'

export type PaperWidthMm = 58 | 72 | 80

export type DitherMode = 'floyd-steinberg' | 'atkinson' | 'threshold'

export interface StockByLocation {
  main: number
  godown: number
  branch2: number
}

export interface CatalogItem {
  id: string
  barcode?: string
  name: string
  category: string
  sku: string
  price: number
  purchaseCost?: number
  warranty?: string
  stockByLocation?: StockByLocation
  lowStockThreshold?: number
  hasPhoto?: boolean
  photoUpdatedAt?: number
  deletedAt?: number | null
  deletedBy?: string
  createdAt?: number
  updatedAt: number
}

export interface CartItem {
  id: string
  itemId?: string
  barcode?: string
  name: string
  price: number
  purchaseCost?: number | null
  qty: number
  warranty?: string
  showWarranty?: boolean
  hasPhoto?: boolean
  isOutsideItem?: boolean
  outsideShopkeeper?: string
  outsidePaymentMode?: 'Cash' | 'Udhaar'
  outsideBroughtBy?: string
  outsideReason?: string
}

export interface Receipt {
  id: string
  invoiceNumber: string
  createdAt: number
  createdByUid?: string
  customerName?: string
  salesman: string
  paymentMethod: PaymentMethod
  items: CartItem[]
  subtotal: number
  discount: number
  total: number
  advancePaid?: number
  remainingBalance?: number
  balanceSettledAt?: number | null
  balanceSettledMethod?: PaymentMethod
  profit?: number
  stockDeducted?: boolean
  status: ReceiptStatus
  paperWidthMm: PaperWidthMm
  marginMm: number
  note?: string
  deletedAt?: number | null
  deletedBy?: string
}

export interface HeldBill {
  id: string
  ownerId?: string
  label: string
  customerName?: string
  items: CartItem[]
  paymentMethod: PaymentMethod
  salesman: string
  customTotal?: number | null
  advancePaid?: number | null
  heldAt: number
}

export interface StaffPermissions {
  canDirectPrint: boolean
  canManageProducts: boolean
  canAddItems: boolean
  canEditItems: boolean
  canDeleteItems: boolean
  canShareReceipts: boolean
  canEditSettings: boolean
  canPrintChaiSlip: boolean
  canAccessComplaints: boolean
  canAccessTransfers: boolean
  canAccessDadaAbu: boolean
}

export interface AccessRequest {
  uid: string
  email: string
  displayName: string
  requestedAt: number
  status: 'pending' | 'approved' | 'rejected'
}

export interface StaffInvite {
  email: string
  salesmanName: string
  active: boolean
  addedAt: number
  permissions?: Partial<StaffPermissions>
}

export type CloudRole = 'signed-out' | 'owner' | 'staff' | 'pending' | 'deactivated'

export type PrintJobStatus = 'queued' | 'printing' | 'printed' | 'failed' | 'canceled'

export interface PrintJob {
  id: string
  receiptId: string
  invoiceNumber: string
  customerName?: string
  total: number
  isTestPrint?: boolean
  receipt: Receipt
  status: PrintJobStatus
  createdAt: number
  message?: string
  bytesLength?: number
}

export interface PrinterConfig {
  ip: string
  port: number
  autoCut: boolean
  openDrawer: boolean
}

export interface PaperConfig {
  widthMm: PaperWidthMm
  marginMm: number
}

export type ApprovalPrintTarget = 'owner-computer' | 'staff-phone'

export interface ShopSettings {
  shopName: string
  shortName: string
  address: string
  phone: string
  urduPolicy: string
  originalLogoUrl: string
  ditheredLogoUrl: string
  ditherThreshold: number
  ditherMode: DitherMode
  showLogoOnReceipt: boolean
  logoSizePx: number
  salesmen: string[]
  defaultSalesman: string
  requireApprovalBeforePrint: boolean
  approvalPrintTarget: ApprovalPrintTarget
  ownerPin: string
  defaultLowStockThreshold: number
  paper: PaperConfig
  printer: PrinterConfig
  nextInvoiceSeq: number
  nextComplaintSeq: number
  invoicePrefix: string
}

export interface PrintResult {
  ok: boolean
  mode: 'capacitor-tcp' | 'browser-print' | 'queued-lan' | 'error'
  status: ReceiptStatus
  message: string
  bytesLength: number
}

export type PrinterConnectionState = 'online' | 'offline' | 'checking' | 'web-only'

export interface PrinterStatus {
  state: PrinterConnectionState
  latencyMs?: number
  error?: string
  checkedAt?: number
}

// --- Stock Movement & Transfers ---
export type StockMovementReason =
  | 'sale'
  | 'opening'
  | 'adjust'
  | 'transfer-in'
  | 'transfer-out'
  | 'restore'

export interface StockMovement {
  id: string
  itemId: string
  itemName: string
  location: StockLocationId
  delta: number
  reason: StockMovementReason
  refId?: string
  note?: string
  actorName: string
  createdAt: number
}

export interface StockTransfer {
  id: string
  itemId: string
  itemName: string
  from: StockLocationId
  to: StockLocationId
  qty: number
  note?: string
  actorName: string
  createdAt: number
}

// --- Outside / Market Item Khata ---
export interface OutsideEntry {
  id: string
  shopkeeper: string
  itemName: string
  salePrice: number
  purchaseCost: number | null
  qty: number
  paymentMode: 'Cash' | 'Udhaar'
  broughtBy?: string
  reason?: string
  receiptId?: string
  invoiceNumber?: string
  settled: boolean
  settledAt?: number
  createdAt: number
}

// --- Dada Abu Shop Two-Way Weekly Khata ---
export type DadaAbuDirection = 'in' | 'out'

export interface DadaAbuEntry {
  id: string
  direction: DadaAbuDirection
  itemName: string
  qty: number
  rate: number | null
  note?: string
  createdAt: number
  weekId?: string | null
}

export interface DadaAbuWeekSettlement {
  id: string
  settledAt: number
  totalIn: number
  totalOut: number
  netBalance: number // totalIn - totalOut (> 0 means Payable to Dada Abu, < 0 Receivable)
  entryCount: number
  entriesSnapshot: DadaAbuEntry[]
}

// --- Breakage & Complaints ---
export type ComplaintStatus = 'pending_send' | 'sent_company' | 'ready' | 'delivered'

export interface ComplaintStatusEvent {
  status: ComplaintStatus
  at: number
  note?: string
}

export interface Complaint {
  id: string
  number: string
  customerName: string
  phone: string
  itemName: string
  qty: number
  issue: 'Breakage' | 'Repair'
  company: string
  isShopBreakage: boolean
  status: ComplaintStatus
  statusHistory?: ComplaintStatusEvent[]
  sentDate?: number
  sentNote?: string
  createdAt: number
  updatedAt: number
  deletedAt?: number | null
}

// --- Daily Shop Expenses (Kharchay) ---
export type ExpenseCategory = 'Chai' | 'Food' | 'Loader / Rickshaw' | 'Utility / Bills' | 'Misc'

export interface DailyExpense {
  id: string
  dateKey: string // YYYY-MM-DD (PKT)
  category: ExpenseCategory
  amount: number
  note?: string
  addedBy: string
  createdAt: number
  deletedAt?: number | null
}

// --- Cash Opening & Closing (Galla) ---
export interface NoteBreakdown {
  '5000': number
  '1000': number
  '500': number
  '100': number
  '50': number
  '20': number
  '10': number
}

export interface GallaRecord {
  id: string // same as dateKey YYYY-MM-DD
  dateKey: string
  status: 'open' | 'closed'
  openingCash: number
  openingCountedBy: string
  openingAt: number
  openingNotes?: NoteBreakdown
  closingExpected?: number
  cashWithdrawal?: number
  closingCash?: number
  physicalCash?: number
  difference?: number
  closingCountedBy?: string
  closingAt?: number
  closingNotes?: NoteBreakdown
  note?: string
  updatedAt: number
}

// --- Customer Udhaar (Credit) Khata ---
export interface CustomerKhataTx {
  id: string
  type: 'udhaar' | 'payment'
  amount: number
  note?: string
  at: number
}

export interface CustomerKhataEntry {
  id: string
  name: string
  phone: string
  totalUdhaar: number
  paymentsReceived: number
  transactions: CustomerKhataTx[]
  createdAt: number
  updatedAt: number
}
