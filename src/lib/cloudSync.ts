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
  CatalogItem,
  CloudRole,
  DitherMode,
  HeldBill,
  LoginRequest,
  PaperWidthMm,
  Receipt,
  ReceiptStatus,
  ShopSettings,
  StaffInvite,
  StaffPermissions,
} from '../types'
import { db, handleFirestoreError, OWNER_EMAIL, OperationType } from './firebase'

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  canDirectPrint: false,
  canAddItems: false,
  canEditItems: false,
  canDeleteItems: false,
  canShareReceipts: true,
  canEditSettings: false,
}

export const FULL_OWNER_PERMISSIONS: StaffPermissions = {
  canDirectPrint: true,
  canAddItems: true,
  canEditItems: true,
  canDeleteItems: true,
  canShareReceipts: true,
  canEditSettings: true,
}

export function normalizeStaffPermissions(
  raw?: Partial<StaffPermissions> | null,
): StaffPermissions {
  return {
    canDirectPrint: raw?.canDirectPrint === true,
    canAddItems: raw?.canAddItems === true,
    canEditItems: raw?.canEditItems === true,
    canDeleteItems: raw?.canDeleteItems === true,
    canShareReceipts: raw?.canShareReceipts !== false,
    canEditSettings: raw?.canEditSettings === true,
  }
}

function cleanUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v
  }
  return out
}

export async function resolveUserShopRole(
  user: User,
): Promise<{ role: CloudRole; salesmanName?: string; permissions: StaffPermissions }> {
  const email = (user.email || '').trim().toLowerCase()
  if (!user.emailVerified || !email) {
    return { role: 'pending', permissions: DEFAULT_STAFF_PERMISSIONS }
  }
  if (email === OWNER_EMAIL) {
    return { role: 'owner', permissions: FULL_OWNER_PERMISSIONS }
  }
  try {
    const inviteSnap = await getDoc(doc(db, 'staff_invites', email))
    if (inviteSnap.exists()) {
      const data = inviteSnap.data() as StaffInvite
      if (data.active === true) {
        return {
          role: 'staff',
          salesmanName: data.salesmanName,
          permissions: normalizeStaffPermissions(data.permissions),
        }
      }
    }
    return { role: 'pending', permissions: DEFAULT_STAFF_PERMISSIONS }
  } catch {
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
      onData(snap.exists() ? (snap.data() as StaffInvite) : null)
    },
    () => {
      onData(null)
    },
  )
}

// --- Instant Login Requests (for Owner Popup) ---
export async function submitLoginRequest(user: User): Promise<void> {
  const email = (user.email || '').trim().toLowerCase()
  if (!email || !user.emailVerified || email === OWNER_EMAIL) return
  const path = `login_requests/${email}`
  try {
    await setDoc(doc(db, 'login_requests', email), {
      email,
      uid: user.uid,
      displayName: (user.displayName || email.split('@')[0] || 'New Staff').slice(0, 100),
      requestedAt: Date.now(),
      status: 'pending',
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path)
  }
}

export function subscribeLoginRequests(
  onData: (requests: LoginRequest[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, 'login_requests'), where('status', '==', 'pending'))
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as LoginRequest)
        .sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0))
      onData(list)
    },
    (err) => {
      onError?.(err)
      handleFirestoreError(err, OperationType.LIST, 'login_requests')
    },
  )
}

export async function deleteLoginRequest(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase()
  const path = `login_requests/${cleanEmail}`
  try {
    await deleteDoc(doc(db, 'login_requests', cleanEmail))
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path)
  }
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
  try {
    if (isUpdate) {
      const existing = await getDoc(ref)
      if (existing.exists()) {
        const current = existing.data()
        await setDoc(
          ref,
          cleanUndefined({
            id: item.id,
            name: (item.name || 'Item').trim().slice(0, 200),
            category: (item.category || 'General').slice(0, 80),
            sku: (item.sku || 'SKU').slice(0, 64),
            price: Math.max(0, Math.round(Number(item.price) || 0)),
            warranty: item.warranty ? item.warranty.slice(0, 160) : undefined,
            createdByUid: current.createdByUid || actorUid,
            updatedAt: Date.now(),
          }),
        )
        return
      }
    }
    await setDoc(
      ref,
      cleanUndefined({
        id: item.id,
        name: (item.name || 'Item').trim().slice(0, 200),
        category: (item.category || 'General').slice(0, 80),
        sku: (item.sku || 'SKU').slice(0, 64),
        price: Math.max(0, Math.round(Number(item.price) || 0)),
        warranty: item.warranty ? item.warranty.slice(0, 160) : undefined,
        createdByUid: actorUid,
        updatedAt: Date.now(),
      }),
    )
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
  showLogoOnReceipt?: boolean
  logoSizePx?: number
  logoDataUrl?: string
  logoDitherMode?: DitherMode
  logoThreshold?: number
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
    const safeLogo =
      settings.ditheredLogoUrl && settings.ditheredLogoUrl.length <= 550000
        ? settings.ditheredLogoUrl
        : settings.originalLogoUrl && settings.originalLogoUrl.length <= 550000
          ? settings.originalLogoUrl
          : undefined

    const payload = cleanUndefined({
      shopName: (settings.shopName || 'Hanan Crockery Centre').slice(0, 160),
      shortName: (settings.shortName || 'Hanan POS').slice(0, 80),
      address: (settings.address || '').slice(0, 240),
      phone: (settings.phone || '').slice(0, 40),
      urduPolicy: (settings.urduPolicy || '').slice(0, 1000),
      salesmen: (settings.salesmen.length > 0 ? settings.salesmen : ['Owner']).slice(0, 100),
      showLogoOnReceipt: Boolean(settings.showLogoOnReceipt),
      logoSizePx: Math.min(240, Math.max(60, Math.round(settings.logoSizePx || 160))),
      logoDataUrl: safeLogo,
      logoDitherMode: settings.ditherMode,
      logoThreshold: Math.min(255, Math.max(0, Math.round(settings.ditherThreshold || 180))),
      paperWidthMm: settings.paper.widthMm,
      marginMm: Math.min(20, Math.max(0, Math.round(settings.paper.marginMm))),
      printerIp: (settings.printer.ip || '').slice(0, 64),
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
  try {
    await setDoc(
      doc(db, 'receipts', receipt.id),
      cleanUndefined({
        id: receipt.id,
        invoiceNumber: receipt.invoiceNumber.slice(0, 64),
        createdAt: Math.round(receipt.createdAt),
        createdByUid: uid,
        customerName: receipt.customerName ? receipt.customerName.slice(0, 120) : undefined,
        salesman: (receipt.salesman || 'Staff').slice(0, 80),
        paymentMethod: receipt.paymentMethod,
        items: receipt.items.slice(0, 200).map((i) =>
          cleanUndefined({
            id: i.id,
            itemId: i.itemId,
            name: i.name.slice(0, 200),
            price: Math.max(0, Math.round(i.price)),
            qty: Math.max(1, Math.round(i.qty)),
            showWarranty: i.showWarranty ? true : undefined,
            warranty:
              i.showWarranty && i.warranty?.trim() ? i.warranty.trim().slice(0, 160) : undefined,
          }),
        ),
        subtotal,
        discount,
        total,
        status: receipt.status,
        paperWidthMm: receipt.paperWidthMm,
        marginMm: Math.min(20, Math.max(0, Math.round(receipt.marginMm))),
        note: receipt.note ? receipt.note.slice(0, 500) : undefined,
      }),
    )
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path)
  }
}

export async function updateCloudReceiptStatus(
  receiptId: string,
  status: ReceiptStatus,
): Promise<void> {
  const path = `receipts/${receiptId}`
  try {
    await updateDoc(doc(db, 'receipts', receiptId), { status })
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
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
    await setDoc(
      doc(db, 'heldBills', bill.id),
      cleanUndefined({
        id: bill.id,
        ownerId: uid,
        label: (bill.label || 'Held Bill').slice(0, 120),
        customerName: bill.customerName ? bill.customerName.slice(0, 120) : undefined,
        items: bill.items.slice(0, 200).map((i) =>
          cleanUndefined({
            id: i.id,
            itemId: i.itemId,
            name: i.name.slice(0, 200),
            price: Math.max(0, Math.round(i.price)),
            qty: Math.max(1, Math.round(i.qty)),
            showWarranty: i.showWarranty ? true : undefined,
            warranty: i.warranty ? i.warranty.slice(0, 160) : undefined,
          }),
        ),
        paymentMethod: bill.paymentMethod,
        salesman: (bill.salesman || 'Staff').slice(0, 80),
        customTotal:
          bill.customTotal === null ? null : Math.max(0, Math.round(bill.customTotal)),
        heldAt: Math.round(bill.heldAt),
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
}): Promise<void> {
  const email = invite.email.trim().toLowerCase()
  const path = `staff_invites/${email}`
  try {
    await setDoc(doc(db, 'staff_invites', email), {
      email,
      salesmanName: invite.salesmanName.trim().slice(0, 80),
      active: invite.active ?? true,
      addedAt: Date.now(),
      permissions: normalizeStaffPermissions(invite.permissions),
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path)
  }
}

export async function toggleStaffInviteActive(
  invite: StaffInvite,
  active: boolean,
): Promise<void> {
  const path = `staff_invites/${invite.email}`
  try {
    await setDoc(doc(db, 'staff_invites', invite.email), {
      email: invite.email,
      salesmanName: invite.salesmanName,
      active,
      addedAt: invite.addedAt,
      permissions: normalizeStaffPermissions(invite.permissions),
    })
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
    await setDoc(doc(db, 'staff_invites', invite.email), {
      email: invite.email,
      salesmanName: invite.salesmanName,
      active: invite.active,
      addedAt: invite.addedAt,
      permissions: normalizeStaffPermissions(permissions),
    })
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path)
  }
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

// --- Chunked Owner Cloud Seeding (fixes 500-item Firestore batch limit) ---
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

  const validItems = localItems.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.name === 'string' &&
      item.name.trim().length > 0 &&
      typeof item.price === 'number' &&
      Number.isFinite(item.price),
  )

  const CHUNK_SIZE = 400
  const now = Date.now()
  for (let i = 0; i < validItems.length; i += CHUNK_SIZE) {
    const chunk = validItems.slice(i, i + CHUNK_SIZE)
    const batch = writeBatch(db)
    for (const item of chunk) {
      const cleanId = item.id.trim().slice(0, 128)
      batch.set(
        doc(db, 'items', cleanId),
        cleanUndefined({
          id: cleanId,
          name: item.name.trim().slice(0, 200),
          category:
            (typeof item.category === 'string' && item.category.trim()
              ? item.category
              : 'General')
              .trim()
              .slice(0, 80),
          sku:
            (typeof item.sku === 'string' && item.sku.trim() ? item.sku : 'SKU')
              .trim()
              .slice(0, 64),
          price: Math.min(100000000, Math.max(0, Math.round(item.price))),
          warranty:
            typeof item.warranty === 'string' && item.warranty.trim()
              ? item.warranty.trim().slice(0, 160)
              : undefined,
          createdByUid: ownerUid,
          updatedAt: now,
        }),
      )
    }
    await batch.commit()
  }

  await saveCloudShopConfig(settings)
  return validItems.length
}
