import { Capacitor } from '@capacitor/core'
import { onAuthStateChanged, type User } from 'firebase/auth'
import type { Unsubscribe } from 'firebase/firestore'
import {
  Cloud,
  CloudOff,
  Coffee,
  Package,
  Printer,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApprovalsModal } from './components/modals/ApprovalsModal'
import { ChaiSlipModal } from './components/modals/ChaiSlipModal'
import { PrintQueueModal } from './components/modals/PrintQueueModal'
import { ReceiptPreviewModal } from './components/modals/ReceiptPreviewModal'
import { ThermalReceipt } from './components/ThermalReceipt'
import { Toast, type ToastMessage } from './components/Toast'
import {
  DEFAULT_STAFF_PERMISSIONS,
  FULL_OWNER_PERMISSIONS,
  createCloudReceipt,
  deleteCloudHeldBill,
  deleteCloudItem,
  deleteCloudReceipt,
  deleteLoginRequest,
  deleteStaffInvite,
  normalizeStaffPermissions,
  resolveUserShopRole,
  saveCloudShopConfig,
  saveStaffInvite,
  submitLoginRequest,
  subscribeHeldBills,
  subscribeItems,
  subscribeLoginRequests,
  subscribeMyStaffInvite,
  subscribeReceipts,
  subscribeShopConfig,
  subscribeStaffInvites,
  syncLocalItemsAndConfigToCloud,
  toggleStaffInviteActive,
  updateCloudReceiptStatus,
  updateStaffInvitePermissions,
  upsertCloudHeldBill,
  upsertCloudItem,
  upsertUserProfiles,
} from './lib/cloudSync'
import {
  buildEscPosChaiSlip,
  getTodayDateKey,
  loadAllChaiSlips,
  printChaiSlipFromComputer,
  saveAllChaiSlips,
  type ChaiSlipRecord,
} from './lib/chaiSlip'
import { ditherImageToMonochrome } from './lib/dithering'
import { checkLanPrinterStatus, printRawBytesToLan, printViaLanOrFallback } from './lib/escpos'
import { buildRasterEscPosFromNode } from './lib/escposRaster'
import { auth, signInWithGooglePopup, signOutFirebase } from './lib/firebase'
import { formatInvoiceNumber, generateId } from './lib/format'
import { playApprovalChime, printReceiptFromComputer } from './lib/printWindow'
import { shareReceiptImage } from './lib/receiptExport'
import { DEFAULT_SETTINGS } from './lib/seedData'
import {
  loadAllData,
  saveDraft,
  saveHeldBills,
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
  CloudRole,
  HeldBill,
  LoginRequest,
  PaymentMethod,
  PrinterStatus,
  PrintJob,
  Receipt,
  ReceiptStatus,
  ShopSettings,
  StaffInvite,
  StaffPermissions,
  TabId,
} from './types'

const TABS: { id: TabId; label: string; icon: typeof ShoppingCart }[] = [
  { id: 'register', label: 'Register', icon: ShoppingCart },
  { id: 'items', label: 'Items', icon: Package },
  { id: 'receipts', label: 'Receipts', icon: ReceiptText },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const LOGIN_PERM_META: { key: keyof StaffPermissions; label: string }[] = [
  { key: 'canDirectPrint', label: 'Direct Print' },
  { key: 'canAddItems', label: 'Add Items' },
  { key: 'canEditItems', label: 'Edit Items' },
  { key: 'canDeleteItems', label: 'Delete Items' },
  { key: 'canShareReceipts', label: 'Share Bill' },
  { key: 'canEditSettings', label: 'Edit Settings' },
]

export function App() {
  const [hydrated, setHydrated] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('register')
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [heldBills, setHeldBills] = useState<HeldBill[]>([])
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS)

  // Firebase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null)
  const [cloudRole, setCloudRole] = useState<CloudRole>('signed-out')
  const [staffPermissions, setStaffPermissions] = useState<StaffPermissions>(FULL_OWNER_PERMISSIONS)
  const permissionsRef = useRef<StaffPermissions>(FULL_OWNER_PERMISSIONS)
  const [assignedSalesman, setAssignedSalesman] = useState<string | undefined>(undefined)
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([])
  const [loginRequests, setLoginRequests] = useState<LoginRequest[]>([])
  const [roleRefreshVersion, setRoleRefreshVersion] = useState(0)
  const [reqSalesmanName, setReqSalesmanName] = useState('')
  const [reqPerms, setReqPerms] = useState<StaffPermissions>({ ...DEFAULT_STAFF_PERMISSIONS })
  const [needsExternalBrowser, setNeedsExternalBrowser] = useState(false)
  const [isSyncingSeed, setIsSyncingSeed] = useState(false)

  // Current active bill (draft)
  const [cart, setCart] = useState<CartItem[]>([])
  const [customerName, setCustomerName] = useState<string>('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash')
  const [salesman, setSalesman] = useState<string>(DEFAULT_SETTINGS.defaultSalesman)
  const [customTotal, setCustomTotal] = useState<number | null>(null)

  // Print Queue (centralized view + Cancel support)
  const [printJobs, setPrintJobs] = useState<PrintJob[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const [approvalsOpen, setApprovalsOpen] = useState(false)
  const [chaiOpen, setChaiOpen] = useState(false)
  const [chaiSlips, setChaiSlips] = useState<ChaiSlipRecord[]>(() => loadAllChaiSlips())
  const [rasterReceipt, setRasterReceipt] = useState<Receipt | null>(null)
  const rasterNodeRef = useRef<HTMLDivElement | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [approvalPreviewReceipt, setApprovalPreviewReceipt] = useState<Receipt | null>(null)
  const [printerStatus, setPrinterStatus] = useState<PrinterStatus>({
    state: Capacitor.isNativePlatform() ? 'checking' : 'web-only',
  })
  const processingRef = useRef(false)
  const knownPendingIdsRef = useRef<Set<string>>(new Set())
  const knownLoginReqEmailsRef = useRef<Set<string>>(new Set())
  const autoPrintedIdsRef = useRef<Set<string>>(new Set())
  const soundEnabledRef = useRef(true)
  const enqueuePrintJobRef = useRef<((receipt: Receipt, options?: { isTestPrint?: boolean }) => void) | null>(null)
  const printJobsRef = useRef<PrintJob[]>([])
  const settingsRef = useRef<ShopSettings>(DEFAULT_SETTINGS)
  const userRef = useRef<User | null>(null)
  const roleRef = useRef<CloudRole>('signed-out')

  const [isDithering, setIsDithering] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  useEffect(() => {
    printJobsRef.current = printJobs
  }, [printJobs])

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    userRef.current = user
    roleRef.current = cloudRole
  }, [user, cloudRole])

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'error' = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      setToast({ id: Date.now(), text, tone })
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200)
    },
    [],
  )

  const isCloudMember = cloudRole === 'owner' || cloudRole === 'staff'
  const isOwnerCloud = cloudRole === 'owner'
  const canAddCatalog = cloudRole !== 'staff' || staffPermissions.canAddItems
  const canEditCatalog = cloudRole !== 'staff' || staffPermissions.canEditItems
  const canDeleteCatalog = cloudRole !== 'staff' || staffPermissions.canDeleteItems
  const canShareBill = cloudRole !== 'staff' || staffPermissions.canShareReceipts
  const canEditSettings = cloudRole !== 'staff' || staffPermissions.canEditSettings
  const isSalesmanLocked = cloudRole === 'staff'
  const staffNeedsApproval = cloudRole === 'staff' && !staffPermissions.canDirectPrint

  // Pre-fill salesman name when a new login request arrives
  const activeLoginRequest = isOwnerCloud && loginRequests.length > 0 ? loginRequests[0] : null
  useEffect(() => {
    if (activeLoginRequest) {
      setReqSalesmanName(activeLoginRequest.displayName || activeLoginRequest.email.split('@')[0])
      setReqPerms({ ...DEFAULT_STAFF_PERMISSIONS })
    }
  }, [activeLoginRequest?.email])

  // Initial offline hydration
  useEffect(() => {
    let active = true
    loadAllData().then((data) => {
      if (!active) return
      setCatalog(data.items)
      setReceipts(data.receipts)
      setHeldBills(data.heldBills || [])
      setSettings(data.settings)
      if (data.draft) {
        setCart(data.draft.items || [])
        setCustomerName(data.draft.customerName || '')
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

  // Firebase Auth & scoped Firestore real-time listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = []
    const cleanupSubs = () => {
      for (const u of unsubs) u()
      unsubs = []
    }

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      cleanupSubs()
      setUser(currentUser)
      if (!currentUser) {
        setCloudRole('signed-out')
        setStaffPermissions(FULL_OWNER_PERMISSIONS)
        permissionsRef.current = FULL_OWNER_PERMISSIONS
        setAssignedSalesman(undefined)
        setStaffInvites([])
        setLoginRequests([])
        return
      }

      const resolved = await resolveUserShopRole(currentUser)
      setCloudRole(resolved.role)
      setStaffPermissions(resolved.permissions)
      permissionsRef.current = resolved.permissions
      setAssignedSalesman(resolved.salesmanName)

      if (resolved.role !== 'owner' && resolved.role !== 'staff') {
        // Send instant login request so Owner gets an immediate popup
        void submitLoginRequest(currentUser).catch(() => {})
        showToast('Approval request Owner ko bhej di gayi hai!', 'info')
        if (currentUser.emailVerified && currentUser.email) {
          unsubs.push(
            subscribeMyStaffInvite(currentUser.email, (invite) => {
              if (invite?.active === true) {
                setRoleRefreshVersion((version) => version + 1)
              }
            }),
          )
        }
        return
      }

      const ownerFlag = resolved.role === 'owner'
      if (resolved.salesmanName) {
        setSalesman(resolved.salesmanName)
      }

      // Live permission updates for staff phones when Owner toggles any permission switch
      if (!ownerFlag && currentUser.email) {
        unsubs.push(
          subscribeMyStaffInvite(currentUser.email, (invite) => {
            if (!invite || invite.active !== true) {
              setStaffPermissions(DEFAULT_STAFF_PERMISSIONS)
              permissionsRef.current = DEFAULT_STAFF_PERMISSIONS
              return
            }
            const nextPerms = normalizeStaffPermissions(invite.permissions)
            setStaffPermissions(nextPerms)
            permissionsRef.current = nextPerms
            if (invite.salesmanName) {
              setAssignedSalesman(invite.salesmanName)
              setSalesman(invite.salesmanName)
            }
          }),
        )
      }

      void upsertUserProfiles(currentUser, resolved.role, resolved.salesmanName).catch(() => {})

      unsubs.push(
        subscribeItems(
          (cloudItems) => {
            if (cloudItems.length > 0) {
              setCatalog(cloudItems)
            }
          },
          () => showToast('Cloud catalog sync error.', 'error'),
        ),
      )

      unsubs.push(
        subscribeShopConfig((cfg) => {
          setSettings((prev) => ({
            ...prev,
            shopName: cfg.shopName || prev.shopName,
            shortName: cfg.shortName || prev.shortName,
            address: cfg.address ?? prev.address,
            phone: cfg.phone ?? prev.phone,
            urduPolicy: cfg.urduPolicy ?? prev.urduPolicy,
            salesmen:
              Array.isArray(cfg.salesmen) && cfg.salesmen.length > 0
                ? cfg.salesmen
                : prev.salesmen,
            showLogoOnReceipt: cfg.showLogoOnReceipt ?? prev.showLogoOnReceipt,
            logoSizePx: cfg.logoSizePx ?? prev.logoSizePx,
            ditheredLogoUrl: cfg.logoDataUrl || prev.ditheredLogoUrl,
            originalLogoUrl: cfg.logoDataUrl || prev.originalLogoUrl,
            ditherMode: cfg.logoDitherMode ?? prev.ditherMode,
            ditherThreshold: cfg.logoThreshold ?? prev.ditherThreshold,
            paper: {
              widthMm: cfg.paperWidthMm ?? prev.paper.widthMm,
              marginMm: cfg.marginMm ?? prev.paper.marginMm,
            },
            printer: {
              ip: cfg.printerIp ?? prev.printer.ip,
              port: cfg.printerPort ?? prev.printer.port,
              autoCut: cfg.autoCut ?? prev.printer.autoCut,
              openDrawer: cfg.openDrawer ?? prev.printer.openDrawer,
            },
            requireApprovalBeforePrint:
              cfg.requireApprovalBeforePrint ?? prev.requireApprovalBeforePrint,
            approvalPrintTarget: cfg.approvalPrintTarget ?? prev.approvalPrintTarget,
          }))
        }),
      )

      unsubs.push(
        subscribeReceipts(currentUser.uid, ownerFlag, (cloudReceipts) => {
          setReceipts(cloudReceipts)

          // Owner: alert with chime + toast when a new Pending Approval bill arrives from staff
          if (ownerFlag) {
            const pendingNow = cloudReceipts.filter((r) => r.status === 'Pending Approval')
            let newest: Receipt | null = null
            for (const p of pendingNow) {
              if (!knownPendingIdsRef.current.has(p.id)) {
                newest = p
                knownPendingIdsRef.current.add(p.id)
              }
            }
            if (newest) {
              if (soundEnabledRef.current) playApprovalChime()
              showToast(`Approval needed: ${newest.salesman} (${newest.invoiceNumber})`, 'info')
            }
          }

          // Staff APK: auto-print once approved if Owner selected 'staff-phone' print target
          if (
            !ownerFlag &&
            Capacitor.isNativePlatform() &&
            settingsRef.current.approvalPrintTarget === 'staff-phone'
          ) {
            for (const r of cloudReceipts) {
              if (
                r.status === 'Approved' &&
                r.createdByUid === currentUser.uid &&
                !autoPrintedIdsRef.current.has(r.id)
              ) {
                autoPrintedIdsRef.current.add(r.id)
                enqueuePrintJobRef.current?.(r)
              }
            }
          }
        }),
      )

      unsubs.push(
        subscribeHeldBills(currentUser.uid, ownerFlag, (cloudHeld) => {
          setHeldBills(cloudHeld)
        }),
      )

      if (ownerFlag) {
        unsubs.push(subscribeStaffInvites((invites) => setStaffInvites(invites)))
        unsubs.push(
          subscribeLoginRequests((reqs) => {
            setLoginRequests(reqs)
            for (const r of reqs) {
              if (!knownLoginReqEmailsRef.current.has(r.email)) {
                knownLoginReqEmailsRef.current.add(r.email)
                if (soundEnabledRef.current) playApprovalChime()
                showToast(`New login request: ${r.displayName}`, 'info')
              }
            }
          }),
        )
      }
    })

    return () => {
      cleanupSubs()
      unsubAuth()
    }
  }, [showToast, roleRefreshVersion])

  // Persist changes to IndexedDB + localStorage (offline cache)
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
    void saveHeldBills(heldBills)
  }, [heldBills, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveSettings(settings)
  }, [settings, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveDraft({ items: cart, customerName, paymentMethod, salesman, customTotal })
  }, [cart, customerName, paymentMethod, salesman, customTotal, hydrated])

  // Keep valid salesman selected if staff list changes (Owner only; Staff stays locked)
  useEffect(() => {
    if (cloudRole === 'staff' && assignedSalesman) {
      if (salesman !== assignedSalesman) setSalesman(assignedSalesman)
      return
    }
    if (settings.salesmen.length > 0 && !settings.salesmen.includes(salesman)) {
      setSalesman(settings.defaultSalesman || settings.salesmen[0])
    }
  }, [settings.salesmen, settings.defaultSalesman, salesman, cloudRole, assignedSalesman])

  // Live 1-bit monochrome logo dithering pipeline
  useEffect(() => {
    if (!hydrated || !settings.originalLogoUrl) return
    let cancelled = false
    setIsDithering(true)
    ditherImageToMonochrome(settings.originalLogoUrl, {
      targetWidth: 320,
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
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsDithering(false)
      })
    return () => {
      cancelled = true
    }
  }, [hydrated, settings.originalLogoUrl, settings.ditherThreshold, settings.ditherMode])

  // Sequential Print Queue processor
  const processPrintQueue = useCallback(async () => {
    if (processingRef.current) return
    processingRef.current = true
    try {
      while (true) {
        const nextJob = printJobsRef.current.find((j) => j.status === 'queued')
        if (!nextJob) break

        await new Promise((r) => window.setTimeout(r, 700))

        const stillQueued = printJobsRef.current.find(
          (j) => j.id === nextJob.id && j.status === 'queued',
        )
        if (!stillQueued) continue

        setPrintJobs((prev) =>
          prev.map((j) => (j.id === nextJob.id ? { ...j, status: 'printing' } : j)),
        )

        const currentSettings = settingsRef.current
        let result
        try {
          if (!nextJob.isTestPrint) {
            setRasterReceipt(nextJob.receipt)
            await new Promise<void>((resolve) =>
              window.requestAnimationFrame(() =>
                window.requestAnimationFrame(() => window.setTimeout(resolve, 140)),
              ),
            )
            const imgs = rasterNodeRef.current?.querySelectorAll('img') ?? []
            await Promise.all(
              Array.from(imgs).map(
                (img) =>
                  img.complete
                    ? Promise.resolve()
                    : new Promise<void>((res) => {
                        img.addEventListener('load', () => res(), { once: true })
                        img.addEventListener('error', () => res(), { once: true })
                        window.setTimeout(res, 600)
                      }),
              ),
            )
          }
          result = await printViaLanOrFallback(nextJob.receipt, currentSettings, {
            isTestPrint: nextJob.isTestPrint,
            allowBrowserDialog: false,
            receiptNode: nextJob.isTestPrint ? null : rasterNodeRef.current,
          })
        } finally {
          if (!nextJob.isTestPrint) setRasterReceipt(null)
        }

        setPrintJobs((prev) =>
          prev.map((j) =>
            j.id === nextJob.id
              ? {
                  ...j,
                  status: result.ok ? 'printed' : 'failed',
                  message: result.message,
                  bytesLength: result.bytesLength,
                }
              : j,
          ),
        )

        if (!nextJob.isTestPrint) {
          setReceipts((prev) =>
            prev.map((r) =>
              r.id === nextJob.receiptId ? { ...r, status: result.status } : r,
            ),
          )
          const u = userRef.current
          if (u && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void updateCloudReceiptStatus(nextJob.receiptId, result.status).catch(() => {})
          }
        }

        if (!result.ok) {
          showToast(result.message, 'error')
        }
      }
    } finally {
      processingRef.current = false
    }
  }, [showToast])

  useEffect(() => {
    const hasQueued = printJobs.some((j) => j.status === 'queued')
    if (hasQueued && !processingRef.current) {
      void processPrintQueue()
    }
  }, [printJobs, processPrintQueue])

  const enqueuePrintJob = useCallback(
    (receipt: Receipt, options?: { isTestPrint?: boolean }) => {
      const job: PrintJob = {
        id: generateId('job'),
        receiptId: receipt.id,
        invoiceNumber: receipt.invoiceNumber,
        customerName: receipt.customerName,
        total: receipt.total,
        isTestPrint: options?.isTestPrint,
        receipt,
        status: 'queued',
        createdAt: Date.now(),
        message: 'Queued — tap Cancel to stop before printing',
      }
      setPrintJobs((prev) => [job, ...prev])
      showToast(
        options?.isTestPrint
          ? 'Test print added to queue.'
          : `${receipt.invoiceNumber} added to Print Queue`,
        'info',
      )
    },
    [showToast],
  )

  const handleCancelPrintJob = useCallback(
    (id: string) => {
      setPrintJobs((prev) =>
        prev.map((j) =>
          j.id === id && j.status === 'queued'
            ? { ...j, status: 'canceled', message: 'Canceled before printing' }
            : j,
        ),
      )
      showToast('Print job canceled.', 'info')
    },
    [showToast],
  )

  const handleCancelAllQueued = useCallback(() => {
    setPrintJobs((prev) =>
      prev.map((j) =>
        j.status === 'queued'
          ? { ...j, status: 'canceled', message: 'Canceled before printing' }
          : j,
      ),
    )
    showToast('All waiting print jobs canceled.', 'info')
  }, [showToast])

  const handleRetryPrintJob = useCallback(
    (id: string) => {
      setPrintJobs((prev) =>
        prev.map((j) =>
          j.id === id && (j.status === 'failed' || j.status === 'canceled')
            ? { ...j, status: 'queued', message: 'Re-queued for printing' }
            : j,
        ),
      )
      showToast('Print job re-queued.', 'info')
    },
    [showToast],
  )

  const handleClearFinishedJobs = useCallback(() => {
    setPrintJobs((prev) =>
      prev.filter((j) => j.status === 'queued' || j.status === 'printing'),
    )
  }, [])

  // Cloud Auth & Staff Actions
  const handleSignIn = useCallback(async () => {
    const res = await signInWithGooglePopup()
    if (res.ok && res.user) {
      setNeedsExternalBrowser(false)
      showToast(`Signed in as ${res.user.email}`, 'success')
    } else {
      if (res.needsExternalBrowser) setNeedsExternalBrowser(true)
      showToast(res.errorMessage || 'Sign-in cancelled.', 'info')
    }
  }, [showToast])

  const handleSignOut = useCallback(async () => {
    await signOutFirebase()
    showToast('Signed out. Local offline mode active.', 'info')
  }, [showToast])

  const handleSyncSeedToCloud = useCallback(async () => {
    if (!user || cloudRole !== 'owner') return
    setIsSyncingSeed(true)
    try {
      const count = await syncLocalItemsAndConfigToCloud(catalog, settings, user.uid, false)
      showToast(`Synced ${count} items & shop settings to cloud!`, 'success')
    } catch {
      showToast('Failed to push items to cloud.', 'error')
    } finally {
      setIsSyncingSeed(false)
    }
  }, [user, cloudRole, catalog, settings, showToast])

  const handleAddStaffInvite = useCallback(
    async (email: string, salesmanName: string, permissions: StaffPermissions) => {
      const cleanName = salesmanName.trim()
      try {
        await saveStaffInvite({ email, salesmanName: cleanName, active: true, permissions })
        if (
          cleanName &&
          !settingsRef.current.salesmen.some(
            (s) => s.toLowerCase() === cleanName.toLowerCase(),
          )
        ) {
          setSettings((prev) => {
            const next = { ...prev, salesmen: [...prev.salesmen, cleanName] }
            if (userRef.current && roleRef.current === 'owner') {
              void saveCloudShopConfig(next).catch(() => {})
            }
            return next
          })
        }
        showToast(`Approved ${cleanName} (${email})`, 'success')
        return true
      } catch {
        showToast('Could not approve staff email.', 'error')
        return false
      }
    },
    [showToast],
  )

  const handleApproveLoginRequest = useCallback(async () => {
    if (!activeLoginRequest) return
    const finalName = reqSalesmanName.trim() || activeLoginRequest.displayName || 'Staff'
    const saved = await handleAddStaffInvite(activeLoginRequest.email, finalName, reqPerms)
    if (!saved) return
    try {
      await deleteLoginRequest(activeLoginRequest.email)
    } catch {
      showToast('Staff approved, but the login request could not be cleared.', 'error')
    }
  }, [activeLoginRequest, reqSalesmanName, reqPerms, handleAddStaffInvite, showToast])

  const handleRejectLoginRequest = useCallback(async () => {
    if (!activeLoginRequest) return
    try {
      await deleteLoginRequest(activeLoginRequest.email)
      showToast(`Rejected login request from ${activeLoginRequest.email}`, 'info')
    } catch {
      showToast('Could not reject login request.', 'error')
    }
  }, [activeLoginRequest, showToast])

  const handleCheckPrinterStatus = useCallback(
    async (silent = false) => {
      setPrinterStatus((prev) => ({ ...prev, state: 'checking' }))
      const status = await checkLanPrinterStatus(settingsRef.current.printer)
      setPrinterStatus(status)
      if (!silent) {
        if (status.state === 'online') {
          showToast(
            `Printer online (${settingsRef.current.printer.ip}:${settingsRef.current.printer.port}${status.latencyMs ? ` • ${status.latencyMs}ms` : ''})`,
            'success',
          )
        } else if (status.state === 'offline') {
          showToast(
            `Printer offline: ${status.error || 'not reachable on Wi-Fi'}`,
            'error',
          )
        } else {
          showToast('Live LAN check runs inside the Android APK.', 'info')
        }
      }
    },
    [showToast],
  )

  useEffect(() => {
    if (!hydrated || !Capacitor.isNativePlatform()) return
    void handleCheckPrinterStatus(true)
    const id = window.setInterval(() => {
      void handleCheckPrinterStatus(true)
    }, 15000)
    return () => window.clearInterval(id)
  }, [hydrated, settings.printer.ip, settings.printer.port, handleCheckPrinterStatus])

  const handleToggleStaffInvite = useCallback(
    async (invite: StaffInvite, active: boolean) => {
      try {
        await toggleStaffInviteActive(invite, active)
        showToast(
          active ? `Enabled ${invite.salesmanName}` : `Disabled ${invite.salesmanName}`,
          'info',
        )
      } catch {
        showToast('Could not update staff access.', 'error')
      }
    },
    [showToast],
  )

  const handleUpdateStaffPermissions = useCallback(
    async (invite: StaffInvite, permissions: StaffPermissions) => {
      try {
        await updateStaffInvitePermissions(invite, permissions)
        showToast(`Updated permissions for ${invite.salesmanName}`, 'success')
      } catch {
        showToast('Could not update staff permissions.', 'error')
      }
    },
    [showToast],
  )

  const handleDeleteStaffInvite = useCallback(
    async (email: string) => {
      try {
        await deleteStaffInvite(email)
        showToast('Removed staff access.', 'info')
      } catch {
        showToast('Could not remove staff invite.', 'error')
      }
    },
    [showToast],
  )

  const activeQueueCount = useMemo(
    () => printJobs.filter((j) => j.status === 'queued' || j.status === 'printing').length,
    [printJobs],
  )

  const nextInvoiceNumber = useMemo(
    () => formatInvoiceNumber(settings.invoicePrefix, settings.nextInvoiceSeq),
    [settings.invoicePrefix, settings.nextInvoiceSeq],
  )

  const totalCartPcs = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart])

  const handleUpdateSettings = useCallback((patch: Partial<ShopSettings>) => {
    if (roleRef.current === 'staff' && !permissionsRef.current.canEditSettings) {
      showToast('Owner has locked settings for this account.', 'info')
      return
    }
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      if (
        userRef.current &&
        (roleRef.current === 'owner' ||
          (roleRef.current === 'staff' && permissionsRef.current.canEditSettings))
      ) {
        void saveCloudShopConfig(next).catch(() => {})
      }
      return next
    })
  }, [showToast])

  // Cart Operations
  const handleAddCatalogItem = useCallback(
    (item: CatalogItem) => {
      setCart((prev) => [
        ...prev,
        {
          id: generateId('cart'),
          itemId: item.id,
          name: item.name,
          price: item.price,
          qty: 1,
          warranty: item.warranty,
          showWarranty: false,
        },
      ])
      showToast(`Added ${item.name}`, 'success')
    },
    [showToast],
  )

  const handleAddCartItems = useCallback(
    (
      items: CartItem[],
      saveOptions?: {
        saveToCatalog: boolean
        defaultCategory: string
        categoriesById: Record<string, string>
      },
    ) => {
      let savedCount = 0
      const updatedItems = items.map((cartItem) => {
        if (saveOptions?.saveToCatalog && !cartItem.itemId && canAddCatalog) {
          const now = Date.now()
          const catItem: CatalogItem = {
            id: generateId('itm'),
            name: cartItem.name,
            category:
              saveOptions.categoriesById[cartItem.id] || saveOptions.defaultCategory || 'Crockery',
            sku: `BK-${String(now).slice(-4)}-${savedCount + 1}`,
            price: cartItem.price,
            updatedAt: now + savedCount,
          }
          savedCount++
          setCatalog((prev) => [catItem, ...prev])
          if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void upsertCloudItem(catItem, userRef.current.uid).catch(() => {})
          }
          return { ...cartItem, itemId: catItem.id }
        }
        return cartItem
      })
      setCart((prev) => [...prev, ...updatedItems])
      showToast(
        savedCount > 0
          ? `Added ${items.length} to bill & saved ${savedCount} new item${savedCount > 1 ? 's' : ''} to catalog!`
          : `Added ${items.length} item${items.length > 1 ? 's' : ''} to bill`,
        'success',
      )
    },
    [canAddCatalog, showToast],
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
        if (!canAddCatalog) {
          showToast('Added to bill (Owner has not enabled Add Items for this account).', 'info')
        } else {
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
          if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void upsertCloudItem(newItem, userRef.current.uid).catch(() => {})
          }
        }
      }
      setCart((prev) => [
        ...prev,
        {
          id: generateId('cart'),
          itemId: createdCatalogId,
          name: payload.name,
          price: payload.price,
          qty: payload.qty,
          showWarranty: false,
        },
      ])
      showToast(
        payload.saveToCatalog && cloudRole !== 'staff'
          ? `Added & saved "${payload.name}" to catalog`
          : `Added "${payload.name}" to bill`,
        'success',
      )
    },
    [canAddCatalog, cloudRole, showToast],
  )

  const handleUpdateCartItem = useCallback(
    (
      id: string,
      patch: Partial<Pick<CartItem, 'price' | 'qty' | 'name' | 'warranty' | 'showWarranty'>>,
    ) => {
      setCart((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
    },
    [],
  )

  const handleRemoveCartItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const handleClearCart = useCallback(() => {
    setCart([])
    setCustomerName('')
    setCustomTotal(null)
    showToast('Bill cleared.', 'info')
  }, [showToast])

  // Held Bills Operations
  const handleHoldBill = useCallback(() => {
    if (cart.length === 0) return
    const nextNum = heldBills.length + 1
    const newHeld: HeldBill = {
      id: generateId('held'),
      ownerId: userRef.current?.uid,
      label: customerName.trim() || `Held Bill #${nextNum}`,
      customerName: customerName.trim(),
      items: cart.map((i) => ({ ...i })),
      paymentMethod,
      salesman,
      customTotal,
      heldAt: Date.now(),
    }
    setHeldBills((prev) => [newHeld, ...prev])
    if (userRef.current && isCloudMember) {
      void upsertCloudHeldBill(newHeld, userRef.current.uid).catch(() => {})
    }
    setCart([])
    setCustomerName('')
    setCustomTotal(null)
    showToast(`Bill parked in Held Bills (${newHeld.label})`, 'success')
  }, [cart, heldBills.length, customerName, paymentMethod, salesman, customTotal, isCloudMember, showToast])

  const handleResumeHeldBill = useCallback(
    (bill: HeldBill) => {
      setHeldBills((prev) => {
        const withoutTarget = prev.filter((b) => b.id !== bill.id)
        if (cart.length > 0) {
          const autoParked: HeldBill = {
            id: generateId('held'),
            ownerId: userRef.current?.uid,
            label: customerName.trim() || `Held Bill #${withoutTarget.length + 1}`,
            customerName: customerName.trim(),
            items: cart.map((i) => ({ ...i })),
            paymentMethod,
            salesman,
            customTotal,
            heldAt: Date.now(),
          }
          if (userRef.current && isCloudMember) {
            void upsertCloudHeldBill(autoParked, userRef.current.uid).catch(() => {})
          }
          return [autoParked, ...withoutTarget]
        }
        return withoutTarget
      })
      if (userRef.current && isCloudMember) {
        void deleteCloudHeldBill(bill.id).catch(() => {})
      }
      setCart(bill.items.map((i) => ({ ...i })))
      setCustomerName(bill.customerName || '')
      setPaymentMethod(bill.paymentMethod || 'Cash')
      setSalesman(
        roleRef.current === 'staff' && assignedSalesman
          ? assignedSalesman
          : bill.salesman || settings.defaultSalesman,
      )
      setCustomTotal(bill.customTotal ?? null)
      showToast(
        cart.length > 0
          ? `Resumed "${bill.customerName || bill.label}" (previous bill held)`
          : `Resumed "${bill.customerName || bill.label}"`,
        'success',
      )
    },
    [
      cart,
      customerName,
      paymentMethod,
      salesman,
      customTotal,
      assignedSalesman,
      settings.defaultSalesman,
      isCloudMember,
      showToast,
    ],
  )

  const handleDeleteHeldBill = useCallback(
    (id: string) => {
      setHeldBills((prev) => prev.filter((b) => b.id !== id))
      if (userRef.current && isCloudMember) {
        void deleteCloudHeldBill(id).catch(() => {})
      }
      showToast('Held bill removed.', 'info')
    },
    [isCloudMember, showToast],
  )

  const buildCurrentReceipt = useCallback(
    (status: ReceiptStatus): Receipt => {
      const subtotal = Math.round(cart.reduce((s, i) => s + i.price * i.qty, 0))
      const total = customTotal !== null ? Math.max(0, Math.round(customTotal)) : subtotal
      const discount = total < subtotal ? Math.max(0, subtotal - total) : 0
      const receiptSubtotal = total > subtotal ? total : subtotal
      return {
        id: generateId('rcp'),
        invoiceNumber: nextInvoiceNumber,
        createdAt: Date.now(),
        createdByUid: userRef.current?.uid,
        customerName: customerName.trim() || undefined,
        salesman:
          roleRef.current === 'staff' && assignedSalesman
            ? assignedSalesman
            : salesman || settings.salesmen[0] || 'Staff',
        paymentMethod,
        items: cart.map((i) => ({
          ...i,
          warranty: i.showWarranty && i.warranty?.trim() ? i.warranty.trim() : undefined,
          showWarranty: i.showWarranty && i.warranty?.trim() ? true : undefined,
        })),
        subtotal: receiptSubtotal,
        discount,
        total,
        status,
        paperWidthMm: settings.paper.widthMm,
        marginMm: settings.paper.marginMm,
      }
    },
    [cart, customTotal, nextInvoiceNumber, customerName, salesman, assignedSalesman, paymentMethod, settings],
  )

  const commitReceipt = useCallback((receipt: Receipt, clearAfter: boolean) => {
    setReceipts((prev) => [receipt, ...prev])
    setSettings((prev) => ({ ...prev, nextInvoiceSeq: prev.nextInvoiceSeq + 1 }))
    if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
      void createCloudReceipt(receipt, userRef.current.uid).catch(() => {})
    }
    if (clearAfter) {
      setCart([])
      setCustomerName('')
      setCustomTotal(null)
    }
  }, [])

  const handleSaveBill = useCallback(() => {
    if (cart.length === 0) return
    const receipt = buildCurrentReceipt('Saved')
    commitReceipt(receipt, true)
    showToast(`Saved bill ${receipt.invoiceNumber}`, 'success')
  }, [cart.length, buildCurrentReceipt, commitReceipt, showToast])

  const handlePrintLan = useCallback(
    (receiptNode: HTMLElement | null) => {
      if (cart.length === 0) return
      void receiptNode
      if (roleRef.current === 'staff' && !permissionsRef.current.canDirectPrint) {
        const reqReceipt = buildCurrentReceipt('Pending Approval')
        commitReceipt(reqReceipt, true)
        showToast(
          `Sent ${reqReceipt.invoiceNumber} (${reqReceipt.salesman}) to Owner for approval!`,
          'success',
        )
        return
      }
      const draftReceipt = buildCurrentReceipt('Sent to Print')
      commitReceipt(draftReceipt, true)
      if (Capacitor.isNativePlatform()) {
        enqueuePrintJob(draftReceipt)
        showToast(`Saved & printing ${draftReceipt.invoiceNumber}...`, 'success')
      } else {
        printReceiptFromComputer(draftReceipt, settingsRef.current)
        showToast(`Saved & sent ${draftReceipt.invoiceNumber} to printer.`, 'success')
      }
    },
    [cart.length, buildCurrentReceipt, commitReceipt, enqueuePrintJob, showToast],
  )

  useEffect(() => {
    enqueuePrintJobRef.current = enqueuePrintJob
  }, [enqueuePrintJob])

  const pendingReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'Pending Approval'),
    [receipts],
  )

  const handleApproveAndPrint = useCallback(
    async (receipt: Receipt) => {
      const approvedReceipt: Receipt = { ...receipt, status: 'Approved' }
      setReceipts((prev) =>
        prev.map((r) => (r.id === receipt.id ? approvedReceipt : r)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateCloudReceiptStatus(receipt.id, 'Approved').catch(() => {})
      }

      if (settingsRef.current.approvalPrintTarget === 'staff-phone') {
        showToast(`Approved ${receipt.salesman}'s bill — staff phone will auto-print!`, 'success')
        return
      }

      if (Capacitor.isNativePlatform()) {
        enqueuePrintJob(approvedReceipt)
      } else {
        printReceiptFromComputer(approvedReceipt, settingsRef.current)
        showToast(`Approved & printing ${receipt.salesman}'s bill (${receipt.invoiceNumber})!`, 'success')
      }
    },
    [enqueuePrintJob, showToast],
  )

  const handleApproveOnly = useCallback(
    (receipt: Receipt) => {
      setReceipts((prev) =>
        prev.map((r) => (r.id === receipt.id ? { ...r, status: 'Approved' } : r)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateCloudReceiptStatus(receipt.id, 'Approved').catch(() => {})
      }
      showToast(`Approved ${receipt.salesman}'s bill (${receipt.invoiceNumber})`, 'success')
    },
    [showToast],
  )

  const handleRejectReceipt = useCallback(
    (receipt: Receipt) => {
      setReceipts((prev) =>
        prev.map((r) => (r.id === receipt.id ? { ...r, status: 'Rejected' } : r)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateCloudReceiptStatus(receipt.id, 'Rejected').catch(() => {})
      }
      showToast(`Rejected ${receipt.salesman}'s bill (${receipt.invoiceNumber})`, 'info')
    },
    [showToast],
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

  const handleReprint = useCallback(
    (receipt: Receipt) => {
      if (Capacitor.isNativePlatform()) {
        enqueuePrintJob(receipt)
      } else {
        printReceiptFromComputer(receipt, settingsRef.current)
        showToast(`Printing ${receipt.invoiceNumber} from computer printer.`, 'success')
      }
    },
    [enqueuePrintJob, showToast],
  )

  const handleReshare = useCallback(
    async (receipt: Receipt, node: HTMLElement | null) => {
      try {
        const res = await shareReceiptImage(node, receipt, settings)
        if (res.ok) {
          setReceipts((prev) =>
            prev.map((r) => (r.id === receipt.id ? { ...r, status: 'Shared' } : r)),
          )
          if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void updateCloudReceiptStatus(receipt.id, 'Shared').catch(() => {})
          }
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
      if (cloudRole === 'staff') {
        showToast('Only the Owner can delete receipts.', 'info')
        return
      }
      setReceipts((prev) => prev.filter((r) => r.id !== id))
      if (userRef.current && roleRef.current === 'owner') {
        void deleteCloudReceipt(id).catch(() => {})
      }
      showToast('Receipt removed from history.', 'info')
    },
    [cloudRole, showToast],
  )

  // Catalog Actions
  const handleSaveCatalogItem = useCallback(
    (item: CatalogItem) => {
      const exists = catalog.some((i) => i.id === item.id)
      if (exists && !canEditCatalog) {
        showToast('Owner has not allowed editing catalog items for this account.', 'info')
        return
      }
      if (!exists && !canAddCatalog) {
        showToast('Owner has not allowed adding catalog items for this account.', 'info')
        return
      }
      setCatalog((prev) => {
        const found = prev.some((i) => i.id === item.id)
        return found ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev]
      })
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        void upsertCloudItem(item, userRef.current.uid, exists).catch(() => {})
      }
      showToast(`Saved "${item.name}"`, 'success')
    },
    [catalog, canAddCatalog, canEditCatalog, showToast],
  )

  const handleBulkSaveCatalogItems = useCallback(
    (newItems: CatalogItem[]) => {
      if (!canAddCatalog) {
        showToast('Owner has not allowed adding catalog items for this account.', 'info')
        return
      }
      if (newItems.length === 0) return
      setCatalog((prev) => [...newItems, ...prev])
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        const uid = userRef.current.uid
        for (const item of newItems) {
          void upsertCloudItem(item, uid, false).catch(() => {})
        }
      }
      showToast(
        `Saved ${newItems.length} item${newItems.length > 1 ? 's' : ''} to Items Catalog!`,
        'success',
      )
    },
    [canAddCatalog, showToast],
  )

  const handleDeleteCatalogItem = useCallback(
    (id: string) => {
      if (!canDeleteCatalog) {
        showToast('Owner has not allowed deleting catalog items for this account.', 'info')
        return
      }
      setCatalog((prev) => prev.filter((i) => i.id !== id))
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        void deleteCloudItem(id).catch(() => {})
      }
      showToast('Item deleted from catalog.', 'info')
    },
    [canDeleteCatalog, showToast],
  )

  const handleTestPrint = useCallback(() => {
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
    enqueuePrintJob(dummyReceipt, { isTestPrint: true })
  }, [salesman, settings, enqueuePrintJob])

  const handleTestComputerPrint = useCallback(() => {
    const sampleReceipt: Receipt = {
      id: 'pc-test-print',
      invoiceNumber: 'PC-TEST',
      createdAt: Date.now(),
      customerName: 'Printer Test',
      salesman: salesman || settings.defaultSalesman,
      paymentMethod: 'Cash',
      items: [
        { id: 't1', name: 'Test Glass Set', price: 1500, qty: 1 },
        { id: 't2', name: 'Test Cup Set (No Price)', price: 0, qty: 1 },
      ],
      subtotal: 1500,
      discount: 0,
      total: 1500,
      status: 'Saved',
      paperWidthMm: settings.paper.widthMm,
      marginMm: settings.paper.marginMm,
    }
    printReceiptFromComputer(sampleReceipt, settingsRef.current)
    showToast('Sent test receipt to computer printer!', 'success')
  }, [salesman, settings, showToast])

  // Chai Slip Actions
  const handlePrintChaiSlip = useCallback(
    async (cups: number, note: string, slipNode: HTMLElement | null) => {
      const dateKey = getTodayDateKey()
      const todayCount = chaiSlips
        .filter((s) => s.dateKey === dateKey)
        .reduce((max, s) => Math.max(max, s.slipNumber), 0)
      const slip: ChaiSlipRecord = {
        id: generateId('chai'),
        slipNumber: todayCount + 1,
        dateKey,
        cups,
        note: note || undefined,
        createdAt: Date.now(),
      }
      setChaiSlips((prev) => {
        const next = [slip, ...prev]
        saveAllChaiSlips(next)
        return next
      })
      if (Capacitor.isNativePlatform()) {
        const raster = await buildRasterEscPosFromNode(slipNode, settingsRef.current)
        const bytes = raster || buildEscPosChaiSlip(slip, settingsRef.current)
        const res = await printRawBytesToLan(bytes, settingsRef.current)
        showToast(
          res.ok
            ? `Chai slip #${slip.slipNumber} (${cups} cup${cups > 1 ? 's' : ''}) printed!`
            : `Slip saved locally — printer error: ${res.message}`,
          res.ok ? 'success' : 'error',
        )
      } else {
        printChaiSlipFromComputer(slip, settingsRef.current)
        showToast(
          `Chai slip #${slip.slipNumber} (${cups} cup${cups > 1 ? 's' : ''}) sent to printer!`,
          'success',
        )
      }
    },
    [chaiSlips, showToast],
  )

  const handleDeleteChaiSlip = useCallback((id: string) => {
    setChaiSlips((prev) => {
      const next = prev.filter((s) => s.id !== id)
      saveAllChaiSlips(next)
      return next
    })
  }, [])

  const handleResetTodayChai = useCallback(() => {
    const todayKey = getTodayDateKey()
    setChaiSlips((prev) => {
      const next = prev.filter((s) => s.dateKey !== todayKey)
      saveAllChaiSlips(next)
      return next
    })
    showToast("Today's chai tally cleared.", 'info')
  }, [showToast])

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#1C211E]">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Top App Header */}
      <header className="sticky top-0 z-30 border-b border-[#E8E4DA] bg-[#F6F4EE]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 lg:h-16 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={settings.originalLogoUrl}
              alt="Hanan Crockery Centre"
              className="h-10 w-10 shrink-0 rounded-xl border border-[#E5E2D9] bg-white object-contain p-0.5 shadow-2xs"
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold leading-tight tracking-tight text-[#1C211E] sm:text-[15px]">
                {settings.shortName}
              </h1>
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#5A625D]">
                <span className="truncate font-mono">{nextInvoiceNumber}</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
                    isCloudMember
                      ? 'text-[#146356]'
                      : cloudRole === 'pending'
                        ? 'text-amber-700'
                        : 'text-[#5A625D]'
                  }`}
                >
                  {isCloudMember ? (
                    <>
                      <Cloud className="h-2.5 w-2.5" />
                      {isOwnerCloud ? 'Synced (Owner)' : 'Synced (Staff)'}
                    </>
                  ) : cloudRole === 'pending' ? (
                    <>
                      <CloudOff className="h-2.5 w-2.5" />
                      Pending
                    </>
                  ) : (
                    <>
                      <CloudOff className="h-2.5 w-2.5" />
                      Offline
                    </>
                  )}
                </button>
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
                  className={`relative flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition ${
                    active
                      ? 'bg-[#FBEAD6] text-[#8E5615] shadow-2xs ring-1 ring-[#ECCDA5]'
                      : 'text-[#4C5550] hover:bg-white/70 hover:text-[#1C211E]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  {id === 'register' && totalCartPcs > 0 && (
                    <span className="tabular-nums ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#146356] px-1.5 text-[10px] font-extrabold text-white">
                      {totalCartPcs}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChaiOpen(true)}
              aria-label="Open chai slip printer"
              title="Chai Slip (چائے کی پرچی)"
              className="flex h-9 items-center gap-1 rounded-xl border border-[#ECCDA5] bg-[#FBEAD6] px-2.5 text-[11px] font-bold text-[#8E5615] transition hover:bg-[#F5DDC0] active:scale-95"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Chai</span>
            </button>

            {isOwnerCloud && (
              <button
                type="button"
                onClick={() => setApprovalsOpen(true)}
                aria-label="Open owner bill approvals"
                className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                  pendingReceipts.length > 0
                    ? 'animate-pulse border-amber-400 bg-amber-500 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Approve</span>
                {pendingReceipts.length > 0 && (
                  <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-amber-700">
                    {pendingReceipts.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCheckPrinterStatus(false)}
              aria-label="Check LAN printer availability"
              title={`${settings.printer.ip}:${settings.printer.port}`}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold transition active:scale-95 ${
                printerStatus.state === 'online'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : printerStatus.state === 'offline'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : printerStatus.state === 'checking'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  printerStatus.state === 'online'
                    ? 'bg-emerald-500'
                    : printerStatus.state === 'offline'
                      ? 'bg-rose-500'
                      : printerStatus.state === 'checking'
                        ? 'animate-pulse bg-amber-500'
                        : 'bg-slate-400'
                }`}
              />
              <span className="hidden sm:inline">
                {printerStatus.state === 'online'
                  ? 'Online'
                  : printerStatus.state === 'offline'
                    ? 'Offline'
                    : printerStatus.state === 'checking'
                      ? 'Checking'
                      : 'Printer'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              aria-label="Open print queue"
              className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                activeQueueCount > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Queue</span>
              {printJobs.length > 0 && (
                <span
                  className={`tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ${
                    activeQueueCount > 0 ? 'bg-amber-600' : 'bg-slate-500'
                  }`}
                >
                  {activeQueueCount > 0 ? activeQueueCount : printJobs.length}
                </span>
              )}
            </button>
          </div>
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
            customerName={customerName}
            paymentMethod={paymentMethod}
            salesman={salesman}
            isSalesmanLocked={isSalesmanLocked}
            customTotal={customTotal}
            invoiceNumber={nextInvoiceNumber}
            heldBills={heldBills}
            requiresApproval={staffNeedsApproval}
            settings={settings}
            onAddCatalogItem={handleAddCatalogItem}
            onAddCartItems={handleAddCartItems}
            canSaveToCatalog={canAddCatalog}
            canShare={canShareBill}
            onQuickAddItem={handleQuickAddItem}
            onUpdateCartItem={handleUpdateCartItem}
            onRemoveCartItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onChangeCustomerName={setCustomerName}
            onChangePaymentMethod={setPaymentMethod}
            onChangeSalesman={setSalesman}
            onChangeCustomTotal={setCustomTotal}
            onHoldBill={handleHoldBill}
            onResumeHeldBill={handleResumeHeldBill}
            onDeleteHeldBill={handleDeleteHeldBill}
            onSaveBill={handleSaveBill}
            onPrintLan={handlePrintLan}
            onShareReceipt={handleShareReceipt}
          />
        ) : activeTab === 'items' ? (
          <ItemsTab
            catalog={catalog}
            canAdd={canAddCatalog}
            canEdit={canEditCatalog}
            canDelete={canDeleteCatalog}
            onSaveItem={handleSaveCatalogItem}
            onBulkSaveItems={handleBulkSaveCatalogItems}
            onDeleteItem={handleDeleteCatalogItem}
            onQuickAddToCart={handleAddCatalogItem}
          />
        ) : activeTab === 'receipts' ? (
          <ReceiptsTab
            receipts={receipts}
            settings={settings}
            isCloudSynced={isCloudMember}
            pendingApprovalCount={pendingReceipts.length}
            onOpenApprovals={isOwnerCloud ? () => setApprovalsOpen(true) : undefined}
            onReprint={handleReprint}
            onReshare={handleReshare}
            onDeleteReceipt={cloudRole === 'staff' ? undefined : handleDeleteReceipt}
          />
        ) : (
          <SettingsTab
            settings={settings}
            isDithering={isDithering}
            printerStatus={printerStatus}
            onCheckPrinterStatus={() => void handleCheckPrinterStatus(false)}
            user={user}
            cloudRole={cloudRole}
            assignedSalesman={assignedSalesman}
            canEditSettings={canEditSettings}
            staffInvites={staffInvites}
            needsExternalBrowser={needsExternalBrowser}
            isSyncingSeed={isSyncingSeed}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncSeedToCloud={handleSyncSeedToCloud}
            onAddStaffInvite={handleAddStaffInvite}
            onToggleStaffInvite={handleToggleStaffInvite}
            onUpdateStaffPermissions={handleUpdateStaffPermissions}
            onDeleteStaffInvite={handleDeleteStaffInvite}
            onUpdateSettings={handleUpdateSettings}
            onTestPrint={handleTestPrint}
            onTestComputerPrint={handleTestComputerPrint}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom 4-Tab Navigation */}
      <nav
        aria-label="Bottom tab navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E8E4DA] bg-white/98 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="mx-auto grid h-[66px] max-w-lg grid-cols-4 items-center px-2">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                  active ? 'text-[#A0641B]' : 'text-[#4C5550] hover:text-[#1C211E]'
                }`}
              >
                <div
                  className={`relative flex h-8 w-14 items-center justify-center rounded-full transition ${
                    active ? 'bg-[#FBEAD6]' : ''
                  }`}
                >
                  <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.4 : 1.9} />
                  {id === 'register' && totalCartPcs > 0 && (
                    <span className="tabular-nums absolute -top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#146356] px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                      {totalCartPcs}
                    </span>
                  )}
                  {id === 'receipts' && isOwnerCloud && pendingReceipts.length > 0 && (
                    <span className="tabular-nums absolute -top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-600 px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                      {pendingReceipts.length}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* INSTANT OWNER LOGIN APPROVAL POPUP */}
      {activeLoginRequest && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New staff login request"
            className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    New Login Request
                  </h3>
                  <p className="text-xs text-slate-500">
                    Is staff member ko approve karna hai?
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleRejectLoginRequest()}
                aria-label="Reject request"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-bold text-slate-900">
                {activeLoginRequest.displayName}
              </div>
              <div className="text-xs text-slate-600">{activeLoginRequest.email}</div>
            </div>

            <div className="mt-3.5 space-y-2">
              <label
                htmlFor="popup-salesman-name"
                className="block text-xs font-bold text-slate-700"
              >
                Assigned Salesman Name
              </label>
              <input
                id="popup-salesman-name"
                type="text"
                list="popup-salesmen-list"
                value={reqSalesmanName}
                onChange={(e) => setReqSalesmanName(e.target.value)}
                placeholder="e.g. Moeez, Ramzan..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
              />
              <datalist id="popup-salesmen-list">
                {settings.salesmen.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="mt-3.5">
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Permissions (tap to allow / block)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOGIN_PERM_META.map(({ key, label }) => {
                  const on = reqPerms[key]
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setReqPerms((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                        on
                          ? 'bg-[#146356] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {on ? '✓ ' : '+ '}
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleRejectLoginRequest()}
                className="h-11 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => void handleApproveLoginRequest()}
                className="h-11 rounded-2xl bg-[#146356] text-sm font-bold text-white shadow-sm transition hover:bg-[#0F4E44]"
              >
                Approve Staff
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Print Queue Modal */}
      <PrintQueueModal
        open={queueOpen}
        jobs={printJobs}
        onClose={() => setQueueOpen(false)}
        onCancelJob={handleCancelPrintJob}
        onCancelAllQueued={handleCancelAllQueued}
        onRetryJob={handleRetryPrintJob}
        onClearFinished={handleClearFinishedJobs}
      />

      {/* Owner Bill Approvals Console */}
      <ApprovalsModal
        open={approvalsOpen}
        pendingReceipts={pendingReceipts}
        settings={settings}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onClose={() => setApprovalsOpen(false)}
        onApproveAndPrint={(r) => void handleApproveAndPrint(r)}
        onApproveOnly={handleApproveOnly}
        onReject={handleRejectReceipt}
        onPreview={(r) => setApprovalPreviewReceipt(r)}
      />

      {/* Chai Slip Printer Modal */}
      <ChaiSlipModal
        open={chaiOpen}
        slips={chaiSlips}
        settings={settings}
        onClose={() => setChaiOpen(false)}
        onPrintChaiSlip={(cups, note, node) => void handlePrintChaiSlip(cups, note, node)}
        onDeleteSlip={handleDeleteChaiSlip}
        onResetToday={handleResetTodayChai}
      />

      {/* Thermal Receipt Preview triggered from Approvals */}
      <ReceiptPreviewModal
        receipt={approvalPreviewReceipt}
        settings={settings}
        onClose={() => setApprovalPreviewReceipt(null)}
        onReprint={(r) => {
          if (Capacitor.isNativePlatform()) {
            handleReprint(r)
          } else {
            printReceiptFromComputer(r, settings)
          }
        }}
        onReshare={handleReshare}
        onDelete={isOwnerCloud ? handleDeleteReceipt : undefined}
      />

      {/* Hidden ThermalReceipt for raster printing */}
      {rasterReceipt && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            backgroundColor: '#ffffff',
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <ThermalReceipt
            ref={rasterNodeRef}
            receipt={rasterReceipt}
            settings={settings}
            forPrint
          />
        </div>
      )}
    </div>
  )
}

export default App
