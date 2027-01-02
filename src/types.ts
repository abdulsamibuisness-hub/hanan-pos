export type TabId =
  | 'register'
  | 'items'
  | 'receipts'
  | 'settings'
  | 'dashboard'
  | 'reports'
  | 'transfers'
  | 'dada_abu'
  | 'complaints'
  | 'outside_khata'
  | 'expenses'
  | 'galla'
  | 'accounts'
  | 'staff_attendance'
  | 'staff_khata'
  | 'customer_khata'
  | 'scrap'
  | 'maal_trips'
  | 'purchases'
  | 'activity_log'
  | 'trash'

export type PaymentMethod = 'Cash' | 'Card' | 'Transfer'

export type MoneySource = 'upar_galla' | 'neeche_daraz' | 'bank' | 'jazzcash' | 'easypaisa'
export type AccountChannel = 'bank' | 'jazzcash' | 'easypaisa'

export interface PaymentEntry {
  id: string
  source: 'cash' | AccountChannel
  amount: number
  trxId?: string
  at: number
  note?: string
}

export type StockLocationId = 'main' | 'godown' | 'branch2'

export const STOCK_LOCATIONS: { id: StockLocationId; label: string; shortLabel: string }[] = [
  { id: 'main', label: 'Plaza', shortLabel: 'Plaza' },
  { id: 'godown', label: 'Godown', shortLabel: 'Godown' },
  { id: 'branch2', label: 'Second Branch', shortLabel: 'Branch 2' },
]

export const LIVE_STOCK_LOCATIONS: { id: 'main' | 'godown'; label: string; shortLabel: string }[] = [
  { id: 'main', label: 'Plaza', shortLabel: 'P' },
  { id: 'godown', label: 'Godown', shortLabel: 'G' },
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

export interface ProductCategory {
  name: string
  subCategories: string[]
}

export interface CatalogItem {
  id: string
  barcode?: string
  name: string
  company?: string
  category: string
  subCategory?: string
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
  paidAmount?: number
  paymentBreakdown?: PaymentEntry[]
  transferChannel?: AccountChannel
  scrapItems?: ScrapLineItem[]
  scrapCredit?: number
  cashRefundToCustomer?: number
  cashRefundSource?: MoneySource
  talliedBy?: string
  talliedAt?: number
  approvedBy?: string
  approvedByOwnerId?: string
  approvedAt?: number
  clearedAt?: number | null
  balanceSettledAt?: number | null
  balanceSettledMethod?: PaymentMethod
  customerId?: string
  salesmanId?: string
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
  transferChannel?: AccountChannel
  salesman: string
  customTotal?: number | null
  advancePaid?: number | null
  paymentBreakdown?: PaymentEntry[]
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
  canViewOwnKhata?: boolean
  canAddScrapExchange?: boolean
  canMarkAttendance?: boolean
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
  boundUid?: string
  loginType?: 'google' | 'phone' | 'username'
  loginLabel?: string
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
  ownerWhatsApp?: string
  defaultLowStockThreshold: number
  lateAfterTime?: string // e.g. '10:30' (PKT)
  paper: PaperConfig
  printer: PrinterConfig
  nextInvoiceSeq: number
  nextComplaintSeq: number
  invoicePrefix: string
  categories?: ProductCategory[]
  companies?: string[]
}

export interface AttendanceConfig {
  lateAfterTime: string // HH:mm 24h storage (always displayed in 12h AM/PM)
  pinEnabled: boolean
  pinSalt?: string
  pinHash?: string
  staffOrder?: string[]
  updatedAt: number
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
  kind?: 'transfer' | 'dispatch_branch2' | 'return_branch2'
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
  previousBalance?: number // signed previous balance included in this week (> 0 Payable, < 0 Receivable)
  paidAmount?: number // amount paid to (if netBalance > 0) or received from (if netBalance < 0) Dada Abu
  remainingBalance?: number // signed balance left unpaid and carried forward (> 0 Payable, < 0 Receivable)
  settlementNote?: string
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
  source?: MoneySource // default 'upar_galla' for older records
  trxId?: string
  handledBy?: string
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

// --- Phase 1: Staff Roles & Attendance (Haazri) ---
export type StaffRole = 'Salesman' | 'Helper / Chhota Larka' | 'Godown' | 'Other'

export interface StaffMember {
  id: string
  name: string
  role: StaffRole
  active: boolean
  phone?: string
  address?: string
  monthlySalary?: number
  leftAt?: number | null
  createdAt: number
  linkedEmail?: string
}

export type AttendanceStatus = 'present' | 'late' | 'half_day' | 'absent' | 'leave'

export interface AttendanceRecord {
  id: string // `${staffId}_${dateKey}`
  staffId: string
  staffName: string
  dateKey: string
  status: AttendanceStatus
  arrivalTime?: string
  departureTime?: string
  lateFine?: number
  note?: string
  markedBy?: string
  updatedAt: number
}

// --- Phase 1: Staff Running Khata / Ledger ---
export type StaffKhataTxType =
  | 'commission'
  | 'target_bonus'
  | 'salary_credit'
  | 'daily_commission_taken'
  | 'target_bonus_taken'
  | 'advance'
  | 'salary_payment'
  | 'other_credit'
  | 'other_debit'

export interface StaffKhataEntry {
  id: string
  staffId: string
  staffName: string
  dateKey: string
  direction: 'credit' | 'debit'
  type: StaffKhataTxType
  amount: number
  source?: MoneySource
  refId?: string
  note?: string
  handledBy: string
  createdAt: number
}

// --- Phase 1: Neeche Daraz / Safe Ledger ---
export type DarazCategory =
  | 'Shift from Upar Galla'
  | 'Shift to Upar Galla'
  | 'Daily Committee'
  | 'Home / Personal Withdrawal'
  | 'Supplier / Maal Payment'
  | 'Shop Expense'
  | 'Staff Payment / Advance'
  | 'Account Cash-In / Cash-Out'
  | 'Scrap Purchase / Sale'
  | 'Maal Trip Out (Lahore / Gujranwala)'
  | 'Maal Trip Return (Lahore / Gujranwala)'
  | 'Other'

export interface DarazEntry {
  id: string
  dateKey: string
  direction: 'in' | 'out'
  category: DarazCategory
  amount: number
  handledBy: string
  ownerTag?: string
  note?: string
  refId?: string
  createdAt: number
}

// --- Phase 1: Accounts Ledger (Bank, JazzCash, EasyPaisa) ---
export type AccountTxCategory =
  | 'Account Opening Balance'
  | 'Bill / Split Payment'
  | 'Biyana / Udhaar Collection'
  | 'Expense / Maal Payment'
  | 'Staff Payment'
  | 'Owner Home Withdrawal'
  | 'Account <-> Cash Drawer'
  | 'Account Transfer'
  | 'Daily Committee'
  | 'Scrap Purchase / Sale'
  | 'Maal Trip Out (Lahore / Gujranwala)'
  | 'Maal Trip Return (Lahore / Gujranwala)'
  | 'Other'

export interface AccountEntry {
  id: string
  dateKey: string
  channel: AccountChannel
  direction: 'in' | 'out'
  category: AccountTxCategory
  amount: number
  trxId?: string
  handledBy: string
  ownerTag?: string
  note?: string
  refId?: string
  linkedSource?: MoneySource
  createdAt: number
}

// --- Phase 1: Daily Committee Tracker (Split-Source) ---
export interface CommitteeEntry {
  id: string
  dateKey: string
  totalAmount: number
  uparGallaAmount: number
  neecheDarazAmount: number
  accountChannel?: AccountChannel
  accountAmount?: number
  trxId?: string
  handledBy: string
  note?: string
  createdAt: number
}

// --- Phase 2: 3 Equal Main Owners, Day Lock & Append-Only Activity Log ---
export interface OwnerAccount {
  id: string
  displayName: string
  email: string
  pinSalt?: string
  pinHash?: string
  updatedAt: number
}

export interface DayLockRecord {
  dateKey: string // YYYY-MM-DD (PKT)
  locked: boolean
  closedByOwnerId?: string
  closedByOwnerName?: string
  closedAt?: number
  unlockedByOwnerName?: string
  unlockedAt?: number
}

export interface ActivityLogEntry {
  id: string
  timestamp: number
  dateKey: string
  actorName: string
  actorOwnerId?: string
  actionType: string
  reference?: string
  summary: string
}

// --- Phase 3: Scrap / Purane Bartan Module ---
export interface ScrapCategory {
  id: string
  name: string
  defaultRatePerKg: number
  currentRatePerKg: number
}

export interface ScrapLineItem {
  id: string
  categoryId: string
  categoryName: string
  weightKg: number
  ratePerKg: number
  amount: number
}

export interface ScrapIntakeRecord {
  id: string
  dateKey: string
  kind: 'exchange' | 'direct_purchase'
  lines: ScrapLineItem[]
  totalWeightKg: number
  totalAmount: number
  source?: MoneySource // payout source for direct purchase or excess refund
  receiptId?: string
  invoiceNumber?: string
  customerName?: string
  handledBy: string
  note?: string
  createdAt: number
  deletedAt?: number | null
}

export interface ScrapDealerSaleLine {
  id: string
  categoryId: string
  categoryName: string
  grossDispatchedKg: number
  kaatWeightKg: number
  kaatReason?: string
  scaleVarianceKg: number
  netPaidWeightKg: number
  ratePerKg: number
  dealAmount: number
  costBasis?: number
}

export interface ScrapSettlementLine {
  id: string
  amount: number
  source: MoneySource
  trxId?: string
  dateKey: string
  handledBy: string
  at: number
}

export interface ScrapDealerSale {
  id: string
  dateKey: string
  dealerName: string
  lines: ScrapDealerSaleLine[]
  totalGrossKg: number
  totalKaatKg: number
  totalVarianceKg: number
  totalDealAmount: number
  totalCostBasis: number
  netProfit: number
  linkedTripId?: string | null
  maalPurchaseAmount: number
  maalPartyNote?: string
  tripExpenseAmount: number
  cashReceivedAmount: number
  cashReceivedSource?: MoneySource
  cashReceivedTrxId?: string
  dealerDueAmount: number
  extraPaidAmount: number
  extraPaidSource?: MoneySource
  settlementLines?: ScrapSettlementLine[]
  handledBy: string
  note?: string
  createdAt: number
  deletedAt?: number | null
}

// --- Phase 3: On-Demand Maal Kharidari Trips (No Item/SKU Entry) ---
export type MaalTripCity = 'Lahore ka Maal' | 'Gujranwala ka Maal'

export interface MaalTripCashFlow {
  id: string
  source: MoneySource
  amount: number
  trxId?: string
  at: number
  note?: string
}

export interface MaalTripVendorPayment {
  id: string
  partyName: string
  amount: number
  billNumber?: string
  fullBillTotal?: number
  paidVia: 'pocket' | AccountChannel
  trxId?: string
  note?: string
  photoDataUrl?: string
  photoStoragePath?: string
  at: number
}

export type MaalTripExpenseCategory =
  | 'Bilty / Kiraya'
  | 'Loader / Rickshaw'
  | 'Petrol / Fuel'
  | 'Chai / Food'
  | 'Parking / Misc'
  | 'Other'

export interface MaalTripExpense {
  id: string
  category: MaalTripExpenseCategory
  amount: number
  paidVia: 'pocket' | AccountChannel
  trxId?: string
  note?: string
  photoDataUrl?: string
  at: number
}

export interface MaalTrip {
  id: string
  dateKey: string
  city: MaalTripCity
  whoWent: string
  companion?: string
  note?: string
  status: 'open' | 'closed'
  scrapEnabled?: boolean
  openingCashFlows: MaalTripCashFlow[]
  topUpCashFlows: MaalTripCashFlow[]
  vendorPayments: MaalTripVendorPayment[]
  expenses: MaalTripExpense[]
  returnCashFlows?: MaalTripCashFlow[]
  expectedPocketAtClose?: number
  actualReturnedTotal?: number
  difference?: number
  closeNote?: string
  closedBy?: string
  closedByOwnerId?: string
  closedAt?: number
  createdAt: number
  deletedAt?: number | null
}

export interface Supplier {
  id: string
  name: string
  phone?: string
  company?: string
  city?: string
  address?: string
  notes?: string
  openingBalance?: number
  createdAt: number
  updatedAt: number
}

export interface PurchaseGrnItem {
  id: string
  itemId?: string
  barcode: string
  sku?: string
  name: string
  category?: string
  company?: string
  qty: number
  costPrice: number
  salePrice: number
  lineTotal: number
}

export interface PurchaseGrn {
  id: string
  grnNumber: string
  supplierId: string
  supplierName: string
  supplierInvoiceNo?: string
  location: 'main' | 'godown'
  dateKey: string
  paymentMethod: 'Cash' | 'Udhaar' | 'Transfer'
  transferChannel?: AccountChannel
  paidAmount: number
  totalAmount: number
  remainingBalance: number
  totalQty: number
  notes?: string
  items: PurchaseGrnItem[]
  createdByName?: string
  createdAt: number
  updatedAt: number
  deletedAt?: number | null
}
