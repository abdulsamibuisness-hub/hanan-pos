import type { CartItem, CatalogItem, HeldBill, PaymentMethod, Receipt, ShopSettings } from '../types'
import { DEFAULT_ITEMS, DEFAULT_RECEIPTS, DEFAULT_SETTINGS } from './seedData'

const DB_NAME = 'hanan_pos_db'
const DB_VERSION = 1

const LS_KEYS = {
  items: 'hanan_pos_items_v1',
  receipts: 'hanan_pos_receipts_v1',
  settings: 'hanan_pos_settings_v1',
  draft: 'hanan_pos_draft_v1',
  heldBills: 'hanan_pos_held_bills_v1',
}

export interface DraftBill {
  items: CartItem[]
  customerName: string
  paymentMethod: PaymentMethod
  salesman: string
  customTotal: number | null
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv')
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('kv', 'readonly')
      const store = tx.objectStore('kv')
      const req = store.get(key)
      req.onsuccess = () => resolve((req.result as T) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDB()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction('kv', 'readwrite')
      const store = tx.objectStore('kv')
      store.put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function lsSet<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage quota exceeded — IndexedDB still persists larger blobs like logos
  }
}

export interface HydratedState {
  items: CatalogItem[]
  receipts: Receipt[]
  settings: ShopSettings
  draft: DraftBill | null
  heldBills: HeldBill[]
}

export async function loadAllData(): Promise<HydratedState> {
  const [idbItems, idbReceipts, idbSettings, idbDraft, idbHeld] = await Promise.all([
    idbGet<CatalogItem[]>('items'),
    idbGet<Receipt[]>('receipts'),
    idbGet<ShopSettings>('settings'),
    idbGet<DraftBill>('draft'),
    idbGet<HeldBill[]>('heldBills'),
  ])

  const items = idbItems ?? lsGet<CatalogItem[]>(LS_KEYS.items) ?? DEFAULT_ITEMS
  const receipts = idbReceipts ?? lsGet<Receipt[]>(LS_KEYS.receipts) ?? DEFAULT_RECEIPTS
  const rawSettings = idbSettings ?? lsGet<ShopSettings>(LS_KEYS.settings)
  const isLegacyBundledLogo =
    !rawSettings?.originalLogoUrl ||
    rawSettings.originalLogoUrl === '/hanan-logo.jpg' ||
    rawSettings.originalLogoUrl.includes('/assets/hanan-logo') ||
    rawSettings.originalLogoUrl.includes('/src/assets/hanan-logo')
  const isLegacyAddress =
    !rawSettings?.address || rawSettings.address === 'Main Crockery Market, Near Clock Tower'
  const isLegacyPhone = !rawSettings?.phone || rawSettings.phone === '0300-1234567'
  const isLegacyUrdu =
    !rawSettings?.urduPolicy ||
    rawSettings.urduPolicy.startsWith('تبدیلی اور واپسی کی شرائط:')
  const settings: ShopSettings = rawSettings
    ? {
        ...DEFAULT_SETTINGS,
        ...rawSettings,
        address: isLegacyAddress ? DEFAULT_SETTINGS.address : rawSettings.address,
        phone: isLegacyPhone ? DEFAULT_SETTINGS.phone : rawSettings.phone,
        urduPolicy: isLegacyUrdu ? DEFAULT_SETTINGS.urduPolicy : rawSettings.urduPolicy,
        logoSizePx:
          typeof rawSettings.logoSizePx === 'number' &&
          Number.isFinite(rawSettings.logoSizePx) &&
          rawSettings.logoSizePx >= 60 &&
          rawSettings.logoSizePx <= 400
            ? Math.round(rawSettings.logoSizePx)
            : DEFAULT_SETTINGS.logoSizePx,
        originalLogoUrl: isLegacyBundledLogo
          ? DEFAULT_SETTINGS.originalLogoUrl
          : rawSettings.originalLogoUrl,
        ditherThreshold:
          typeof rawSettings.ditherThreshold === 'number' &&
          Number.isFinite(rawSettings.ditherThreshold)
            ? rawSettings.ditherThreshold
            : DEFAULT_SETTINGS.ditherThreshold,
        ditherMode:
          rawSettings.ditherMode === 'floyd-steinberg' ||
          rawSettings.ditherMode === 'atkinson' ||
          rawSettings.ditherMode === 'threshold'
            ? rawSettings.ditherMode
            : DEFAULT_SETTINGS.ditherMode,
        requireApprovalBeforePrint:
          typeof rawSettings.requireApprovalBeforePrint === 'boolean'
            ? rawSettings.requireApprovalBeforePrint
            : DEFAULT_SETTINGS.requireApprovalBeforePrint,
        approvalPrintTarget:
          rawSettings.approvalPrintTarget === 'staff-phone' ? 'staff-phone' : 'owner-computer',
        paper: { ...DEFAULT_SETTINGS.paper, ...rawSettings.paper },
        printer: { ...DEFAULT_SETTINGS.printer, ...rawSettings.printer },
        salesmen:
          Array.isArray(rawSettings.salesmen) && rawSettings.salesmen.length > 0
            ? rawSettings.salesmen
            : DEFAULT_SETTINGS.salesmen,
      }
    : DEFAULT_SETTINGS

  const draft = idbDraft ?? lsGet<DraftBill>(LS_KEYS.draft)
  const heldBills = idbHeld ?? lsGet<HeldBill[]>(LS_KEYS.heldBills) ?? []

  // Seed storage on first launch
  if (!idbItems && !lsGet(LS_KEYS.items)) {
    void saveItems(items)
  }
  if (!idbReceipts && !lsGet(LS_KEYS.receipts)) {
    void saveReceipts(receipts)
  }
  if (!rawSettings) {
    void saveSettings(settings)
  }

  return { items, receipts, settings, draft, heldBills }
}

export async function saveItems(items: CatalogItem[]): Promise<void> {
  lsSet(LS_KEYS.items, items)
  await idbSet('items', items)
}

export async function saveReceipts(receipts: Receipt[]): Promise<void> {
  lsSet(LS_KEYS.receipts, receipts)
  await idbSet('receipts', receipts)
}

export async function saveSettings(settings: ShopSettings): Promise<void> {
  try {
    lsSet(LS_KEYS.settings, settings)
  } catch {
    lsSet(LS_KEYS.settings, {
      ...settings,
      originalLogoUrl: DEFAULT_SETTINGS.originalLogoUrl,
      ditheredLogoUrl: '',
    })
  }
  await idbSet('settings', settings)
}

export async function saveDraft(draft: DraftBill): Promise<void> {
  lsSet(LS_KEYS.draft, draft)
  await idbSet('draft', draft)
}

export async function saveHeldBills(heldBills: HeldBill[]): Promise<void> {
  lsSet(LS_KEYS.heldBills, heldBills)
  await idbSet('heldBills', heldBills)
}

export async function resetAllData(): Promise<HydratedState> {
  try {
    Object.values(LS_KEYS).forEach((k) => localStorage.removeItem(k))
  } catch {
    // ignore
  }
  await Promise.all([
    idbSet('items', DEFAULT_ITEMS),
    idbSet('receipts', DEFAULT_RECEIPTS),
    idbSet('settings', DEFAULT_SETTINGS),
    idbSet('draft', null),
    idbSet('heldBills', []),
  ])
  return {
    items: DEFAULT_ITEMS,
    receipts: DEFAULT_RECEIPTS,
    settings: DEFAULT_SETTINGS,
    draft: null,
    heldBills: [],
  }
}
