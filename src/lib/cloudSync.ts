import type { User } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import type {
  AccessRequest,
  AttendanceConfig,
  CatalogItem,
  CloudRole,
  DitherMode,
  HeldBill,
  PaperWidthMm,
  Receipt,
  ReceiptStatus,
  ShopSettings,
  StaffInvite,
  StaffPermissions,
} from '../types'
import type { ChaiSlipRecord } from './chaiSlip'
import { db, handleFirestoreError, OWNER_EMAIL, OperationType } from './firebase'
import { isSyntheticStaffEmail } from './staffCredentials'

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  canDirectPrint: false,
  canManageProducts: false,
  canAddItems: false,
  canEditItems: false,
  canDeleteItems: false,
  canShareReceipts: true,
  canEditSettings: false,
  canPrintChaiSlip: false,
  canAccessComplaints: false,
  canAccessTransfers: false,
  canAccessDadaAbu: false,
  canViewOwnKhata: false,
  canAddScrapExchange: false,
  canMarkAttendance: false,
}

export const FULL_OWNER_PERMISSIONS: StaffPermissions = {
  canDirectPrint: true,
  canManageProducts: true,
  canAddItems: true,
  canEditItems: true,
  canDeleteItems: true,
  canShareReceipts: true,
  canEditSettings: true,
  canPrintChaiSlip: true,
  canAccessComplaints: true,
  canAccessTransfers: true,
  canAccessDadaAbu: true,
  canViewOwnKhata: true,
  canAddScrapExchange: true,
  canMarkAttendance: true,
}

export function normalizeStaffPermissions(
  raw?: Partial<StaffPermissions> | null,
): StaffPermissions {
  const manage =
    raw?.canManageProducts === true ||
    raw?.canAddItems === true ||
    raw?.canEditItems === true ||
    raw?.canDeleteItems === true
  return {
    canDirectPrint: raw?.canDirectPrint === true,
    canManageProducts: manage,
    canAddItems: raw?.canManageProducts === true || raw?.canAddItems === true,
    canEditItems: raw?.canManageProducts === true || raw?.canEditItems === true,
    canDeleteItems: raw?.canManageProducts === true || raw?.canDeleteItems === true,
    canShareReceipts: raw?.canShareReceipts !== false,
    canEditSettings: raw?.canEditSettings === true,
    canPrintChaiSlip: raw?.canPrintChaiSlip === true,
    canAccessComplaints: raw?.canAccessComplaints === true,
    canAccessTransfers: raw?.canAccessTransfers === true,
    canAccessDadaAbu: raw?.canAccessDadaAbu === true,
    canViewOwnKhata: raw?.canViewOwnKhata === true,
    canAddScrapExchange: raw?.canAddScrapExchange === true,
    canMarkAttendance: raw?.canMarkAttendance === true,
  }
}

function cleanUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v
  }
  return out
}

const CACHED_ROLE_KEY = 'hanan_pos_cached_role_v1'

interface CachedShopRole {
  uid: string
  email: string
  role: 'owner' | 'staff'
  salesmanName?: string
  permissions: StaffPermissions
  savedAt: number
}

function saveCachedShopRole(entry: CachedShopRole): void {
  try {
    localStorage.setItem(CACHED_ROLE_KEY, JSON.stringify(entry))
  } catch {
    // ignore storage errors
  }
}

export function readCachedShopRole(uid: string, email: string): CachedShopRole | null {
  try {
    const raw = localStorage.getItem(CACHED_ROLE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedShopRole>
    if (
      parsed &&
      parsed.uid === uid &&
      parsed.email === email &&
      (parsed.role === 'owner' || parsed.role === 'staff')
    ) {
      return {
        uid: parsed.uid,
        email: parsed.email,
        role: parsed.role,
        salesmanName: typeof parsed.salesmanName === 'string' ? parsed.salesmanName : undefined,
        permissions: normalizeStaffPermissions(parsed.permissions),
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      }
    }
    return null
  } catch {
    return null
  }
}

export function clearCachedShopRole(): void {
  try {
    localStorage.removeItem(CACHED_ROLE_KEY)
  } catch {
    // ignore
  }
}

function getDocWithTimeout<T>(promise: Promise<T>, timeoutMs = 3500): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('network-timeout')), timeoutMs)
    promise.then(
      (val) => {
        window.clearTimeout(timer)
        resolve(val)
      },
      (err) => {
        window.clearTimeout(timer)
        reject(err)
      },
    )
  })
}

export async function resolveUserShopRole(
  user: User,
): Promise<{ role: CloudRole; salesmanName?: string; permissions: StaffPermissions }> {
  const email = (user.email || '').trim().toLowerCase()
  const isSynthetic = isSyntheticStaffEmail(email)
  if (!email || (!user.emailVerified && !isSynthetic)) {
    return { role: 'pending', permissions: DEFAULT_STAFF_PERMISSIONS }
  }
  if (!isSynthetic && user.emailVerified && email === OWNER_EMAIL) {
    saveCachedShopRole({
      uid: user.uid,
      email,
      role: 'owner',
      permissions: FULL_OWNER_PERMISSIONS,
      savedAt: Date.now(),
    })
    return { role: 'owner', permissions: FULL_OWNER_PERMISSIONS }
  }
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
  try {
    const inviteSnap = await getDocWithTimeout(getDoc(doc(db, 'staff_invites', email)), 3500)
    if (inviteSnap.exists()) {
      const data = inviteSnap.data() as StaffInvite
      // Synthetic phone/username logins MUST match the exact UID bound by the Owner!
      if (isSynthetic && (!data.boundUid || data.boundUid !== user.uid)) {
        clearCachedShopRole()
        return { role: 'deactivated', permissions: DEFAULT_STAFF_PERMISSIONS }
      }
      if (data.active === true) {
        const normalized = normalizeStaffPermissions(data.permissions)
        saveCachedShopRole({
          uid: user.uid,
          email,
          role: 'staff',
          salesmanName: data.salesmanName,
          permissions: normalized,
          savedAt: Date.now(),
        })
        return {
          role: 'staff',
          salesmanName: data.salesmanName,
          permissions: normalized,
        }
      }
      // Server explicitly confirmed staff is deactivated
      if (!inviteSnap.metadata.fromCache) {
        clearCachedShopRole()
      }
      return {
        role: 'deactivated',
        salesmanName: data.salesmanName,
        permissions: DEFAULT_STAFF_PERMISSIONS,
      }
    }
    // If offline and only checked empty local cache, fall back to previously verified role
    if (isOffline || inviteSnap.metadata.fromCache) {
      const cached = readCachedShopRole(user.uid, email)
      if (cached) {
        return {
          role: cached.role,
          salesmanName: cached.salesmanName,
          permissions: cached.permissions,
        }
      }
    }
    if (!inviteSnap.metadata.fromCache) {
      clearCachedShopRole()
    }
    return { role: 'pending', permissions: DEFAULT_STAFF_PERMISSIONS }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const networkErr =
      isOffline || /offline|unavailable|network|timeout|failed to get document/i.test(msg)
    if (networkErr) {
      const cached = readCachedShopRole(user.uid, email)
      if (cached) {
        return {
          role: cached.role,
          salesmanName: cached.salesmanName,
          permissions: cached.permissions,
        }
      }
    }
    return { role: 'pending', permissions: DEFAULT_STAFF_PERMISSIONS }
  }
}

export function subscribeMyStaffInvite(
  email: string,
  onData: (invite: StaffInvite | null) => void,
): Unsubscribe {
  const cleanEmail = email.trim().toLowerCase()
  return onSnapshot(
    doc(db, 'staff_invites', cleanEmail),
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache && typeof navigator !== 'undefined' && !navigator.onLine) {
        return
      }
      onData(snap.exists() ? (snap.data() as StaffInvite) : null)
    },
    () => {
      // Ignore transient offline listener errors so active staff keep working offline
    },
  )
}

export async function upsertUserProfiles(
  user: User,
  role: 'owner' | 'staff',
  salesmanName?: string,
): Promise<void> {
  const now = Date.now()
  const profilePath = `users/${user.uid}`
  const privatePath = `users_private/${user.uid}`
  const email = (user.email || '').trim().toLowerCase()
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      cleanUndefined({
        uid: user.uid,
        displayName: (user.displayName || salesmanName || 'Shop User').slice(0, 100),
        salesmanName: salesmanName ? salesmanName.slice(0, 80) : undefined,
        role,
        updatedAt: now,
      }),
      { merge: true },
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath)
  }

  if (email && user.emailVerified) {
    try {
      await setDoc(
        doc(db, 'users_private', user.uid),
        {
          uid: user.uid,
          email,
          updatedAt: now,
        },
        { merge: true },
      )
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, privatePath)
    }
  }
}

// --- Shared Catalog Items ---
export function subscribeItems(
  onData: (items: CatalogItem[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'items'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as CatalogItem)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.LIST, 'items')
    },
  )
}

export async function upsertCloudItem(
  item: CatalogItem,
  actorUid: string,
  isUpdate = false,
): Promise<void> {
  const path = `items/${item.id}`
  const ref = doc(db, 'items', item.id)
  const buildFields = (createdByUid: string, preserveDeletedAt?: unknown) =>
    cleanUndefined({
      id: item.id,
      barcode: item.barcode ? item.barcode.slice(0, 80) : undefined,
      name: item.name.slice(0, 200),
      category: (item.category || 'General').slice(0, 80),
      subCategory: item.subCategory?.trim() ? item.subCategory.trim().slice(0, 80) : undefined,
      company: item.company?.trim() ? item.company.trim().slice(0, 80) : undefined,
      sku: (item.sku || item.barcode || 'SKU').slice(0, 64),
      price: Math.min(100000000, Math.max(0, Math.round(item.price || 0))),
      purchaseCost:
        typeof item.purchaseCost === 'number' && Number.isFinite(item.purchaseCost)
          ? Math.min(100000000, Math.max(0, Math.round(item.purchaseCost)))
          : undefined,
      warranty: item.warranty ? item.warranty.slice(0, 160) : undefined,
      stockByLocation: item.stockByLocation
        ? {
            main: Math.round(Number(item.stockByLocation.main) || 0),
            godown: Math.round(Number(item.stockByLocation.godown) || 0),
            branch2: Math.round(Number(item.stockByLocation.branch2) || 0),
          }
        : undefined,
      lowStockThreshold:
        typeof item.lowStockThreshold === 'number' && Number.isFinite(item.lowStockThreshold)
          ? Math.max(0, Math.round(item.lowStockThreshold))
          : undefined,
      hasPhoto: item.hasPhoto ? true : undefined,
      photoUpdatedAt: item.photoUpdatedAt ? Math.round(item.photoUpdatedAt) : undefined,
      deletedAt:
        item.deletedAt !== undefined
          ? item.deletedAt
            ? Math.round(item.deletedAt)
            : null
          : preserveDeletedAt !== undefined
            ? preserveDeletedAt
            : undefined,
      deletedBy: item.deletedBy ? item.deletedBy.slice(0, 80) : undefined,
      createdByUid,
      createdAt: item.createdAt ? Math.round(item.createdAt) : Date.now(),
      updatedAt: Date.now(),
    })

  try {
    if (isUpdate) {
      const existing = await getDoc(ref)
      if (existing.exists()) {
        const current = existing.data()
        await setDoc(ref, buildFields(current.createdByUid || actorUid, current.deletedAt))
        return
      }
    }
    await setDoc(ref, buildFields(actorUid))
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

export async function deleteCloudItem(itemId: string): Promise<void> {
  const path = `items/${itemId}`
  try {
    await deleteDoc(doc(db, 'items', itemId))
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path)
  }
}

// --- Shared Shop Config ---
export interface CloudShopConfig {
  shopName: string
  shortName: string
  address?: string
  phone?: string
  urduPolicy?: string
  salesmen: string[]
  categories?: { name: string; subCategories: string[] }[]
  companies?: string[]
  showLogoOnReceipt?: boolean
  logoSizePx?: number
  ditherThreshold?: number
  ditherMode?: DitherMode
  paperWidthMm?: PaperWidthMm
  marginMm?: number
  printerIp?: string
  printerPort?: number
  autoCut?: boolean
  openDrawer?: boolean
  requireApprovalBeforePrint?: boolean
  approvalPrintTarget?: 'owner-computer' | 'staff-phone'
  updatedAt: number
}

export function subscribeShopConfig(
  onData: (cfg: CloudShopConfig) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'config', 'shop'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as CloudShopConfig)
      }
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.GET, 'config/shop')
    },
  )
}

export async function saveCloudShopConfig(settings: ShopSettings): Promise<void> {
  const path = 'config/shop'
  try {
    const cleanCategories = Array.isArray(settings.categories)
      ? settings.categories
          .slice(0, 200)
          .map((c) => ({
            name: String(c.name || '').trim().slice(0, 80),
            subCategories: Array.isArray(c.subCategories)
              ? c.subCategories
                  .map((s) => String(s || '').trim().slice(0, 80))
                  .filter(Boolean)
                  .slice(0, 100)
              : [],
          }))
          .filter((c) => Boolean(c.name))
      : undefined
    const cleanCompanies = Array.isArray(settings.companies)
      ? Array.from(
          new Set(
            settings.companies
              .map((c) => String(c || '').trim().slice(0, 80))
              .filter(Boolean),
          ),
        ).slice(0, 200)
      : undefined
    const payload = cleanUndefined({
      shopName: settings.shopName.slice(0, 160),
      shortName: settings.shortName.slice(0, 80),
      address: settings.address.slice(0, 240),
      phone: settings.phone.slice(0, 40),
      urduPolicy: settings.urduPolicy.slice(0, 1000),
      salesmen: settings.salesmen.slice(0, 100),
      categories: cleanCategories,
      companies: cleanCompanies,
      showLogoOnReceipt: Boolean(settings.showLogoOnReceipt),
      logoSizePx: Math.min(400, Math.max(60, Math.round(settings.logoSizePx || 290))),
      ditherThreshold: Math.min(255, Math.max(0, Math.round(settings.ditherThreshold ?? 210))),
      ditherMode:
        settings.ditherMode === 'floyd-steinberg' ||
        settings.ditherMode === 'atkinson' ||
        settings.ditherMode === 'threshold'
          ? settings.ditherMode
          : 'threshold',
      paperWidthMm: settings.paper.widthMm,
      marginMm: Math.min(20, Math.max(0, Math.round(settings.paper.marginMm))),
      printerIp: settings.printer.ip.slice(0, 64),
      printerPort: Math.min(65535, Math.max(1, Math.round(settings.printer.port || 9100))),
      autoCut: Boolean(settings.printer.autoCut),
      openDrawer: Boolean(settings.printer.openDrawer),
      requireApprovalBeforePrint: Boolean(settings.requireApprovalBeforePrint),
      approvalPrintTarget:
        settings.approvalPrintTarget === 'staff-phone' ? 'staff-phone' : 'owner-computer',
      updatedAt: Date.now(),
    })
    await setDoc(doc(db, 'config', 'shop'), payload)
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

// --- Shared Shop Logo (separate doc so config/shop stays tiny & fast) ---
export function subscribeCloudShopLogo(
  onData: (logoDataUrl: string | null) => void,
): Unsubscribe {
  const SAFE_LOGO_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/
  return onSnapshot(
    doc(db, 'config', 'logo'),
    (snap) => {
      if (snap.exists()) {
        const val = snap.data()?.logoDataUrl
        onData(typeof val === 'string' && SAFE_LOGO_RE.test(val) ? val : null)
      }
    },
    () => {
      // Ignore if logo doc does not exist yet
    },
  )
}

async function compressLogoForCloud(srcUrl: string): Promise<string | null> {
  if (!srcUrl) return null
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const maxW = 420
        const scale = img.width > maxW ? maxW / img.width : 1
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(null)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        let dataUrl = canvas.toDataURL('image/png')
        if (dataUrl.length > 420_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.85)
        }
        resolve(dataUrl.length <= 480_000 ? dataUrl : null)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = srcUrl
  })
}

export async function saveCloudShopLogo(srcUrl: string): Promise<void> {
  const logoDataUrl = await compressLogoForCloud(srcUrl)
  if (!logoDataUrl) return
  try {
    await setDoc(doc(db, 'config', 'logo'), {
      logoDataUrl,
      updatedAt: Date.now(),
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/logo')
  }
}

// --- Receipts ---
export function subscribeReceipts(
  uid: string,
  isOwner: boolean,
  onData: (receipts: Receipt[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = isOwner
    ? collection(db, 'receipts')
    : query(collection(db, 'receipts'), where('createdByUid', '==', uid))

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Receipt)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.LIST, 'receipts')
    },
  )
}

export async function createCloudReceipt(receipt: Receipt, uid: string): Promise<void> {
  const path = `receipts/${receipt.id}`
  const subtotal = Math.max(0, Math.round(receipt.subtotal))
  const discount = Math.min(subtotal, Math.max(0, Math.round(receipt.discount)))
  const total = subtotal - discount
  const cleanScrapItems =
    Array.isArray(receipt.scrapItems) && receipt.scrapItems.length > 0
      ? receipt.scrapItems.slice(0, 100).map((s) =>
          cleanUndefined({
            id: String(s.id || `sc_${Date.now()}`).slice(0, 128),
            categoryId: String(s.categoryId || '').slice(0, 128),
            categoryName: String(s.categoryName || 'Scrap').slice(0, 100),
            weightKg: Math.max(0, Number(String(s.weightKg).replace(/,/g, '')) || 0),
            ratePerKg: Math.max(0, Math.round(Number(String(s.ratePerKg).replace(/,/g, '')) || 0)),
            amount: Math.max(0, Math.round(Number(String(s.amount).replace(/,/g, '')) || 0)),
          }),
        )
      : undefined
  const cleanPaymentBreakdown =
    Array.isArray(receipt.paymentBreakdown) && receipt.paymentBreakdown.length > 0
      ? receipt.paymentBreakdown.slice(0, 50).map((p) =>
          cleanUndefined({
            id: String(p.id || `pay_${Date.now()}`).slice(0, 128),
            source: p.source,
            amount: Math.max(0, Math.round(Number(String(p.amount).replace(/,/g, '')) || 0)),
            trxId: p.trxId ? String(p.trxId).slice(0, 120) : undefined,
            at: Math.round(p.at || Date.now()),
            note: p.note ? String(p.note).slice(0, 200) : undefined,
          }),
        )
      : undefined
  try {
    await setDoc(
      doc(db, 'receipts', receipt.id),
      cleanUndefined({
        id: receipt.id,
        invoiceNumber: receipt.invoiceNumber.slice(0, 64),
        createdAt: Math.round(receipt.createdAt),
        createdByUid: uid,
        customerName: receipt.customerName ? receipt.customerName.slice(0, 120) : undefined,
        customerId: receipt.customerId ? receipt.customerId.slice(0, 128) : undefined,
        salesman: (receipt.salesman || 'Staff').slice(0, 80),
        salesmanId: receipt.salesmanId ? receipt.salesmanId.slice(0, 128) : undefined,
        paymentMethod: receipt.paymentMethod,
        items: receipt.items.slice(0, 200).map((i) =>
          cleanUndefined({
            id: i.id,
            itemId: i.itemId,
            barcode: i.barcode ? i.barcode.slice(0, 80) : undefined,
            name: i.name.slice(0, 200),
            price: Math.max(0, Math.round(i.price)),
            purchaseCost:
              i.purchaseCost === null
                ? null
                : typeof i.purchaseCost === 'number' && Number.isFinite(i.purchaseCost)
                  ? Math.max(0, Math.round(i.purchaseCost))
                  : undefined,
            qty: Math.max(1, Math.round(i.qty)),
            showWarranty: i.showWarranty ? true : undefined,
            warranty:
              i.showWarranty && i.warranty?.trim() ? i.warranty.trim().slice(0, 160) : undefined,
            hasPhoto: i.hasPhoto ? true : undefined,
            isOutsideItem: i.isOutsideItem ? true : undefined,
            outsideShopkeeper: i.outsideShopkeeper ? i.outsideShopkeeper.slice(0, 80) : undefined,
            outsidePaymentMode: i.outsidePaymentMode,
            outsideBroughtBy: i.outsideBroughtBy ? i.outsideBroughtBy.slice(0, 80) : undefined,
            outsideReason: i.outsideReason ? i.outsideReason.slice(0, 200) : undefined,
          }),
        ),
        subtotal,
        discount,
        total,
        paidAmount:
          typeof receipt.paidAmount === 'number' && Number.isFinite(receipt.paidAmount)
            ? Math.max(0, Math.round(receipt.paidAmount))
            : undefined,
        paymentBreakdown: cleanPaymentBreakdown,
        scrapItems: cleanScrapItems,
        scrapCredit:
          typeof receipt.scrapCredit === 'number' && receipt.scrapCredit > 0
            ? Math.round(receipt.scrapCredit)
            : undefined,
        cashRefundToCustomer:
          typeof receipt.cashRefundToCustomer === 'number' && receipt.cashRefundToCustomer > 0
            ? Math.round(receipt.cashRefundToCustomer)
            : undefined,
        cashRefundSource:
          (receipt.cashRefundToCustomer ?? 0) > 0 ? receipt.cashRefundSource || 'upar_galla' : undefined,
        advancePaid:
          typeof receipt.advancePaid === 'number' && receipt.advancePaid > 0
            ? Math.min(total, Math.round(receipt.advancePaid))
            : undefined,
        remainingBalance:
          typeof receipt.remainingBalance === 'number' && receipt.remainingBalance >= 0
            ? Math.min(total, Math.round(receipt.remainingBalance))
            : undefined,
        balanceSettledAt: receipt.balanceSettledAt ? Math.round(receipt.balanceSettledAt) : undefined,
        balanceSettledMethod: receipt.balanceSettledMethod,
        clearedAt: receipt.clearedAt ? Math.round(receipt.clearedAt) : undefined,
        talliedBy: receipt.talliedBy ? receipt.talliedBy.slice(0, 100) : undefined,
        talliedAt: receipt.talliedAt ? Math.round(receipt.talliedAt) : undefined,
        approvedBy: receipt.approvedBy ? receipt.approvedBy.slice(0, 100) : undefined,
        approvedByOwnerId: receipt.approvedByOwnerId ? receipt.approvedByOwnerId.slice(0, 128) : undefined,
        approvedAt: receipt.approvedAt ? Math.round(receipt.approvedAt) : undefined,
        profit:
          typeof receipt.profit === 'number' && Number.isFinite(receipt.profit)
            ? Math.round(receipt.profit)
            : undefined,
        stockDeducted: receipt.stockDeducted ? true : undefined,
        status: receipt.status,
        paperWidthMm: receipt.paperWidthMm,
        marginMm: Math.min(20, Math.max(0, Math.round(receipt.marginMm))),
        note: receipt.note ? receipt.note.slice(0, 500) : undefined,
        deletedAt: receipt.deletedAt ? Math.round(receipt.deletedAt) : null,
        deletedBy: receipt.deletedBy ? receipt.deletedBy.slice(0, 80) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path)
    throw err
  }
}

export async function settleCloudReceiptBalance(
  receiptId: string,
  method: 'Cash' | 'Card' | 'Transfer',
  extra?: {
    remainingBalance?: number
    paymentBreakdown?: Receipt['paymentBreakdown']
    clearedAt?: number
  },
): Promise<void> {
  const path = `receipts/${receiptId}`
  const nextDue = extra?.remainingBalance !== undefined ? Math.max(0, Math.round(extra.remainingBalance)) : 0
  const isCleared = nextDue <= 0
  const now = Date.now()
  try {
    await updateDoc(
      doc(db, 'receipts', receiptId),
      cleanUndefined({
        remainingBalance: nextDue,
        paymentBreakdown:
          extra?.paymentBreakdown && extra.paymentBreakdown.length > 0
            ? extra.paymentBreakdown.slice(0, 50).map((p) =>
                cleanUndefined({
                  id: p.id,
                  source: p.source,
                  amount: Math.max(0, Math.round(Number(p.amount) || 0)),
                  trxId: p.trxId ? p.trxId.slice(0, 128) : undefined,
                  at: Math.round(p.at || now),
                  note: p.note ? p.note.slice(0, 200) : undefined,
                }),
              )
            : undefined,
        balanceSettledAt: isCleared ? now : undefined,
        balanceSettledMethod: isCleared ? method : undefined,
        clearedAt: isCleared ? (extra?.clearedAt ?? now) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
    throw err
  }
}

export async function updateCloudReceiptStatus(
  receiptId: string,
  status: ReceiptStatus,
  extra?: Partial<Pick<Receipt, 'talliedBy' | 'talliedAt' | 'approvedBy' | 'approvedByOwnerId' | 'approvedAt'>>,
): Promise<void> {
  const path = `receipts/${receiptId}`
  try {
    await updateDoc(
      doc(db, 'receipts', receiptId),
      cleanUndefined({
        status,
        talliedBy: extra?.talliedBy ? extra.talliedBy.slice(0, 100) : undefined,
        talliedAt: extra?.talliedAt ? Math.round(extra.talliedAt) : undefined,
        approvedBy: extra?.approvedBy ? extra.approvedBy.slice(0, 100) : undefined,
        approvedByOwnerId: extra?.approvedByOwnerId ? extra.approvedByOwnerId.slice(0, 128) : undefined,
        approvedAt: extra?.approvedAt ? Math.round(extra.approvedAt) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
    throw err
  }
}

export async function saveCloudScrapCategory(cat: {
  id: string
  name: string
  defaultRatePerKg: number
  currentRatePerKg: number
}): Promise<void> {
  await setDoc(doc(db, 'scrap_categories', cat.id), {
    id: cat.id.slice(0, 128),
    name: cat.name.trim().slice(0, 100),
    defaultRatePerKg: Math.max(0, Math.round(Number(cat.defaultRatePerKg) || 0)),
    currentRatePerKg: Math.max(0, Math.round(Number(cat.currentRatePerKg) || 0)),
  })
}

export async function saveCloudScrapIntake(rec: {
  id: string
  dateKey: string
  kind: 'exchange' | 'direct_purchase'
  lines: { id: string; categoryId: string; categoryName: string; weightKg: number; ratePerKg: number; amount: number }[]
  totalWeightKg: number
  totalAmount: number
  source?: string
  receiptId?: string
  invoiceNumber?: string
  customerName?: string
  handledBy: string
  note?: string
  createdAt: number
  deletedAt?: number | null
}): Promise<void> {
  const payload = cleanUndefined({
    id: rec.id.slice(0, 128),
    dateKey: rec.dateKey,
    kind: rec.kind,
    lines: rec.lines.slice(0, 100).map((l) => ({
      id: String(l.id || `sln_${Date.now()}`).slice(0, 128),
      categoryId: String(l.categoryId || '').slice(0, 128),
      categoryName: String(l.categoryName || 'Scrap').slice(0, 100),
      weightKg: Math.max(0, Number(String(l.weightKg).replace(/,/g, '')) || 0),
      ratePerKg: Math.max(0, Math.round(Number(String(l.ratePerKg).replace(/,/g, '')) || 0)),
      amount: Math.max(0, Math.round(Number(String(l.amount).replace(/,/g, '')) || 0)),
    })),
    totalWeightKg: Math.max(0, Number(String(rec.totalWeightKg).replace(/,/g, '')) || 0),
    totalAmount: Math.max(0, Math.round(Number(String(rec.totalAmount).replace(/,/g, '')) || 0)),
    source: rec.source,
    receiptId: rec.receiptId ? rec.receiptId.slice(0, 128) : undefined,
    invoiceNumber: rec.invoiceNumber ? rec.invoiceNumber.slice(0, 64) : undefined,
    customerName: rec.customerName ? rec.customerName.slice(0, 120) : undefined,
    handledBy: (rec.handledBy || 'Owner').slice(0, 100),
    note: rec.note ? rec.note.slice(0, 500) : undefined,
    createdAt: Math.round(rec.createdAt || Date.now()),
    deletedAt: rec.deletedAt !== undefined ? rec.deletedAt : null,
  })
  await setDoc(doc(db, 'scrap_intakes', rec.id), payload)
}

export async function softDeleteCloudScrapIntake(intakeId: string): Promise<void> {
  await updateDoc(doc(db, 'scrap_intakes', intakeId), {
    deletedAt: Date.now(),
  })
}

export async function restoreCloudScrapIntake(intakeId: string): Promise<void> {
  await updateDoc(doc(db, 'scrap_intakes', intakeId), {
    deletedAt: null,
  })
}

export async function saveCloudScrapSale(sale: Record<string, unknown> & { id: string }): Promise<void> {
  await setDoc(doc(db, 'scrap_sales', sale.id), cleanUndefined(sale))
}

// --- Phase 1-3 Cloud Sync Helpers (matching firestore.rules schemas strictly) ---
export async function saveCloudStaffMember(m: {
  id: string
  name: string
  role: string
  active: boolean
  phone?: string
  address?: string
  monthlySalary?: number
  leftAt?: number | null
  createdAt: number
  linkedEmail?: string
}): Promise<void> {
  const email = (m.linkedEmail || '').trim().toLowerCase()
  const cleanAddr = (m.address || '').trim()
  const payload = cleanUndefined({
    id: m.id.slice(0, 128),
    name: m.name.trim().slice(0, 100),
    role: m.role,
    active: m.active === true,
    phone: m.phone ? m.phone.slice(0, 40) : undefined,
    address: cleanAddr ? cleanAddr.slice(0, 300) : undefined,
    monthlySalary:
      typeof m.monthlySalary === 'number' && Number.isFinite(m.monthlySalary)
        ? Math.max(0, Math.round(m.monthlySalary))
        : undefined,
    leftAt: m.leftAt !== undefined ? m.leftAt : null,
    createdAt: Math.round(m.createdAt || Date.now()),
    linkedEmail: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
  })
  await setDoc(doc(db, 'staff_roster', m.id), payload)
}

export async function saveCloudAttendanceRecord(r: {
  id: string
  staffId: string
  staffName: string
  dateKey: string
  status: string
  arrivalTime?: string
  departureTime?: string
  lateFine?: number
  note?: string
  markedBy?: string
  updatedAt: number
}): Promise<void> {
  const safeFine =
    typeof r.lateFine === 'number' && Number.isFinite(r.lateFine) && r.lateFine > 0
      ? Math.min(50000, Math.round(r.lateFine))
      : undefined
  const payload = cleanUndefined({
    id: r.id.slice(0, 160),
    staffId: r.staffId.slice(0, 128),
    staffName: r.staffName.slice(0, 100),
    dateKey: r.dateKey,
    status: r.status,
    arrivalTime: r.arrivalTime ? r.arrivalTime.slice(0, 20) : undefined,
    departureTime: r.departureTime ? r.departureTime.slice(0, 20) : undefined,
    lateFine: safeFine,
    note: r.note ? r.note.slice(0, 500) : undefined,
    markedBy: r.markedBy ? r.markedBy.slice(0, 100) : undefined,
    updatedAt: Math.round(r.updatedAt || Date.now()),
  })
  await setDoc(doc(db, 'attendance_records', r.id), payload)
}

export async function deleteCloudAttendanceRecord(recordId: string): Promise<void> {
  await deleteDoc(doc(db, 'attendance_records', recordId))
}

export async function saveCloudStaffKhataEntry(e: {
  id: string
  staffId: string
  staffName: string
  dateKey: string
  direction: 'credit' | 'debit'
  type: string
  amount: number
  source?: string
  refId?: string
  note?: string
  handledBy: string
  createdAt: number
}): Promise<void> {
  const safeAmt = Math.round(Number(e.amount) || 0)
  if (safeAmt <= 0) return
  const payload = cleanUndefined({
    id: e.id.slice(0, 128),
    staffId: e.staffId.slice(0, 128),
    staffName: e.staffName.slice(0, 100),
    dateKey: e.dateKey,
    direction: e.direction,
    type: e.type,
    amount: safeAmt,
    source: e.source || undefined,
    refId: e.refId ? e.refId.slice(0, 128) : undefined,
    note: e.note ? e.note.slice(0, 500) : undefined,
    handledBy: (e.handledBy || 'Owner').slice(0, 100),
    createdAt: Math.round(e.createdAt || Date.now()),
  })
  await setDoc(doc(db, 'staff_khata', e.id), payload)
}

export async function deleteCloudStaffKhataEntry(entryId: string): Promise<void> {
  if (!entryId) return
  await deleteDoc(doc(db, 'staff_khata', entryId))
}

export async function saveCloudDarazEntry(e: {
  id: string
  dateKey: string
  direction: 'in' | 'out'
  category: string
  amount: number
  handledBy: string
  ownerTag?: string
  note?: string
  refId?: string
  createdAt: number
}): Promise<void> {
  const safeAmt = Math.round(Number(e.amount) || 0)
  if (safeAmt <= 0) return
  const payload = cleanUndefined({
    id: e.id.slice(0, 128),
    dateKey: e.dateKey,
    direction: e.direction,
    category: e.category,
    amount: safeAmt,
    handledBy: (e.handledBy || 'Owner').slice(0, 100),
    ownerTag: e.ownerTag ? e.ownerTag.slice(0, 100) : undefined,
    note: e.note ? e.note.slice(0, 500) : undefined,
    refId: e.refId ? e.refId.slice(0, 128) : undefined,
    createdAt: Math.round(e.createdAt || Date.now()),
  })
  await setDoc(doc(db, 'daraz_entries', e.id), payload)
}

export async function saveCloudAccountEntry(e: {
  id: string
  dateKey: string
  channel: string
  direction: 'in' | 'out'
  category: string
  amount: number
  trxId?: string
  handledBy: string
  ownerTag?: string
  note?: string
  refId?: string
  linkedSource?: string
  createdAt: number
}): Promise<void> {
  const safeAmt = Math.round(Number(e.amount) || 0)
  if (safeAmt <= 0) return
  const payload = cleanUndefined({
    id: e.id.slice(0, 128),
    dateKey: e.dateKey,
    channel: e.channel,
    direction: e.direction,
    category: e.category,
    amount: safeAmt,
    trxId: e.trxId ? e.trxId.slice(0, 128) : undefined,
    handledBy: (e.handledBy || 'Owner').slice(0, 100),
    ownerTag: e.ownerTag ? e.ownerTag.slice(0, 100) : undefined,
    note: e.note ? e.note.slice(0, 500) : undefined,
    refId: e.refId ? e.refId.slice(0, 128) : undefined,
    linkedSource: e.linkedSource || undefined,
    createdAt: Math.round(e.createdAt || Date.now()),
  })
  await setDoc(doc(db, 'account_entries', e.id), payload)
}

export async function saveCloudCommitteeEntry(e: {
  id: string
  dateKey: string
  totalAmount: number
  uparGallaAmount: number
  neecheDarazAmount: number
  accountChannel?: string
  accountAmount?: number
  trxId?: string
  handledBy: string
  note?: string
  createdAt: number
}): Promise<void> {
  const upar = Math.max(0, Math.round(Number(e.uparGallaAmount) || 0))
  const daraz = Math.max(0, Math.round(Number(e.neecheDarazAmount) || 0))
  const acc = Math.max(0, Math.round(Number(e.accountAmount) || 0))
  const total = upar + daraz + acc
  if (total <= 0) return
  const payload = cleanUndefined({
    id: e.id.slice(0, 128),
    dateKey: e.dateKey,
    totalAmount: total,
    uparGallaAmount: upar,
    neecheDarazAmount: daraz,
    accountChannel: acc > 0 && e.accountChannel ? e.accountChannel : undefined,
    accountAmount: acc > 0 ? acc : undefined,
    trxId: e.trxId ? e.trxId.slice(0, 128) : undefined,
    handledBy: (e.handledBy || 'Owner').slice(0, 100),
    note: e.note ? e.note.slice(0, 500) : undefined,
    createdAt: Math.round(e.createdAt || Date.now()),
  })
  await setDoc(doc(db, 'committee_entries', e.id), payload)
}

export async function saveCloudDayLock(l: {
  dateKey: string
  locked: boolean
  closedByOwnerId?: string
  closedByOwnerName?: string
  closedAt?: number
  unlockedByOwnerName?: string
  unlockedAt?: number
}): Promise<void> {
  const payload = cleanUndefined({
    dateKey: l.dateKey,
    locked: l.locked === true,
    closedByOwnerId: l.closedByOwnerId ? l.closedByOwnerId.slice(0, 128) : undefined,
    closedByOwnerName: l.closedByOwnerName ? l.closedByOwnerName.slice(0, 100) : undefined,
    closedAt: l.closedAt !== undefined ? Math.round(l.closedAt) : null,
    unlockedByOwnerName: l.unlockedByOwnerName ? l.unlockedByOwnerName.slice(0, 100) : undefined,
    unlockedAt: l.unlockedAt !== undefined ? Math.round(l.unlockedAt) : null,
  })
  await setDoc(doc(db, 'day_locks', l.dateKey), payload)
}

export async function saveCloudMaalTrip(trip: Record<string, unknown> & { id: string }): Promise<void> {
  await setDoc(doc(db, 'maal_trips', trip.id), cleanUndefined(trip))
}

export async function saveCloudOwnersConfig(
  owners: {
    id: string
    displayName: string
    email: string
    pinSalt?: string
    pinHash?: string
    updatedAt: number
  }[],
): Promise<void> {
  const now = Date.now()
  const validOwners = owners
    .map((o) => ({
      id: o.id.slice(0, 128),
      displayName: (o.displayName || 'Owner').trim().slice(0, 100),
      email: (o.email || '').trim().toLowerCase(),
      pinSalt: o.pinSalt ? o.pinSalt.slice(0, 128) : undefined,
      pinHash: o.pinHash ? o.pinHash.slice(0, 128) : undefined,
      updatedAt: Math.round(o.updatedAt || now),
    }))
    .filter((o) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email))
    .slice(0, 3)

  const emails = Array.from(new Set(validOwners.map((o) => o.email))).slice(0, 3)
  await setDoc(doc(db, 'config', 'owners_allowlist'), {
    emails,
    updatedAt: now,
  })
  await setDoc(doc(db, 'config', 'owners_pins'), {
    owners: validOwners.map((o) => cleanUndefined(o)),
    updatedAt: now,
  })
}

export function subscribeAttendanceConfig(
  onData: (cfg: AttendanceConfig | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'config', 'attendance'),
    (snap) => {
      if (!snap.exists()) {
        onData(null)
        return
      }
      const d = snap.data() as Partial<AttendanceConfig>
      const lateAfterTime =
        typeof d.lateAfterTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.lateAfterTime)
          ? d.lateAfterTime
          : '10:30'
      const staffOrder = Array.isArray(d.staffOrder)
        ? d.staffOrder.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 200)
        : undefined
      onData({
        lateAfterTime,
        pinEnabled: d.pinEnabled === true,
        pinSalt: typeof d.pinSalt === 'string' ? d.pinSalt : undefined,
        pinHash: typeof d.pinHash === 'string' ? d.pinHash : undefined,
        staffOrder,
        updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : Date.now(),
      })
    },
    (err) => {
      onError?.(err)
    },
  )
}

export async function saveAttendanceConfig(cfg: AttendanceConfig): Promise<void> {
  const safeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(cfg.lateAfterTime || '')
    ? cfg.lateAfterTime
    : '10:30'
  const cleanOrder = Array.isArray(cfg.staffOrder)
    ? Array.from(
        new Set(cfg.staffOrder.filter((x): x is string => typeof x === 'string' && x.length > 0)),
      ).slice(0, 200)
    : undefined
  const payload = cleanUndefined({
    lateAfterTime: safeTime,
    pinEnabled: Boolean(cfg.pinEnabled),
    pinSalt: cfg.pinSalt ? cfg.pinSalt.slice(0, 128) : undefined,
    pinHash: cfg.pinHash ? cfg.pinHash.slice(0, 128) : undefined,
    staffOrder: cleanOrder && cleanOrder.length > 0 ? cleanOrder : undefined,
    updatedAt: Date.now(),
  })
  await setDoc(doc(db, 'config', 'attendance'), payload)
}

export async function softDeleteCloudReceipt(receiptId: string, deletedBy: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'receipts', receiptId), {
      deletedAt: Date.now(),
      deletedBy: deletedBy.slice(0, 80),
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `receipts/${receiptId}`)
  }
}

export async function restoreCloudReceipt(receiptId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'receipts', receiptId), {
      deletedAt: null,
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `receipts/${receiptId}`)
  }
}

export async function deleteCloudReceipt(receiptId: string): Promise<void> {
  const path = `receipts/${receiptId}`
  try {
    await deleteDoc(doc(db, 'receipts', receiptId))
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path)
  }
}

// --- Held Bills ---
export function subscribeHeldBills(
  uid: string,
  isOwner: boolean,
  onData: (bills: HeldBill[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = isOwner
    ? collection(db, 'heldBills')
    : query(collection(db, 'heldBills'), where('ownerId', '==', uid))

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as HeldBill)
        .sort((a, b) => (b.heldAt || 0) - (a.heldAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.LIST, 'heldBills')
    },
  )
}

export async function upsertCloudHeldBill(bill: HeldBill, uid: string): Promise<void> {
  const path = `heldBills/${bill.id}`
  try {
    const cleanCustomer = (bill.customerName || '').trim()
    await setDoc(
      doc(db, 'heldBills', bill.id),
      cleanUndefined({
        id: bill.id,
        ownerId: uid,
        label: (bill.label || cleanCustomer || 'Held Bill').slice(0, 120),
        customerName: cleanCustomer ? cleanCustomer.slice(0, 120) : undefined,
        items: (bill.items || []).slice(0, 200).map((i) =>
          cleanUndefined({
            id: i.id,
            itemId: i.itemId,
            barcode: i.barcode ? i.barcode.slice(0, 80) : undefined,
            name: i.name.slice(0, 200),
            price: Math.max(0, Math.round(Number(i.price) || 0)),
            purchaseCost:
              i.purchaseCost === null
                ? null
                : typeof i.purchaseCost === 'number' && Number.isFinite(i.purchaseCost)
                  ? Math.max(0, Math.round(i.purchaseCost))
                  : undefined,
            qty: Math.max(1, Math.round(Number(i.qty) || 1)),
            showWarranty: i.showWarranty ? true : undefined,
            warranty: i.warranty ? i.warranty.slice(0, 160) : undefined,
            hasPhoto: i.hasPhoto ? true : undefined,
            isOutsideItem: i.isOutsideItem ? true : undefined,
            outsideShopkeeper: i.outsideShopkeeper ? i.outsideShopkeeper.slice(0, 80) : undefined,
            outsidePaymentMode: i.outsidePaymentMode,
            outsideBroughtBy: i.outsideBroughtBy ? i.outsideBroughtBy.slice(0, 80) : undefined,
            outsideReason: i.outsideReason ? i.outsideReason.slice(0, 200) : undefined,
          }),
        ),
        paymentMethod: bill.paymentMethod,
        salesman: (bill.salesman || 'Staff').slice(0, 80),
        customTotal:
          bill.customTotal === null || bill.customTotal === undefined
            ? null
            : Math.max(0, Math.round(Number(bill.customTotal) || 0)),
        advancePaid:
          bill.advancePaid === null || bill.advancePaid === undefined
            ? null
            : Math.max(0, Math.round(Number(bill.advancePaid) || 0)),
        heldAt: Math.round(bill.heldAt || Date.now()),
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

export async function deleteCloudHeldBill(billId: string): Promise<void> {
  const path = `heldBills/${billId}`
  try {
    await deleteDoc(doc(db, 'heldBills', billId))
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path)
  }
}

// --- Staff Invites Allowlist (Owner only) ---
export function subscribeStaffInvites(
  onData: (invites: StaffInvite[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'staff_invites'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StaffInvite)
        .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.LIST, 'staff_invites')
    },
  )
}

export async function saveStaffInvite(invite: {
  email: string
  salesmanName: string
  active?: boolean
  permissions?: Partial<StaffPermissions>
  boundUid?: string
  loginType?: 'google' | 'phone' | 'username'
  loginLabel?: string
}): Promise<void> {
  const email = invite.email.trim().toLowerCase()
  const path = `staff_invites/${email}`
  const ref = doc(db, 'staff_invites', email)
  try {
    const existing = await getDoc(ref)
    const prev = existing.exists() ? (existing.data() as Partial<StaffInvite>) : undefined
    const addedAt =
      prev && typeof prev.addedAt === 'number' ? prev.addedAt : Date.now()
    const payload = cleanUndefined({
      email,
      salesmanName: invite.salesmanName.trim().slice(0, 80),
      active: invite.active ?? true,
      addedAt,
      permissions: normalizeStaffPermissions(invite.permissions),
      boundUid: (invite.boundUid || prev?.boundUid || undefined)?.slice(0, 128),
      loginType: invite.loginType || prev?.loginType || undefined,
      loginLabel: (invite.loginLabel || prev?.loginLabel || undefined)?.slice(0, 80),
    })
    await setDoc(ref, payload)
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

export async function toggleStaffInviteActive(
  invite: StaffInvite,
  active: boolean,
): Promise<void> {
  const path = `staff_invites/${invite.email}`
  try {
    await setDoc(
      doc(db, 'staff_invites', invite.email),
      cleanUndefined({
        email: invite.email,
        salesmanName: invite.salesmanName,
        active,
        addedAt: invite.addedAt,
        permissions: normalizeStaffPermissions(invite.permissions),
        boundUid: invite.boundUid ? invite.boundUid.slice(0, 128) : undefined,
        loginType: invite.loginType || undefined,
        loginLabel: invite.loginLabel ? invite.loginLabel.slice(0, 80) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
  }
}

export async function updateStaffInvitePermissions(
  invite: StaffInvite,
  permissions: StaffPermissions,
): Promise<void> {
  const path = `staff_invites/${invite.email}`
  try {
    await setDoc(
      doc(db, 'staff_invites', invite.email),
      cleanUndefined({
        email: invite.email,
        salesmanName: invite.salesmanName,
        active: invite.active,
        addedAt: invite.addedAt,
        permissions: normalizeStaffPermissions(permissions),
        boundUid: invite.boundUid ? invite.boundUid.slice(0, 128) : undefined,
        loginType: invite.loginType || undefined,
        loginLabel: invite.loginLabel ? invite.loginLabel.slice(0, 80) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
  }
}

// --- Shared Cloud Chai ki Parchi (Live multi-device tally!) ---
export function subscribeChaiSlips(
  onData: (slips: ChaiSlipRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'chai_slips'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ChaiSlipRecord)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
    },
  )
}

export async function saveCloudChaiSlip(slip: ChaiSlipRecord): Promise<void> {
  const safeCups = Math.max(1, Math.min(99, Math.round(slip.cups || 1)))
  const safeNum = Math.max(1, Math.min(100000, Math.round(slip.slipNumber || 1)))
  const payload = cleanUndefined({
    id: slip.id.slice(0, 128),
    slipNumber: safeNum,
    dateKey: slip.dateKey,
    cups: safeCups,
    itemType:
      slip.itemType === 'chai' ||
      slip.itemType === 'washing_machine' ||
      slip.itemType === 'pankha' ||
      slip.itemType === 'silai_machine'
        ? slip.itemType
        : undefined,
    salesman: slip.salesman ? slip.salesman.slice(0, 100) : undefined,
    note: slip.note ? slip.note.slice(0, 300) : undefined,
    createdBy: slip.createdBy ? slip.createdBy.slice(0, 100) : undefined,
    createdAt: Math.round(slip.createdAt || Date.now()),
  })
  await setDoc(doc(db, 'chai_slips', slip.id), payload)
}

export async function deleteCloudChaiSlip(slipId: string): Promise<void> {
  if (!slipId) return
  await deleteDoc(doc(db, 'chai_slips', slipId))
}

export async function deleteStaffInvite(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase()
  const path = `staff_invites/${cleanEmail}`
  try {
    await deleteDoc(doc(db, 'staff_invites', cleanEmail))
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path)
  }
}

// --- Access Requests (Instant Owner Notification for New Logins) ---
export async function upsertAccessRequest(user: User): Promise<void> {
  const email = (user.email || '').trim().toLowerCase()
  if (!email || !user.emailVerified) return
  const path = `access_requests/${user.uid}`
  const ref = doc(db, 'access_requests', user.uid)
  try {
    const existing = await getDoc(ref)
    if (existing.exists() && existing.data()?.status !== 'pending') {
      return
    }
    await setDoc(ref, {
      uid: user.uid,
      email,
      displayName: (user.displayName || email.split('@')[0] || 'Staff User').slice(0, 100),
      requestedAt: Date.now(),
      status: 'pending',
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

export function subscribeAccessRequests(
  onData: (requests: AccessRequest[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'access_requests'), where('status', '==', 'pending')),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as AccessRequest)
        .sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0))
      onData(list)
    },
    () => {
      // Ignore transient listener errors
    },
  )
}

export async function deleteAccessRequest(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'access_requests', uid))
  } catch {
    // Ignore if already deleted
  }
}

// --- One-time / Manual Owner Cloud Seeding ---
export async function syncLocalItemsAndConfigToCloud(
  localItems: CatalogItem[],
  settings: ShopSettings,
  ownerUid: string,
  onlyIfEmpty = false,
): Promise<number> {
  if (onlyIfEmpty) {
    const existing = await getDocs(collection(db, 'items'))
    if (!existing.empty) return 0
  }
  const now = Date.now()
  const chunkSize = 400
  for (let i = 0; i < localItems.length; i += chunkSize) {
    const batch = writeBatch(db)
    const slice = localItems.slice(i, i + chunkSize)
    for (const item of slice) {
      batch.set(
        doc(db, 'items', item.id),
        cleanUndefined({
          id: item.id,
          name: item.name.slice(0, 200),
          category: (item.category || 'General').slice(0, 80),
          sku: (item.sku || 'SKU').slice(0, 64),
          price: Math.max(0, Math.round(item.price || 0)),
          warranty: item.warranty ? item.warranty.slice(0, 160) : undefined,
          createdByUid: ownerUid,
          updatedAt: now,
        }),
      )
    }
    await batch.commit()
  }
  await saveCloudShopConfig(settings)
  if (settings.originalLogoUrl) {
    void saveCloudShopLogo(settings.originalLogoUrl).catch(() => {})
  }
  return localItems.length
}

// --- Suppliers & Purchase GRNs (Owner-only collections) ---
export async function saveCloudSupplier(supplier: {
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
}): Promise<void> {
  const payload = cleanUndefined({
    id: supplier.id,
    name: supplier.name.trim().slice(0, 160),
    phone: supplier.phone?.trim() ? supplier.phone.trim().slice(0, 40) : undefined,
    company: supplier.company?.trim() ? supplier.company.trim().slice(0, 80) : undefined,
    city: supplier.city?.trim() ? supplier.city.trim().slice(0, 80) : undefined,
    address: supplier.address?.trim() ? supplier.address.trim().slice(0, 240) : undefined,
    notes: supplier.notes?.trim() ? supplier.notes.trim().slice(0, 500) : undefined,
    openingBalance:
      typeof supplier.openingBalance === 'number' && Number.isFinite(supplier.openingBalance)
        ? Math.min(1000000000, Math.max(0, Math.round(supplier.openingBalance)))
        : undefined,
    createdAt: Math.round(supplier.createdAt || Date.now()),
    updatedAt: Math.round(supplier.updatedAt || Date.now()),
  })
  await setDoc(doc(db, 'suppliers', supplier.id), payload)
}

export async function deleteCloudSupplier(supplierId: string): Promise<void> {
  await deleteDoc(doc(db, 'suppliers', supplierId))
}

export async function saveCloudPurchaseGrn(grn: {
  id: string
  grnNumber: string
  supplierId: string
  supplierName: string
  supplierInvoiceNo?: string
  location: 'main' | 'godown'
  dateKey: string
  paymentMethod: 'Cash' | 'Udhaar' | 'Transfer'
  transferChannel?: 'bank' | 'jazzcash' | 'easypaisa'
  paidAmount: number
  totalAmount: number
  remainingBalance: number
  totalQty: number
  notes?: string
  items: {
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
  }[]
  createdByName?: string
  createdAt: number
  updatedAt: number
  deletedAt?: number | null
}): Promise<void> {
  const payload = cleanUndefined({
    id: grn.id,
    grnNumber: grn.grnNumber.trim().slice(0, 40),
    supplierId: grn.supplierId.slice(0, 128),
    supplierName: grn.supplierName.trim().slice(0, 160),
    supplierInvoiceNo: grn.supplierInvoiceNo?.trim()
      ? grn.supplierInvoiceNo.trim().slice(0, 80)
      : undefined,
    location: grn.location === 'godown' ? 'godown' : 'main',
    dateKey: grn.dateKey,
    paymentMethod:
      grn.paymentMethod === 'Cash' || grn.paymentMethod === 'Transfer'
        ? grn.paymentMethod
        : 'Udhaar',
    transferChannel:
      grn.paymentMethod === 'Transfer' && grn.transferChannel ? grn.transferChannel : undefined,
    paidAmount: Math.min(1000000000, Math.max(0, Math.round(grn.paidAmount || 0))),
    totalAmount: Math.min(1000000000, Math.max(0, Math.round(grn.totalAmount || 0))),
    remainingBalance: Math.min(1000000000, Math.max(0, Math.round(grn.remainingBalance || 0))),
    totalQty: Math.min(1000000, Math.max(0, Math.round(grn.totalQty || 0))),
    notes: grn.notes?.trim() ? grn.notes.trim().slice(0, 500) : undefined,
    items: grn.items.slice(0, 200).map((it) =>
      cleanUndefined({
        id: it.id,
        itemId: it.itemId,
        barcode: (it.barcode || it.sku || '0000').slice(0, 80),
        sku: it.sku ? it.sku.slice(0, 64) : undefined,
        name: (it.name || 'Item').slice(0, 200),
        category: it.category ? it.category.slice(0, 80) : undefined,
        company: it.company ? it.company.slice(0, 80) : undefined,
        qty: Math.max(1, Math.round(it.qty || 1)),
        costPrice: Math.max(0, Math.round(it.costPrice || 0)),
        salePrice: Math.max(0, Math.round(it.salePrice || 0)),
        lineTotal: Math.max(0, Math.round(it.lineTotal || 0)),
      }),
    ),
    createdByName: grn.createdByName ? grn.createdByName.slice(0, 120) : undefined,
    createdAt: Math.round(grn.createdAt || Date.now()),
    updatedAt: Math.round(grn.updatedAt || Date.now()),
    deletedAt: grn.deletedAt !== undefined ? grn.deletedAt : undefined,
  })
  await setDoc(doc(db, 'purchase_grns', grn.id), payload)
}

export async function deleteCloudPurchaseGrn(grnId: string): Promise<void> {
  await deleteDoc(doc(db, 'purchase_grns', grnId))
}

