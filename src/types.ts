export type TabId = 'register' | 'items' | 'receipts' | 'settings'

export type PaymentMethod = 'Cash' | 'Card' | 'Transfer'

export type ReceiptStatus = 'Printed (LAN)' | 'Sent to Print' | 'Shared' | 'Saved'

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
}

export interface Receipt {
  id: string
  invoiceNumber: string
  createdAt: number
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
  salesmen: string[]
  defaultSalesman: string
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
