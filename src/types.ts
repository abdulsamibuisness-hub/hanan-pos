export type TabId = 'register' | 'items' | 'receipts' | 'settings'

export type PaymentMethod = 'Cash' | 'Card' | 'Transfer'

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

export interface CatalogItem {
  id: string
  name: string
  category: string
  sku: string
  price: number
  warranty?: string
  updatedAt: number
}

export interface CartItem {
  id: string
  itemId?: string
  name: string
  price: number
  qty: number
  warranty?: string
  showWarranty?: boolean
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
  status: ReceiptStatus
  paperWidthMm: PaperWidthMm
  marginMm: number
  note?: string
}

export interface HeldBill {
  id: string
  ownerId?: string
  label: string
  customerName: string
  items: CartItem[]
  paymentMethod: PaymentMethod
  salesman: string
  customTotal: number | null
  heldAt: number
}

export interface StaffPermissions {
  canDirectPrint: boolean
  canAddItems: boolean
  canEditItems: boolean
  canDeleteItems: boolean
  canShareReceipts: boolean
  canEditSettings: boolean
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

export type CloudRole = 'signed-out' | 'owner' | 'staff' | 'pending'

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
  paper: PaperConfig
  printer: PrinterConfig
  nextInvoiceSeq: number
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
