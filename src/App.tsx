import { Capacitor } from '@capacitor/core'
import { onAuthStateChanged, type User } from 'firebase/auth'
import type { Unsubscribe } from 'firebase/firestore'
import {
  Cloud,
  Coffee,
  Download,
  LogOut,
  Menu,
  Package,
  Printer,
  ReceiptText,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AuthGate } from './components/AuthGate'
import { Sidebar } from './components/Sidebar'
import { AccessRequestsModal } from './components/modals/AccessRequestsModal'
import { ApprovalsModal } from './components/modals/ApprovalsModal'
import { ChaiSlipModal } from './components/modals/ChaiSlipModal'
import { CloseDayModal } from './components/modals/CloseDayModal'
import type { OutsideItemPayload } from './components/modals/OutsideItemModal'
import { OwnerPinModal, type VerifiedOwner } from './components/modals/OwnerPinModal'
import { PinLockModal } from './components/modals/PinLockModal'
import { PrintQueueModal } from './components/modals/PrintQueueModal'
import { EditReceiptModal } from './components/modals/EditReceiptModal'
import { QuickExpenseModal } from './components/modals/QuickExpenseModal'
import { ReceiptPreviewModal } from './components/modals/ReceiptPreviewModal'
import { ThermalReceipt } from './components/ThermalReceipt'
import { Toast, type ToastMessage } from './components/Toast'
import {
  FULL_OWNER_PERMISSIONS,
  clearCachedShopRole,
  createCloudReceipt,
  deleteAccessRequest,
  deleteCloudAttendanceRecord,
  deleteCloudChaiSlip,
  deleteCloudItem,
  deleteCloudReceipt,
  deleteCloudStaffKhataEntry,
  deleteCloudHeldBill,
  deleteStaffInvite,
  normalizeStaffPermissions,
  readCachedShopRole,
  resolveUserShopRole,
  restoreCloudReceipt,
  restoreCloudScrapIntake,
  saveCloudShopConfig,
  saveCloudShopLogo,
  saveCloudScrapCategory,
  saveCloudScrapIntake,
  saveCloudScrapSale,
  saveCloudStaffMember,
  saveCloudAttendanceRecord,
  saveCloudChaiSlip,
  saveCloudStaffKhataEntry,
  saveCloudDarazEntry,
  saveCloudAccountEntry,
  saveCloudCommitteeEntry,
  saveCloudDayLock,
  saveCloudMaalTrip,
  saveCloudSupplier,
  deleteCloudSupplier,
  saveCloudPurchaseGrn,
  saveAttendanceConfig,
  saveCloudOwnersConfig,
  saveStaffInvite,
  settleCloudReceiptBalance,
  softDeleteCloudReceipt,
  softDeleteCloudScrapIntake,
  subscribeAccessRequests,
  subscribeAttendanceConfig,
  subscribeChaiSlips,
  subscribeCloudShopLogo,
  subscribeHeldBills,
  subscribeItems,
  subscribeMyStaffInvite,
  subscribeReceipts,
  subscribeShopConfig,
  subscribeStaffInvites,
  syncLocalItemsAndConfigToCloud,
  toggleStaffInviteActive,
  updateCloudReceiptStatus,
  updateStaffInvitePermissions,
  upsertAccessRequest,
  upsertCloudHeldBill,
  upsertCloudItem,
  upsertUserProfiles,
} from './lib/cloudSync'
import {
  buildEscPosChaiSlip,
  getQuickSlipMeta,
  getTodayDateKey,
  loadAllChaiSlips,
  printChaiSlipFromComputer,
  saveAllChaiSlips,
  type ChaiSlipRecord,
  type QuickSlipItemType,
} from './lib/chaiSlip'
import { ditherImageToMonochrome } from './lib/dithering'
import { checkLanPrinterStatus, printRawBytesToLan, printViaLanOrFallback } from './lib/escpos'
import { buildRasterEscPosFromNode } from './lib/escposRaster'
import {
  auth,
  createStaffCredentialAccount,
  db,
  reconnectFirestoreNetwork,
  signInWithGooglePopup,
  signInWithStaffCredentials,
  signOutFirebase,
} from './lib/firebase'
import { parseLoginIdentifier } from './lib/staffCredentials'
import {
  calculateUparGallaExpected,
  getAccountBalances,
  getDarazRunningBalance,
  mergeLegacySalesmenIntoRoster,
} from './lib/financeHelpers'
import {
  formatInvoiceNumber,
  generateId,
  getPktDateKey,
  startOfPktDay,
  validateUdhaarCustomer,
} from './lib/format'
import {
  calcProfitCommission,
  calcTargetBonus,
  exportCsvExcel,
  loadAllModulesData,
  saveAccountEntries,
  saveActivityLogs,
  saveAttendanceRecords,
  saveCommitteeEntries,
  saveComplaints,
  saveCustomerKhata,
  saveDadaAbuEntries,
  saveDadaAbuSettlements,
  saveDailyExpenses,
  saveDarazEntries,
  saveDayLocks,
  saveGallaRecords,
  saveMaalTrips,
  saveOutsideEntries,
  saveOwnersConfig,
  saveScrapCategories,
  saveScrapIntakes,
  saveScrapSales,
  saveStaffKhataEntries,
  saveStaffRoster,
  saveStockMovements,
  saveStockTransfers,
  triggerFileDownload,
} from './lib/modulesStore'
import {
  clearSavedFolder,
  inspectSavedFolder,
  pickAndSavePcFolder,
  reconnectSavedFolder,
  writeSilentBackupToFolder,
  type FolderLinkStatus,
} from './lib/pcFolderBackup'
import { deleteLocalItemPhoto } from './lib/photoStore'
import { playApprovalChime, printReceiptFromComputer } from './lib/printWindow'
import { shareReceiptImage } from './lib/receiptExport'
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './lib/seedData'
import { DEFAULT_SCRAP_CATEGORIES } from './lib/scrapHelpers'
import {
  loadAllData,
  saveDraft,
  saveHeldBills,
  saveItems,
  saveReceipts,
  saveSettings,
} from './lib/storage'
import { buildNightlyWhatsAppText, openNightlyWhatsApp } from './lib/whatsappSummary'
import { collection, deleteDoc, doc, getDocs, onSnapshot, setDoc, updateDoc } from 'firebase/firestore'
import { UpdateBanner } from './components/UpdateBanner'
import { GoLiveResetModal, type GoLiveResetOptions } from './components/modals/GoLiveResetModal'
import { AccountsTab } from './tabs/AccountsTab'
import { ActivityLogTab } from './tabs/ActivityLogTab'
import { ComplaintsTab } from './tabs/ComplaintsTab'
import { CustomerKhataTab } from './tabs/CustomerKhataTab'
import { DadaAbuTab } from './tabs/DadaAbuTab'
import { DashboardTab } from './tabs/DashboardTab'
import { ReportsTab } from './tabs/ReportsTab'
import { ExpensesTab } from './tabs/ExpensesTab'
import { GallaTab } from './tabs/GallaTab'
import { ItemsTab } from './tabs/ItemsTab'
import { MaalTripsTab } from './tabs/MaalTripsTab'
import { OutsideKhataTab } from './tabs/OutsideKhataTab'
import { PurchasesTab } from './tabs/PurchasesTab'
import { ReceiptsTab } from './tabs/ReceiptsTab'
import { RegisterTab, type StaffHistoryDay } from './tabs/RegisterTab'
import { ScrapTab } from './tabs/ScrapTab'
import { SettingsTab } from './tabs/SettingsTab'
import { StaffAttendanceTab } from './tabs/StaffAttendanceTab'
import { StaffKhataTab } from './tabs/StaffKhataTab'
import { TransfersTab } from './tabs/TransfersTab'
import { TrashTab } from './tabs/TrashTab'
import { verifyPinAgainstOwners } from './lib/ownerAuth'
import type {
  AccessRequest,
  AccountChannel,
  AccountEntry,
  ActivityLogEntry,
  AttendanceConfig,
  AttendanceRecord,
  CartItem,
  CatalogItem,
  CloudRole,
  CommitteeEntry,
  Complaint,
  ComplaintStatus,
  CustomerKhataEntry,
  DadaAbuEntry,
  DadaAbuWeekSettlement,
  DailyExpense,
  DarazEntry,
  DayLockRecord,
  ExpenseCategory,
  GallaRecord,
  HeldBill,
  MaalTrip,
  MaalTripCashFlow,
  MoneySource,
  OutsideEntry,
  OwnerAccount,
  PaymentEntry,
  PaymentMethod,
  PrinterStatus,
  PrintJob,
  ProductCategory,
  PurchaseGrn,
  Receipt,
  ReceiptStatus,
  ScrapCategory,
  ScrapDealerSale,
  ScrapIntakeRecord,
  ScrapLineItem,
  ShopSettings,
  StaffInvite,
  StaffKhataEntry,
  StaffMember,
  StaffPermissions,
  StockLocationId,
  StockMovement,
  StockTransfer,
  Supplier,
  TabId,
} from './types'

const TABS: { id: TabId; label: string; icon: typeof ShoppingCart }[] = [
  { id: 'register', label: 'POS', icon: ShoppingCart },
  { id: 'items', label: 'Items', icon: Package },
  { id: 'receipts', label: 'Receipts', icon: ReceiptText },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function App() {
  const [hydrated, setHydrated] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('register')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [pinUnlocked, setPinUnlocked] = useState(true)
  const [pinModalOpen, setPinModalOpen] = useState(false)
  const [pendingPinTab, setPendingPinTab] = useState<'dashboard' | 'reports' | null>(null)

  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [heldBills, setHeldBills] = useState<HeldBill[]>([])
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS)

  // v3.0.0 Business Modules State
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([])
  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>([])
  const [outsideEntries, setOutsideEntries] = useState<OutsideEntry[]>([])
  const [dadaAbuEntries, setDadaAbuEntries] = useState<DadaAbuEntry[]>([])
  const [dadaAbuSettlements, setDadaAbuSettlements] = useState<DadaAbuWeekSettlement[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [dailyExpenses, setDailyExpenses] = useState<DailyExpense[]>([])
  const [gallaRecords, setGallaRecords] = useState<GallaRecord[]>([])
  const [customerKhata, setCustomerKhata] = useState<CustomerKhataEntry[]>([])
  // Phase 1-3 state
  const [staffRoster, setStaffRoster] = useState<StaffMember[]>([])
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [attendanceConfig, setAttendanceConfig] = useState<AttendanceConfig | null>(() => {
    try {
      const raw = localStorage.getItem('hanan_pos_attendance_cfg')
      return raw ? (JSON.parse(raw) as AttendanceConfig) : null
    } catch {
      return null
    }
  })
  const [staffKhataEntries, setStaffKhataEntries] = useState<StaffKhataEntry[]>([])
  const [darazEntries, setDarazEntries] = useState<DarazEntry[]>([])
  const [accountEntries, setAccountEntries] = useState<AccountEntry[]>([])
  const [committeeEntries, setCommitteeEntries] = useState<CommitteeEntry[]>([])
  const [ownersConfig, setOwnersConfig] = useState<OwnerAccount[]>([])
  const [dayLocks, setDayLocks] = useState<DayLockRecord[]>([])
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([])
  const [scrapCategories, setScrapCategories] = useState<ScrapCategory[]>(DEFAULT_SCRAP_CATEGORIES)
  const [scrapIntakes, setScrapIntakes] = useState<ScrapIntakeRecord[]>([])
  const [scrapSales, setScrapSales] = useState<ScrapDealerSale[]>([])
  const [maalTrips, setMaalTrips] = useState<MaalTrip[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    try {
      const raw = localStorage.getItem('hanan_suppliers_v1')
      return raw ? (JSON.parse(raw) as Supplier[]) : []
    } catch {
      return []
    }
  })
  const [purchaseGrns, setPurchaseGrns] = useState<PurchaseGrn[]>(() => {
    try {
      const raw = localStorage.getItem('hanan_purchase_grns_v1')
      return raw ? (JSON.parse(raw) as PurchaseGrn[]) : []
    } catch {
      return []
    }
  })
  const [closeDayOpen, setCloseDayOpen] = useState(false)
  const [goLiveResetOpen, setGoLiveResetOpen] = useState(false)
  const [scrapLinkTripId, setScrapLinkTripId] = useState<string | null>(null)
  const [ownerPinPrompt, setOwnerPinPrompt] = useState<{
    title: string
    subtitle?: string
    onConfirm: (owner: VerifiedOwner) => void
  } | null>(null)
  const catalogRef = useRef<CatalogItem[]>([])
  const complaintsRef = useRef<Complaint[]>([])
  const customerKhataRef = useRef<CustomerKhataEntry[]>([])
  const reconciledScrapIdsRef = useRef<Set<string>>(new Set())
  const scrapCloudReadyRef = useRef(false)
  const attendanceCloudReadyRef = useRef(false)
  const staffCloudReadyRef = useRef(false)
  const deletedStaffIdsRef = useRef<Set<string>>(
    (() => {
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('hanan_deleted_staff_ids_v1') : null
        const parsed = raw ? JSON.parse(raw) : []
        return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [])
      } catch {
        return new Set<string>()
      }
    })(),
  )
  const persistDeletedStaffIds = useCallback(() => {
    try {
      localStorage.setItem(
        'hanan_deleted_staff_ids_v1',
        JSON.stringify(Array.from(deletedStaffIdsRef.current)),
      )
    } catch {
      // ignore storage quota
    }
  }, [])
  const didOwnerBackfillRef = useRef(false)
  const syncBusyRef = useRef(false)
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'syncing' | 'synced' | 'offline'>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
  )

  // Firebase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null)
  const [cloudRole, setCloudRole] = useState<CloudRole>('signed-out')
  const [staffPermissions, setStaffPermissions] = useState<StaffPermissions>(FULL_OWNER_PERMISSIONS)
  const permissionsRef = useRef<StaffPermissions>(FULL_OWNER_PERMISSIONS)
  const [assignedSalesman, setAssignedSalesman] = useState<string | undefined>(undefined)
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([])
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([])
  const [authRefreshTick, setAuthRefreshTick] = useState(0)
  const [needsExternalBrowser, setNeedsExternalBrowser] = useState(false)
  const [isSyncingSeed, setIsSyncingSeed] = useState(false)

  // Current active bill (draft)
  const [cart, setCart] = useState<CartItem[]>([])
  const [customerName, setCustomerName] = useState<string>('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash')
  const [transferChannel, setTransferChannel] = useState<AccountChannel>('bank')
  const [salesman, setSalesman] = useState<string>(DEFAULT_SETTINGS.defaultSalesman)
  const [customTotal, setCustomTotal] = useState<number | null>(null)
  const [advancePaid, setAdvancePaid] = useState<number | null>(null)
  const [isUdhaar, setIsUdhaar] = useState(false)
  const [isSplitPayment, setIsSplitPayment] = useState(false)
  const [splitCash, setSplitCash] = useState<number>(0)
  const [splitOnline, setSplitOnline] = useState<number>(0)
  const [customerPhone, setCustomerPhone] = useState('')
  const [billScrapItems, setBillScrapItems] = useState<ScrapLineItem[]>([])
  const [cashRefundSource, setCashRefundSource] = useState<MoneySource>('upar_galla')

  // Print Queue (centralized view + Cancel support)
  const [printJobs, setPrintJobs] = useState<PrintJob[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const [approvalsOpen, setApprovalsOpen] = useState(false)
  const [accessRequestsOpen, setAccessRequestsOpen] = useState(false)
  const [chaiOpen, setChaiOpen] = useState(false)
  const [chaiSlips, setChaiSlips] = useState<ChaiSlipRecord[]>(() => loadAllChaiSlips())
  const [rasterReceipt, setRasterReceipt] = useState<Receipt | null>(null)
  const rasterNodeRef = useRef<HTMLDivElement | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [approvalPreviewReceipt, setApprovalPreviewReceipt] = useState<Receipt | null>(null)
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null)
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false)
  const [quickExpenseCategory, setQuickExpenseCategory] = useState<ExpenseCategory>('Chai')
  const [registerFocusTick, setRegisterFocusTick] = useState(0)
  const [printerStatus, setPrinterStatus] = useState<PrinterStatus>({
    state: Capacitor.isNativePlatform() ? 'checking' : 'web-only',
  })
  const processingRef = useRef(false)
  const knownPendingIdsRef = useRef<Set<string>>(new Set())
  const knownRequestUidsRef = useRef<Set<string>>(new Set())
  const autoPrintedIdsRef = useRef<Set<string>>(new Set())
  const soundEnabledRef = useRef(true)
  const enqueuePrintJobRef = useRef<((receipt: Receipt, options?: { isTestPrint?: boolean }) => void) | null>(null)
  const printJobsRef = useRef<PrintJob[]>([])
  const settingsRef = useRef<ShopSettings>(DEFAULT_SETTINGS)
  const userRef = useRef<User | null>(null)
  const roleRef = useRef<CloudRole>('signed-out')
  const configPushTimerRef = useRef<number | null>(null)

  const [isDithering, setIsDithering] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  // Installable PWA state
  interface BeforeInstallPromptEvt extends Event {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  }
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvt | null>(null)
  const [isPwaInstalled, setIsPwaInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    )
  })

  // Hybrid PC Folder Silent Auto-Save state (File System Access API)
  const [folderStatus, setFolderStatus] = useState<FolderLinkStatus>('unsupported')
  const [folderName, setFolderName] = useState<string | null>(null)
  const [lastAutoSaveAt, setLastAutoSaveAt] = useState<number | null>(null)
  const [isAutoSavingFolder, setIsAutoSavingFolder] = useState(false)
  const folderHandleRef = useRef<FileSystemDirectoryHandle | null>(null)
  const folderSaveTimerRef = useRef<number | null>(null)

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

  // Listen for PWA beforeinstallprompt & appinstalled
  useEffect(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredInstallPrompt(e as BeforeInstallPromptEvt)
    }
    const onInstalled = () => {
      setIsPwaInstalled(true)
      setDeferredInstallPrompt(null)
      showToast('Hanan POS installed as standalone app!', 'success')
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [showToast])

  // Inspect saved PC backup folder handle on startup
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return
    void inspectSavedFolder().then((res) => {
      setFolderStatus(res.status)
      setFolderName(res.folderName)
      folderHandleRef.current = res.handle
    })
  }, [])

  const isCloudMember = cloudRole === 'owner' || cloudRole === 'staff'
  const isOwnerCloud = cloudRole === 'owner'
  const isStaff = cloudRole === 'staff'
  const canManageProducts =
    isOwnerCloud ||
    staffPermissions.canManageProducts ||
    staffPermissions.canAddItems ||
    staffPermissions.canEditItems ||
    staffPermissions.canDeleteItems
  const canAddCatalog = isOwnerCloud || staffPermissions.canManageProducts || staffPermissions.canAddItems
  const canEditCatalog = isOwnerCloud || staffPermissions.canManageProducts || staffPermissions.canEditItems
  const canDeleteCatalog = isOwnerCloud || staffPermissions.canManageProducts || staffPermissions.canDeleteItems
  const canShareBill = cloudRole !== 'staff' || staffPermissions.canShareReceipts
  const canEditSettings = cloudRole !== 'staff' || staffPermissions.canEditSettings
  const canPrintChaiSlip = isOwnerCloud || (isStaff && staffPermissions.canPrintChaiSlip)
  const canAccessComplaints = isOwnerCloud || (isStaff && staffPermissions.canAccessComplaints)
  const canAccessTransfers = isOwnerCloud || (isStaff && staffPermissions.canAccessTransfers)
  const canAccessDadaAbu = isOwnerCloud || (isStaff && staffPermissions.canAccessDadaAbu)
  const canViewOwnKhata = isOwnerCloud || (isStaff && Boolean(staffPermissions.canViewOwnKhata))
  const canMarkAttendance = isOwnerCloud || (isStaff && Boolean(staffPermissions.canMarkAttendance))
  const isAttendanceOnlyStaff = isStaff && Boolean(staffPermissions.canMarkAttendance)
  const [selectedKhataStaffId, setSelectedKhataStaffId] = useState<string | null>(null)
  const staffNeedsApproval = cloudRole === 'staff' && !staffPermissions.canDirectPrint
  void canManageProducts

  // STRICT AUTH GATE: Only hydrate offline shop data AFTER verified Active login!
  useEffect(() => {
    if (!isCloudMember) {
      setHydrated(false)
      return
    }
    let active = true
    Promise.all([loadAllData(), loadAllModulesData()]).then(([data, mod]) => {
      if (!active) return
      setCatalog(data.items)
      setReceipts(data.receipts)
      setHeldBills(data.heldBills || [])
      setSettings(data.settings)
      setStockMovements(mod.stockMovements)
      setStockTransfers(mod.stockTransfers)
      setOutsideEntries(mod.outsideEntries)
      setDadaAbuEntries(mod.dadaAbuEntries)
      setDadaAbuSettlements(mod.dadaAbuSettlements)
      setComplaints(mod.complaints)
      setDailyExpenses(mod.dailyExpenses)
      setGallaRecords(mod.gallaRecords)
      setCustomerKhata(mod.customerKhata)
      setStaffRoster(
        mergeLegacySalesmenIntoRoster(
          mod.staffRoster.filter((s) => !deletedStaffIdsRef.current.has(s.id)),
          data.settings.salesmen || [],
        ).filter((s) => !deletedStaffIdsRef.current.has(s.id)),
      )
      setAttendanceRecords(mod.attendanceRecords)
      setStaffKhataEntries(mod.staffKhataEntries)
      setDarazEntries(mod.darazEntries)
      setAccountEntries(mod.accountEntries)
      setCommitteeEntries(mod.committeeEntries)
      setOwnersConfig(mod.ownersConfig)
      setDayLocks(mod.dayLocks)
      setActivityLogs(mod.activityLogs)
      setScrapCategories(mod.scrapCategories)
      setScrapIntakes(mod.scrapIntakes)
      setScrapSales(mod.scrapSales)
      setMaalTrips(mod.maalTrips)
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
  }, [isCloudMember])

  // Firebase Auth & scoped Firestore real-time listeners (ZERO shop reads until Active!)
  useEffect(() => {
    let unsubs: Unsubscribe[] = []
    const cleanupSubs = () => {
      for (const u of unsubs) u()
      unsubs = []
    }

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      cleanupSubs()
      setUser(currentUser)
      userRef.current = currentUser
      if (!currentUser) {
        roleRef.current = 'signed-out'
        setCloudRole('signed-out')
        setStaffPermissions(FULL_OWNER_PERMISSIONS)
        permissionsRef.current = FULL_OWNER_PERMISSIONS
        setAssignedSalesman(undefined)
        setStaffInvites([])
        setAccessRequests([])
        setCatalog([])
        setReceipts([])
        setHeldBills([])
        setPinUnlocked(false)
        setAuthReady(true)
        return
      }

      const normalizedEmail = (currentUser.email || '').trim().toLowerCase()
      const cachedRole = normalizedEmail
        ? readCachedShopRole(currentUser.uid, normalizedEmail)
        : null

      // Instant 0ms boot for returning verified users (Owner or Active Staff) even on slow Wi-Fi!
      let resolved: { role: CloudRole; salesmanName?: string; permissions: StaffPermissions }
      if (cachedRole) {
        resolved = {
          role: cachedRole.role,
          salesmanName: cachedRole.salesmanName,
          permissions: cachedRole.permissions,
        }
        roleRef.current = resolved.role
        setCloudRole(resolved.role)
        setStaffPermissions(resolved.permissions)
        permissionsRef.current = resolved.permissions
        setAssignedSalesman(resolved.salesmanName)
        if (resolved.role === 'owner') setPinUnlocked(true)
        setAuthReady(true)

        // Silent background verification — immediately locks/updates if Owner revoked or changed permissions
        void resolveUserShopRole(currentUser).then((fresh) => {
          if (userRef.current?.uid !== currentUser.uid) return
          const prevAtt = Boolean(permissionsRef.current.canMarkAttendance)
          const nextAtt = Boolean(fresh.permissions.canMarkAttendance)
          if (fresh.role !== resolved.role) {
            if (fresh.role !== 'owner' && fresh.role !== 'staff') {
              setCatalog([])
              setReceipts([])
              setHeldBills([])
              setPinUnlocked(false)
            } else if (fresh.role === 'owner') {
              setPinUnlocked(true)
            }
            setCloudRole(fresh.role)
            setStaffPermissions(fresh.permissions)
            permissionsRef.current = fresh.permissions
            setAssignedSalesman(fresh.salesmanName)
            setAuthRefreshTick((t) => t + 1)
          } else {
            setStaffPermissions(fresh.permissions)
            permissionsRef.current = fresh.permissions
            if (fresh.salesmanName !== resolved.salesmanName) {
              setAssignedSalesman(fresh.salesmanName)
            }
            if (prevAtt !== nextAtt) {
              setAuthRefreshTick((t) => t + 1)
            }
          }
        })
      } else {
        resolved = await resolveUserShopRole(currentUser)
        setCloudRole(resolved.role)
        setStaffPermissions(resolved.permissions)
        permissionsRef.current = resolved.permissions
        setAssignedSalesman(resolved.salesmanName)
        if (resolved.role === 'owner') setPinUnlocked(true)
        setAuthReady(true)
      }

      if (resolved.role !== 'owner' && resolved.role !== 'staff') {
        // Clear any in-memory shop data immediately
        setCatalog([])
        setReceipts([])
        setHeldBills([])
        setPinUnlocked(false)
        if (resolved.role === 'pending') {
          void upsertAccessRequest(currentUser).catch(() => {})
        }
        if (currentUser.email) {
          unsubs.push(
            subscribeMyStaffInvite(currentUser.email, (invite) => {
              if (invite && invite.active === true) {
                showToast(`Approved by Owner as ${invite.salesmanName}!`, 'success')
                setAuthRefreshTick((t) => t + 1)
              }
            }),
          )
        }
        return
      }

      const ownerFlag = resolved.role === 'owner'
      const isAttBoy = !ownerFlag && Boolean(resolved.permissions.canMarkAttendance)
      if (resolved.salesmanName) {
        setSalesman(resolved.salesmanName)
      }
      if (isAttBoy) {
        setCatalog([])
        setReceipts([])
        setHeldBills([])
        setActiveTab('staff_attendance')
      }

      // Live permission & activation updates for staff phones
      if (!ownerFlag && currentUser.email) {
        unsubs.push(
          subscribeMyStaffInvite(currentUser.email, (invite) => {
            if (!invite || invite.active !== true) {
              setAuthRefreshTick((t) => t + 1)
              return
            }
            const nextPerms = normalizeStaffPermissions(invite.permissions)
            const prevAtt = Boolean(permissionsRef.current.canMarkAttendance)
            setStaffPermissions(nextPerms)
            permissionsRef.current = nextPerms
            if (invite.salesmanName) {
              setAssignedSalesman(invite.salesmanName)
              setSalesman(invite.salesmanName)
            }
            // If Owner toggles Attendance-Only ON/OFF live, refresh cloud listeners cleanly
            if (Boolean(nextPerms.canMarkAttendance) !== prevAtt) {
              setAuthRefreshTick((t) => t + 1)
            }
          }),
        )
      }

      void upsertUserProfiles(currentUser, resolved.role, resolved.salesmanName).catch(() => {})

      if (!isAttBoy) {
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
      }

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
            categories: Array.isArray(cfg.categories) ? cfg.categories : prev.categories,
            companies: Array.isArray(cfg.companies) ? cfg.companies : prev.companies,
            showLogoOnReceipt: cfg.showLogoOnReceipt ?? prev.showLogoOnReceipt,
            logoSizePx: cfg.logoSizePx ?? prev.logoSizePx,
            ditherThreshold: cfg.ditherThreshold ?? prev.ditherThreshold,
            ditherMode: cfg.ditherMode ?? prev.ditherMode,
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
        subscribeCloudShopLogo((logoDataUrl) => {
          if (logoDataUrl) {
            setSettings((prev) =>
              prev.originalLogoUrl === logoDataUrl
                ? prev
                : { ...prev, originalLogoUrl: logoDataUrl },
            )
          }
        }),
      )

      if (!isAttBoy) {
        unsubs.push(
          subscribeReceipts(currentUser.uid, ownerFlag, (cloudReceipts) => {
            setReceipts(cloudReceipts)

            if (ownerFlag) {
              const pendingNow = cloudReceipts.filter(
                (r) => !r.deletedAt && r.status === 'Pending Approval',
              )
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

            if (
              !ownerFlag &&
              Capacitor.isNativePlatform() &&
              settingsRef.current.approvalPrintTarget === 'staff-phone'
            ) {
              for (const r of cloudReceipts) {
                if (
                  !r.deletedAt &&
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
      }

      if (ownerFlag) {
        unsubs.push(subscribeStaffInvites((invites) => setStaffInvites(invites)))
        unsubs.push(
          onSnapshot(
            collection(db, 'outside_udhaar'),
            (snap) => {
              const list = snap.docs
                .map((d) => d.data() as OutsideEntry)
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              if (list.length > 0) setOutsideEntries(list)
            },
            () => {},
          ),
        )
        unsubs.push(
          subscribeAccessRequests((reqs) => {
            setAccessRequests(reqs)
            let newestReq: AccessRequest | null = null
            for (const r of reqs) {
              if (!knownRequestUidsRef.current.has(r.uid)) {
                newestReq = r
                knownRequestUidsRef.current.add(r.uid)
              }
            }
            if (newestReq) {
              if (soundEnabledRef.current) playApprovalChime()
              showToast(
                `New login request: ${newestReq.displayName} (${newestReq.email})`,
                'info',
              )
            }
          }),
        )
      }
    })

    return () => {
      cleanupSubs()
      unsubAuth()
    }
  }, [showToast, authRefreshTick])

  // Reactive permission-gated module listeners (zero unauthorized reads, instant live unlock)
  useEffect(() => {
    if (!isCloudMember) {
      setStockTransfers([])
      setComplaints([])
      setDadaAbuEntries([])
      setDadaAbuSettlements([])
      setOutsideEntries([])
      return
    }
    const modUnsubs: Unsubscribe[] = []
    if (canAccessTransfers) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'stock_transfers'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as StockTransfer)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            setStockTransfers(list)
          },
          () => {},
        ),
      )
    } else {
      setStockTransfers([])
    }
    if (canAccessComplaints) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'complaints'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Complaint)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            setComplaints(list)
          },
          () => {},
        ),
      )
    } else {
      setComplaints([])
    }
    if (canAccessDadaAbu) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'dada_abu_entries'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as DadaAbuEntry)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            setDadaAbuEntries(list)
          },
          () => {},
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'dada_abu_settlements'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as DadaAbuWeekSettlement)
              .sort((a, b) => (b.settledAt || 0) - (a.settledAt || 0))
            setDadaAbuSettlements(list)
          },
          () => {},
        ),
      )
    } else {
      setDadaAbuEntries([])
      setDadaAbuSettlements([])
    }
    if (isOwnerCloud) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'daily_expenses'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as DailyExpense)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            setDailyExpenses(list)
          },
          () => {},
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'galla_records'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as GallaRecord)
              .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
            setGallaRecords(list)
          },
          () => {},
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'customer_khata'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as CustomerKhataEntry)
              .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            setCustomerKhata(list)
          },
          () => {},
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'scrap_intakes'),
          (snap) => {
            scrapCloudReadyRef.current = true
            const cloudList = snap.docs
              .map((d) => d.data() as ScrapIntakeRecord)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setScrapIntakes((prev) => {
                const cloudIds = new Set(cloudList.map((x) => x.id))
                const localOnly = prev.filter((x) => !cloudIds.has(x.id))
                return [...cloudList, ...localOnly].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => {
            console.warn('scrap_intakes listener error:', err)
          },
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'scrap_sales'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as ScrapDealerSale)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setScrapSales((prev) => {
                const cloudIds = new Set(cloudList.map((x) => x.id))
                const localOnly = prev.filter((x) => !cloudIds.has(x.id))
                return [...cloudList, ...localOnly].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => {
            console.warn('scrap_sales listener error:', err)
          },
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'staff_khata'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as StaffKhataEntry)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            setStaffKhataEntries((prev) => {
              const ids = new Set(cloudList.map((x) => x.id))
              const keptLocal = prev.filter(
                (x) => !ids.has(x.id) && !x.id.startsWith('sk_auto_sal_'),
              )
              return [...cloudList, ...keptLocal].sort(
                (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
              )
            })
          },
          (err) => console.warn('staff_khata listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'daraz_entries'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as DarazEntry)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setDarazEntries((prev) => {
                const ids = new Set(cloudList.map((x) => x.id))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.id))].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => console.warn('daraz_entries listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'account_entries'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as AccountEntry)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setAccountEntries((prev) => {
                const ids = new Set(cloudList.map((x) => x.id))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.id))].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => console.warn('account_entries listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'committee_entries'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as CommitteeEntry)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setCommitteeEntries((prev) => {
                const ids = new Set(cloudList.map((x) => x.id))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.id))].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => console.warn('committee_entries listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'day_locks'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as DayLockRecord)
              .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
            if (cloudList.length > 0) {
              setDayLocks((prev) => {
                const ids = new Set(cloudList.map((x) => x.dateKey))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.dateKey))].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
              })
            }
          },
          (err) => console.warn('day_locks listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'maal_trips'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as MaalTrip)
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (cloudList.length > 0) {
              setMaalTrips((prev) => {
                const ids = new Set(cloudList.map((x) => x.id))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.id))].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => console.warn('maal_trips listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'activity_logs'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as ActivityLogEntry)
              .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
              .slice(0, 1500)
            if (cloudList.length > 0) {
              setActivityLogs((prev) => {
                const ids = new Set(cloudList.map((x) => x.id))
                return [...cloudList, ...prev.filter((x) => !ids.has(x.id))]
                  .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
                  .slice(0, 1500)
              })
            }
          },
          (err) => console.warn('activity_logs listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'suppliers'),
          (snap) => {
            if (!snap.metadata.fromCache || snap.docs.length > 0) {
              const list = snap.docs
                .map((d) => d.data() as Supplier)
                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
              setSuppliers(list)
            }
          },
          (err) => console.warn('suppliers listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'purchase_grns'),
          (snap) => {
            if (!snap.metadata.fromCache || snap.docs.length > 0) {
              const list = snap.docs
                .map((d) => d.data() as PurchaseGrn)
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              setPurchaseGrns(list)
            }
          },
          (err) => console.warn('purchase_grns listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          doc(db, 'config', 'owners_pins'),
          (snap) => {
            const data = snap.data() as { owners?: OwnerAccount[] } | undefined
            if (Array.isArray(data?.owners) && data.owners.length > 0) {
              setOwnersConfig(data.owners)
            }
          },
          () => {},
        ),
      )
    } else {
      scrapCloudReadyRef.current = false
      attendanceCloudReadyRef.current = false
      staffCloudReadyRef.current = false
      didOwnerBackfillRef.current = false
      setDailyExpenses([])
      setGallaRecords([])
      setCustomerKhata([])
      setScrapIntakes([])
      setScrapSales([])
      setStaffRoster([])
      setAttendanceRecords([])
      setStaffKhataEntries([])
      setDarazEntries([])
      setAccountEntries([])
      setCommitteeEntries([])
      setDayLocks([])
      setMaalTrips([])
      setSuppliers([])
      setPurchaseGrns([])
      setActivityLogs([])
    }
    // Scrap category names & saved intake rates readable by active billing members for Bill Exchange
    if (isCloudMember && !isAttendanceOnlyStaff) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'scrap_categories'),
          (snap) => {
            const cloudCats = snap.docs.map((d) => d.data() as ScrapCategory)
            if (cloudCats.length > 0) {
              setScrapCategories(cloudCats)
            }
          },
          () => {},
        ),
      )
    }
    // Staff Roster & Live Attendance (Owner OR dedicated Attendance Boy with canMarkAttendance)
    if (isOwnerCloud || canMarkAttendance) {
      modUnsubs.push(
        onSnapshot(
          collection(db, 'staff_roster'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as StaffMember)
              .filter((x) => !deletedStaffIdsRef.current.has(x.id))
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            if (!snap.metadata.fromCache) {
              // Authoritative server snapshot: directly replace so permanent deletes sync everywhere
              staffCloudReadyRef.current = true
              setStaffRoster(cloudList)
            } else if (cloudList.length > 0) {
              setStaffRoster((prev) => {
                const normName = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')
                const ids = new Set(cloudList.map((x) => x.id))
                const cloudNames = new Set(cloudList.map((x) => normName(x.name)))
                return [
                  ...cloudList,
                  ...prev.filter(
                    (x) =>
                      !deletedStaffIdsRef.current.has(x.id) &&
                      !ids.has(x.id) &&
                      !cloudNames.has(normName(x.name)),
                  ),
                ].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              })
            }
          },
          (err) => console.warn('staff_roster listener error:', err),
        ),
      )
      modUnsubs.push(
        onSnapshot(
          collection(db, 'attendance_records'),
          (snap) => {
            const cloudList = snap.docs
              .map((d) => d.data() as AttendanceRecord)
              .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            // Direct replace so Undo / Clear deletes sync immediately across devices
            attendanceCloudReadyRef.current = true
            setAttendanceRecords(cloudList)
          },
          (err) => console.warn('attendance_records listener error:', err),
        ),
      )
      modUnsubs.push(
        subscribeAttendanceConfig(
          (cfg) => {
            if (cfg) {
              setAttendanceConfig(cfg)
              try {
                localStorage.setItem('hanan_pos_attendance_cfg', JSON.stringify(cfg))
              } catch {
                // ignore storage quota
              }
            }
          },
          (err) => console.warn('config/attendance listener error:', err),
        ),
      )
    }
    // Shared Cloud Chai ki Parchi tally (Owner + any staff with canPrintChaiSlip)
    if (isOwnerCloud || canPrintChaiSlip) {
      modUnsubs.push(
        subscribeChaiSlips(
          (cloudSlips) => {
            setChaiSlips(cloudSlips)
            saveAllChaiSlips(cloudSlips)
          },
          (err) => console.warn('chai_slips listener error:', err),
        ),
      )
    }
    return () => {
      for (const u of modUnsubs) u()
    }
  }, [isCloudMember, isOwnerCloud, isAttendanceOnlyStaff, canAccessTransfers, canAccessComplaints, canAccessDadaAbu, canMarkAttendance, canPrintChaiSlip])

  // Auto-reconcile Scrap Exchange intakes from saved/approved receipts missing in scrap_intakes (Owner only, idempotent!)
  useEffect(() => {
    if (!hydrated || !isOwnerCloud || !scrapCloudReadyRef.current) return
    const existingIntakeIds = new Set(scrapIntakes.map((x) => x.id))
    const existingReceiptIds = new Set(
      scrapIntakes.filter((x) => Boolean(x.receiptId)).map((x) => x.receiptId as string),
    )
    const missing: ScrapIntakeRecord[] = []
    for (const r of receipts) {
      if (r.deletedAt) continue
      if (r.status === 'Pending Approval' || r.status === 'Rejected') continue
      if (!r.scrapItems || r.scrapItems.length === 0) continue
      const exId = `si_ex_${r.id}`
      if (existingIntakeIds.has(exId) || existingReceiptIds.has(r.id)) continue
      if (reconciledScrapIdsRef.current.has(exId)) continue
      reconciledScrapIdsRef.current.add(exId)
      const totalWeightKg = Number(
        r.scrapItems.reduce((s, l) => s + (Number(String(l.weightKg).replace(/,/g, '')) || 0), 0).toFixed(3),
      )
      const totalAmount = r.scrapItems.reduce(
        (s, l) => s + (Math.round(Number(String(l.amount).replace(/,/g, ''))) || 0),
        0,
      )
      missing.push({
        id: exId,
        dateKey: getPktDateKey(r.createdAt),
        kind: 'exchange',
        receiptId: r.id,
        invoiceNumber: r.invoiceNumber,
        lines: r.scrapItems,
        totalWeightKg,
        totalAmount,
        customerName: r.customerName,
        handledBy: r.salesman || userRef.current?.displayName || 'Owner',
        createdAt: r.approvedAt || r.createdAt || Date.now(),
      })
    }
    if (missing.length === 0) return
    setScrapIntakes((prev) => {
      const ids = new Set(prev.map((x) => x.id))
      const fresh = missing.filter((m) => !ids.has(m.id))
      return fresh.length > 0 ? [...fresh, ...prev].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) : prev
    })
    for (const rec of missing) {
      void saveCloudScrapIntake(rec).catch((err) => {
        console.warn('scrap auto-reconcile error:', err)
      })
    }
    showToast(
      `${missing.length} purani scrap receipt${missing.length > 1 ? 's' : ''} Scrap stock mein add ho gayi!`,
      'success',
    )
  }, [hydrated, isOwnerCloud, receipts, scrapIntakes, showToast])

  // Auto-credit daily Profit Commission & 150k Target Bonus into Staff Running Khata (Owner only, deterministic IDs — zero duplicates!)
  useEffect(() => {
    if (!hydrated || !isOwnerCloud || staffRoster.length === 0 || receipts.length === 0) return

    const staffByName = new Map<string, StaffMember>()
    for (const s of staffRoster) {
      if (s.role === 'Salesman') staffByName.set(s.name.trim().toLowerCase(), s)
    }
    if (staffByName.size === 0) return

    const buckets = new Map<string, { staff: StaffMember; dateKey: string; sales: number; clearedProfit: number; bills: number }>()
    for (const r of receipts) {
      if (r.deletedAt) continue
      if (r.status === 'Pending Approval' || r.status === 'Rejected') continue
      const st = staffByName.get((r.salesman || '').trim().toLowerCase())
      if (!st) continue
      const dk = getPktDateKey(r.clearedAt || r.createdAt)
      const k = `${st.id}__${dk}`
      const cur = buckets.get(k) || { staff: st, dateKey: dk, sales: 0, clearedProfit: 0, bills: 0 }
      cur.sales += Math.max(0, r.total || 0)
      cur.bills += 1
      if ((r.remainingBalance ?? 0) <= 0) {
        cur.clearedProfit += Math.round(r.profit || 0)
      }
      buckets.set(k, cur)
    }

    const existingMap = new Map<string, StaffKhataEntry>()
    for (const e of staffKhataEntries) existingMap.set(e.id, e)

    const toUpsert: StaffKhataEntry[] = []
    const now = Date.now()

    for (const b of buckets.values()) {
      const comm = calcProfitCommission(b.clearedProfit)
      if (comm > 0) {
        const commId = `sk_auto_comm_${b.staff.id}_${b.dateKey}`
        const prev = existingMap.get(commId)
        if (!prev || prev.amount !== comm) {
          toUpsert.push({
            id: commId,
            staffId: b.staff.id,
            staffName: b.staff.name,
            dateKey: b.dateKey,
            direction: 'credit',
            type: 'commission',
            amount: comm,
            note: `Auto: ${b.dateKey} (${b.bills} bills)`,
            handledBy: 'Auto System',
            createdAt: prev?.createdAt || now,
          })
        }
      }
      const bonus = calcTargetBonus(b.sales).bonus
      if (bonus > 0) {
        const bonusId = `sk_auto_bonus_${b.staff.id}_${b.dateKey}`
        const prev = existingMap.get(bonusId)
        if (!prev || prev.amount !== bonus) {
          toUpsert.push({
            id: bonusId,
            staffId: b.staff.id,
            staffName: b.staff.name,
            dateKey: b.dateKey,
            direction: 'credit',
            type: 'target_bonus',
            amount: bonus,
            note: `Auto: ${b.dateKey} Target (Sale Rs.${Math.round(b.sales).toLocaleString('en-PK')})`,
            handledBy: 'Auto System',
            createdAt: prev?.createdAt || now,
          })
        }
      }
    }

    if (toUpsert.length === 0) return
    const upsertMap = new Map(toUpsert.map((x) => [x.id, x]))
    setStaffKhataEntries((prev) => {
      const kept = prev.filter((x) => !upsertMap.has(x.id))
      return [...toUpsert, ...kept].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    })
    for (const entry of toUpsert) {
      void saveCloudStaffKhataEntry(entry).catch((err) => {
        console.warn('auto staff_khata credit error:', err)
      })
    }
  }, [hydrated, isOwnerCloud, staffRoster, receipts, staffKhataEntries])

  // Auto-credit daily Salary (monthlySalary / 30) into Staff Running Khata for Present/Late (1d) and Half-Day (0.5d)
  useEffect(() => {
    if (!hydrated || !isOwnerCloud || staffRoster.length === 0) return

    const staffById = new Map<string, StaffMember>()
    for (const s of staffRoster) staffById.set(s.id, s)

    const existingAuto = new Map<string, StaffKhataEntry>()
    for (const e of staffKhataEntries) {
      if (e.id.startsWith('sk_auto_sal_')) existingAuto.set(e.id, e)
    }

    const desiredIds = new Set<string>()
    const toUpsert: StaffKhataEntry[] = []
    const now = Date.now()

    for (const att of attendanceRecords) {
      const staff = staffById.get(att.staffId)
      const monthly = Math.max(0, Math.round(Number(staff?.monthlySalary) || 0))
      if (!staff || monthly <= 0) continue

      let factor = 0
      let statusLabel = ''
      if (att.status === 'present') {
        factor = 1
        statusLabel = 'Present'
      } else if (att.status === 'late') {
        factor = 1
        statusLabel = 'Late'
      } else if (att.status === 'half_day') {
        factor = 0.5
        statusLabel = 'Half-Day'
      }
      if (factor <= 0) continue

      const amt = Math.round((monthly / 30) * factor)
      if (amt <= 0) continue

      const id = `sk_auto_sal_${staff.id}_${att.dateKey}`
      desiredIds.add(id)
      const prev = existingAuto.get(id)
      const dailyRate = Math.round(monthly / 30)
      const note =
        factor === 1
          ? `Auto Salary (${statusLabel}): Rs.${monthly.toLocaleString('en-PK')} ÷ 30 = Rs.${dailyRate.toLocaleString('en-PK')}/din`
          : `Auto Salary (Half-Day): ½ × Rs.${dailyRate.toLocaleString('en-PK')}/din`

      if (!prev || prev.amount !== amt || prev.note !== note || prev.staffName !== staff.name) {
        toUpsert.push({
          id,
          staffId: staff.id,
          staffName: staff.name,
          dateKey: att.dateKey,
          direction: 'credit',
          type: 'salary_credit',
          amount: amt,
          note,
          handledBy: 'Auto System',
          createdAt: prev?.createdAt || now,
        })
      }
    }

    const toDeleteIds: string[] = []
    if (attendanceCloudReadyRef.current) {
      for (const id of existingAuto.keys()) {
        if (!desiredIds.has(id)) toDeleteIds.push(id)
      }
    }

    if (toUpsert.length === 0 && toDeleteIds.length === 0) return

    const upsertMap = new Map(toUpsert.map((x) => [x.id, x]))
    const deleteSet = new Set(toDeleteIds)
    setStaffKhataEntries((prev) => {
      const kept = prev.filter((x) => !upsertMap.has(x.id) && !deleteSet.has(x.id))
      return [...toUpsert, ...kept].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    })
    for (const entry of toUpsert) {
      void saveCloudStaffKhataEntry(entry).catch((err) => {
        console.warn('auto staff salary credit error:', err)
      })
    }
    for (const delId of toDeleteIds) {
      void deleteCloudStaffKhataEntry(delId).catch((err) => {
        console.warn('auto staff salary cleanup error:', err)
      })
    }
  }, [hydrated, isOwnerCloud, staffRoster, attendanceRecords, staffKhataEntries])

  // Safe one-time Owner local-to-cloud backfill (pushes ONLY missing docs — never overwrites cloud!)
  const ownerBackfillDataRef = useRef({
    scrapCategories,
    scrapIntakes,
    scrapSales,
    staffRoster,
    attendanceRecords,
    staffKhataEntries,
    darazEntries,
    accountEntries,
    committeeEntries,
    dayLocks,
    maalTrips,
  })
  ownerBackfillDataRef.current = {
    scrapCategories,
    scrapIntakes,
    scrapSales,
    staffRoster,
    attendanceRecords,
    staffKhataEntries,
    darazEntries,
    accountEntries,
    committeeEntries,
    dayLocks,
    maalTrips,
  }
  useEffect(() => {
    if (!hydrated || !isOwnerCloud || didOwnerBackfillRef.current) return
    didOwnerBackfillRef.current = true
    const timer = window.setTimeout(async () => {
      if (!userRef.current || roleRef.current !== 'owner') return
      const cur = ownerBackfillDataRef.current
      const pushMissing = async <T,>(
        colName: string,
        items: T[],
        getId: (x: T) => string,
        writer: (x: T) => Promise<void>,
      ) => {
        if (items.length === 0) return
        try {
          const snap = await getDocs(collection(db, colName))
          const cloudIds = new Set(snap.docs.map((d) => d.id))
          for (const item of items) {
            const id = getId(item)
            if (id && !cloudIds.has(id)) {
              await writer(item).catch((e) => console.warn(`Backfill ${colName}/${id} err:`, e))
            }
          }
        } catch (e) {
          console.warn(`Backfill check ${colName} err:`, e)
        }
      }
      await Promise.all([
        pushMissing('scrap_categories', cur.scrapCategories, (x) => x.id, saveCloudScrapCategory),
        pushMissing('scrap_intakes', cur.scrapIntakes, (x) => x.id, saveCloudScrapIntake),
        pushMissing('scrap_sales', cur.scrapSales, (x) => x.id, (x) => saveCloudScrapSale(x as unknown as Record<string, unknown> & { id: string })),
        // Note: staff_roster is intentionally excluded so permanently deleted staff are never re-uploaded from stale local caches
        pushMissing('attendance_records', cur.attendanceRecords, (x) => x.id, saveCloudAttendanceRecord),
        pushMissing('staff_khata', cur.staffKhataEntries, (x) => x.id, saveCloudStaffKhataEntry),
        pushMissing('daraz_entries', cur.darazEntries, (x) => x.id, saveCloudDarazEntry),
        pushMissing('account_entries', cur.accountEntries, (x) => x.id, saveCloudAccountEntry),
        pushMissing('committee_entries', cur.committeeEntries, (x) => x.id, saveCloudCommitteeEntry),
        pushMissing('day_locks', cur.dayLocks, (x) => x.dateKey, saveCloudDayLock),
        pushMissing('maal_trips', cur.maalTrips, (x) => x.id, (x) => saveCloudMaalTrip(x as unknown as Record<string, unknown> & { id: string })),
      ])
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [hydrated, isOwnerCloud])

  const runFullCloudSync = useCallback(
    async (announce = false) => {
      if (syncBusyRef.current) return
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false)
        setCloudSyncState('offline')
        if (announce) {
          showToast('Internet band hai — offline data phone mein mehfooz hai.', 'info')
        }
        return
      }
      if (!userRef.current || (roleRef.current !== 'owner' && roleRef.current !== 'staff')) return

      syncBusyRef.current = true
      setCloudSyncState('syncing')
      try {
        await reconnectFirestoreNetwork(8000)

        const pushMissing = async <T,>(
          colName: string,
          items: T[],
          getId: (x: T) => string,
          writer: (x: T) => Promise<void>,
        ) => {
          if (items.length === 0) return
          try {
            const snap = await getDocs(collection(db, colName))
            const cloudIds = new Set(snap.docs.map((d) => d.id))
            for (const item of items) {
              const id = getId(item)
              if (id && !cloudIds.has(id)) {
                await writer(item).catch(() => {})
              }
            }
          } catch {
            // ignore transient errors; will retry on next reconnect
          }
        }

        const cur = ownerBackfillDataRef.current
        const jobs: Promise<void>[] = []
        if (roleRef.current === 'owner' || permissionsRef.current.canMarkAttendance) {
          jobs.push(pushMissing('attendance_records', cur.attendanceRecords, (x) => x.id, saveCloudAttendanceRecord))
        }
        if (roleRef.current === 'owner') {
          jobs.push(
            pushMissing('scrap_categories', cur.scrapCategories, (x) => x.id, saveCloudScrapCategory),
            pushMissing('scrap_intakes', cur.scrapIntakes, (x) => x.id, saveCloudScrapIntake),
            pushMissing('scrap_sales', cur.scrapSales, (x) => x.id, (x) => saveCloudScrapSale(x as unknown as Record<string, unknown> & { id: string })),
            // Note: staff_roster is intentionally excluded so permanently deleted staff are never re-uploaded from stale local caches
            pushMissing('staff_khata', cur.staffKhataEntries, (x) => x.id, saveCloudStaffKhataEntry),
            pushMissing('daraz_entries', cur.darazEntries, (x) => x.id, saveCloudDarazEntry),
            pushMissing('account_entries', cur.accountEntries, (x) => x.id, saveCloudAccountEntry),
            pushMissing('committee_entries', cur.committeeEntries, (x) => x.id, saveCloudCommitteeEntry),
            pushMissing('day_locks', cur.dayLocks, (x) => x.dateKey, saveCloudDayLock),
            pushMissing('maal_trips', cur.maalTrips, (x) => x.id, (x) => saveCloudMaalTrip(x as unknown as Record<string, unknown> & { id: string })),
          )
        }
        if (jobs.length > 0) await Promise.all(jobs)
        setCloudSyncState('synced')
        if (announce) {
          showToast('Internet wapis aa gaya — sab data cloud par sync ho gaya!', 'success')
        }
      } catch {
        setCloudSyncState('idle')
      } finally {
        syncBusyRef.current = false
      }
    },
    [showToast],
  )

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      void runFullCloudSync(true)
    }
    const handleOffline = () => {
      setIsOnline(false)
      setCloudSyncState('offline')
      showToast('Internet band hai — Offline Mode ON (data phone mein save hoga).', 'info')
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [runFullCloudSync, showToast])

  // Keep live refs synced so handlers never rely on React 19 deferred updater callbacks
  useEffect(() => {
    catalogRef.current = catalog
  }, [catalog])

  useEffect(() => {
    complaintsRef.current = complaints
  }, [complaints])

  useEffect(() => {
    customerKhataRef.current = customerKhata
  }, [customerKhata])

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

  // Persist module data in IndexedDB (keeps localStorage lean & fast)
  useEffect(() => {
    if (!hydrated) return
    void saveStockMovements(stockMovements)
  }, [stockMovements, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveStockTransfers(stockTransfers)
  }, [stockTransfers, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveOutsideEntries(outsideEntries)
  }, [outsideEntries, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveDadaAbuEntries(dadaAbuEntries)
  }, [dadaAbuEntries, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveDadaAbuSettlements(dadaAbuSettlements)
  }, [dadaAbuSettlements, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveComplaints(complaints)
  }, [complaints, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveDailyExpenses(dailyExpenses)
  }, [dailyExpenses, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveGallaRecords(gallaRecords)
  }, [gallaRecords, hydrated])

  useEffect(() => {
    if (!hydrated) return
    void saveCustomerKhata(customerKhata)
  }, [customerKhata, hydrated])

  useEffect(() => { if (hydrated) void saveStaffRoster(staffRoster) }, [staffRoster, hydrated])
  useEffect(() => { if (hydrated) void saveAttendanceRecords(attendanceRecords) }, [attendanceRecords, hydrated])
  useEffect(() => { if (hydrated) void saveStaffKhataEntries(staffKhataEntries) }, [staffKhataEntries, hydrated])
  useEffect(() => { if (hydrated) void saveDarazEntries(darazEntries) }, [darazEntries, hydrated])
  useEffect(() => { if (hydrated) void saveAccountEntries(accountEntries) }, [accountEntries, hydrated])
  useEffect(() => { if (hydrated) void saveCommitteeEntries(committeeEntries) }, [committeeEntries, hydrated])
  useEffect(() => { if (hydrated) void saveOwnersConfig(ownersConfig) }, [ownersConfig, hydrated])
  useEffect(() => { if (hydrated) void saveDayLocks(dayLocks) }, [dayLocks, hydrated])
  useEffect(() => { if (hydrated) void saveActivityLogs(activityLogs) }, [activityLogs, hydrated])
  useEffect(() => { if (hydrated) void saveScrapCategories(scrapCategories) }, [scrapCategories, hydrated])
  useEffect(() => { if (hydrated) void saveScrapIntakes(scrapIntakes) }, [scrapIntakes, hydrated])
  useEffect(() => { if (hydrated) void saveScrapSales(scrapSales) }, [scrapSales, hydrated])
  useEffect(() => { if (hydrated) void saveMaalTrips(maalTrips) }, [maalTrips, hydrated])
  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem('hanan_suppliers_v1', JSON.stringify(suppliers))
    } catch {
      // ignore storage errors
    }
  }, [suppliers, hydrated])
  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem('hanan_purchase_grns_v1', JSON.stringify(purchaseGrns))
    } catch {
      // ignore storage errors
    }
  }, [purchaseGrns, hydrated])

  // Append-only Owner Activity Log helper
  const logActivity = useCallback(
    (actionType: string, summary: string, actorName?: string, reference?: string, actorOwnerId?: string) => {
      const now = Date.now()
      const entry: ActivityLogEntry = {
        id: generateId('log'),
        timestamp: now,
        dateKey: getPktDateKey(now),
        actorName: actorName || userRef.current?.displayName || 'Owner',
        actorOwnerId,
        actionType,
        reference,
        summary,
      }
      setActivityLogs((prev) => [entry, ...prev].slice(0, 1500))
      if (userRef.current && roleRef.current === 'owner') {
        const clean = Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined))
        void setDoc(doc(db, 'activity_logs', entry.id), clean).catch(() => {})
      }
    },
    [],
  )

  const isDateLocked = useCallback(
    (dateKey: string) => Boolean(dayLocks.find((d) => d.dateKey === dateKey)?.locked),
    [dayLocks],
  )
  void isDateLocked

  // Active salesmen for NEW bills/picker: strictly excludes Left staff, always includes 'Counter'
  const activeBillingSalesmen = useMemo(() => {
    const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')
    const leftNames = new Set(
      staffRoster.filter((s) => s.active === false).map((s) => norm(s.name)),
    )
    const seen = new Set<string>()
    const list: string[] = []
    const pushUnique = (raw: string) => {
      const clean = raw.trim().replace(/\s+/g, ' ')
      if (!clean) return
      const key = norm(clean)
      if (key === 'walk in customer' || key === 'counter') return
      if (leftNames.has(key) || seen.has(key)) return
      seen.add(key)
      list.push(clean)
    }
    for (const s of settings.salesmen) pushUnique(s)
    for (const m of staffRoster) {
      if (m.active !== false && m.role === 'Salesman') pushUnique(m.name)
    }
    list.push('Counter')
    return list
  }, [settings.salesmen, staffRoster])

  // Keep valid active salesman selected; lock strictly to assignedSalesman for staff
  useEffect(() => {
    if (cloudRole === 'staff' && assignedSalesman) {
      if (salesman !== assignedSalesman) {
        setSalesman(assignedSalesman)
      }
      return
    }
    if (activeBillingSalesmen.length > 0 && !activeBillingSalesmen.includes(salesman)) {
      const preferred =
        settings.defaultSalesman && activeBillingSalesmen.includes(settings.defaultSalesman)
          ? settings.defaultSalesman
          : activeBillingSalesmen[0]
      setSalesman(preferred)
    }
  }, [cloudRole, assignedSalesman, activeBillingSalesmen, settings.defaultSalesman, salesman])

  // --- Android / Browser Back Button Navigation Guard ---
  const backTabHistoryRef = useRef<TabId[]>([])
  const skipNextTabPushRef = useRef(false)
  const backGuardInitRef = useRef(false)
  const lastBackExitAtRef = useRef(0)
  const backStateRef = useRef<{
    activeTab: TabId
    isOwnerCloud: boolean
    isAttendanceOnlyStaff: boolean
    hasOverlay: boolean
    closeTopOverlay: () => boolean
  }>({
    activeTab,
    isOwnerCloud,
    isAttendanceOnlyStaff,
    hasOverlay: false,
    closeTopOverlay: () => false,
  })
  const closeTopOverlay = (): boolean => {
    if (ownerPinPrompt) {
      setOwnerPinPrompt(null)
      return true
    }
    if (editingReceipt) {
      setEditingReceipt(null)
      return true
    }
    if (approvalPreviewReceipt) {
      setApprovalPreviewReceipt(null)
      return true
    }
    if (quickExpenseOpen) {
      setQuickExpenseOpen(false)
      return true
    }
    if (goLiveResetOpen) {
      setGoLiveResetOpen(false)
      return true
    }
    if (closeDayOpen) {
      setCloseDayOpen(false)
      return true
    }
    if (pinModalOpen) {
      setPinModalOpen(false)
      return true
    }
    if (accessRequestsOpen) {
      setAccessRequestsOpen(false)
      return true
    }
    if (approvalsOpen) {
      setApprovalsOpen(false)
      return true
    }
    if (chaiOpen) {
      setChaiOpen(false)
      return true
    }
    if (queueOpen) {
      setQueueOpen(false)
      return true
    }
    if (sidebarOpen) {
      setSidebarOpen(false)
      return true
    }
    return false
  }
  const hasTopOverlay = Boolean(
    ownerPinPrompt ||
      editingReceipt ||
      approvalPreviewReceipt ||
      quickExpenseOpen ||
      goLiveResetOpen ||
      closeDayOpen ||
      pinModalOpen ||
      accessRequestsOpen ||
      approvalsOpen ||
      chaiOpen ||
      queueOpen ||
      sidebarOpen,
  )
  backStateRef.current = {
    activeTab,
    isOwnerCloud,
    isAttendanceOnlyStaff,
    hasOverlay: hasTopOverlay,
    closeTopOverlay,
  }

  // Push sentinel history entry once signed in so first Back never closes the app
  useEffect(() => {
    if (typeof window === 'undefined' || !isCloudMember) {
      backGuardInitRef.current = false
      backTabHistoryRef.current = []
      return
    }
    if (!backGuardInitRef.current) {
      backGuardInitRef.current = true
      backTabHistoryRef.current = [backStateRef.current.activeTab]
      try {
        window.history.replaceState({ hananGuard: 'root', tab: backStateRef.current.activeTab }, '')
        window.history.pushState({ hananGuard: 'stay', tab: backStateRef.current.activeTab }, '')
      } catch {
        // ignore history restrictions
      }
    }
  }, [isCloudMember])

  // Record tab transitions in our in-app back stack
  useEffect(() => {
    if (typeof window === 'undefined' || !isCloudMember || !backGuardInitRef.current) return
    if (skipNextTabPushRef.current) {
      skipNextTabPushRef.current = false
      return
    }
    const stack = backTabHistoryRef.current
    if (stack[stack.length - 1] !== activeTab) {
      stack.push(activeTab)
      if (stack.length > 25) stack.shift()
      try {
        window.history.pushState({ hananGuard: 'tab', tab: activeTab }, '')
      } catch {
        // ignore
      }
    }
  }, [activeTab, isCloudMember])

  // Listen to Android navigation bar / browser Back button
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handlePopState = () => {
      if (!backGuardInitRef.current) return
      const cur = backStateRef.current
      // 1. Close topmost open modal/preview/sidebar first
      if (cur.closeTopOverlay()) {
        try {
          window.history.pushState({ hananGuard: 'stay', tab: cur.activeTab }, '')
        } catch {
          // ignore
        }
        return
      }
      // 2. Navigate back to previous tab in history
      const stack = backTabHistoryRef.current
      if (stack.length > 1) {
        stack.pop()
        const prevTab = stack[stack.length - 1]
        skipNextTabPushRef.current = true
        setActiveTab(prevTab)
        try {
          window.history.pushState({ hananGuard: 'tab', tab: prevTab }, '')
        } catch {
          // ignore
        }
        return
      }
      // 3. If not on Home tab, return to Home first
      const homeTab: TabId = cur.isOwnerCloud ? 'dashboard' : 'register'
      if (!cur.isAttendanceOnlyStaff && cur.activeTab !== homeTab) {
        backTabHistoryRef.current = [homeTab]
        skipNextTabPushRef.current = true
        setActiveTab(homeTab)
        try {
          window.history.pushState({ hananGuard: 'stay', tab: homeTab }, '')
        } catch {
          // ignore
        }
        return
      }
      // 4. Already at Home with no modal open: require double-Back within 2.2s to exit
      const now = Date.now()
      if (now - lastBackExitAtRef.current < 2200) {
        return
      }
      lastBackExitAtRef.current = now
      try {
        window.history.pushState({ hananGuard: 'root', tab: cur.activeTab }, '')
      } catch {
        // ignore
      }
      showToast('App band karne ke liye dobara Back dabayein', 'info')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [showToast])

  // Live 1-bit monochrome logo dithering pipeline (high-res for bigger receipt logo)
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
      .catch(() => {
        // Fallback keeps original logo with grayscale contrast filter
      })
      .finally(() => {
        if (!cancelled) setIsDithering(false)
      })
    return () => {
      cancelled = true
    }
  }, [hydrated, settings.originalLogoUrl, settings.ditherThreshold, settings.ditherMode])

  // Sequential Print Queue processor (brief 700ms cancel buffer before TCP send)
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
            // Wait two animation frames + brief settle for DOM paint and image decode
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
    clearCachedShopRole()
    await signOutFirebase()
    showToast('Signed out. Local offline mode active.', 'info')
  }, [showToast])

  const handleSignInWithCredentials = useCallback(
    async (identifier: string, password: string) => {
      const res = await signInWithStaffCredentials(identifier, password)
      if (res.ok && res.user) {
        const parsed = parseLoginIdentifier(identifier)
        showToast(`Signed in as ${parsed?.displayLabel || res.user.displayName || 'Staff'}!`, 'success')
        return { ok: true }
      }
      return { ok: false, errorMessage: res.errorMessage || 'Login failed.' }
    },
    [showToast],
  )

  const handleCreateStaffCredentials = useCallback(
    async (
      identifier: string,
      password: string,
      salesmanName: string,
      permissions: StaffPermissions,
    ) => {
      if (roleRef.current !== 'owner') {
        return { ok: false, errorMessage: 'Sirf Owner naya staff login bana sakta hai.' }
      }
      const parsed = parseLoginIdentifier(identifier)
      if (!parsed || parsed.kind === 'email') {
        return { ok: false, errorMessage: 'Sahi Phone Number ya Username likhein.' }
      }
      const created = await createStaffCredentialAccount(
        parsed.authEmail,
        password,
        salesmanName,
      )
      if (!created.ok || !created.uid) {
        return { ok: false, errorMessage: created.errorMessage || 'Account nahi ban saka.' }
      }
      try {
        await saveStaffInvite({
          email: parsed.authEmail,
          salesmanName,
          active: true,
          permissions,
          boundUid: created.uid,
          loginType: parsed.kind,
          loginLabel: parsed.displayLabel,
        })
        showToast(
          created.restored
            ? `Staff login wapas restore ho gaya: ${parsed.displayLabel} (${salesmanName})`
            : `Staff login ready: ${parsed.displayLabel} (${salesmanName})`,
          'success',
        )
        return { ok: true }
      } catch (err) {
        return {
          ok: false,
          errorMessage: `Permissions save error: ${err instanceof Error ? err.message : 'Check connection'}`,
        }
      }
    },
    [showToast],
  )

  const handleSyncSeedToCloud = useCallback(async () => {
    if (!user || cloudRole !== 'owner') return
    setIsSyncingSeed(true)
    try {
      const count = await syncLocalItemsAndConfigToCloud(catalog, settings, user.uid, false)
      showToast(`Synced ${count} items, logo & shop settings to cloud!`, 'success')
    } catch (err) {
      let msg = 'Failed to push items to cloud.'
      if (err instanceof Error && err.message) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string; path?: string }
          msg = parsed.error
            ? `Cloud sync error (${parsed.path || 'write'}): ${parsed.error}`
            : err.message
        } catch {
          msg = err.message
        }
      }
      showToast(msg, 'error')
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
            void saveSettings(next)
            if (userRef.current && roleRef.current === 'owner') {
              void saveCloudShopConfig(next).catch(() => {})
            }
            return next
          })
        }
        showToast(`Approved ${cleanName} (${email})`, 'success')
      } catch {
        showToast('Could not approve staff email.', 'error')
      }
    },
    [showToast],
  )

  const handleApproveAccessRequest = useCallback(
    async (req: AccessRequest, salesmanName: string, permissions: StaffPermissions) => {
      await handleAddStaffInvite(req.email, salesmanName, permissions)
      await deleteAccessRequest(req.uid)
    },
    [handleAddStaffInvite],
  )

  const handleRejectAccessRequest = useCallback(
    async (req: AccessRequest) => {
      await deleteAccessRequest(req.uid)
      showToast(`Rejected login request from ${req.email}`, 'info')
    },
    [showToast],
  )

  const handleCheckPrinterStatus = useCallback(async (silent = false) => {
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
  }, [showToast])

  // Auto-check LAN printer availability on APK launch, IP/port change, and every 15s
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

  const handleUpdateSettings = useCallback(
    (patch: Partial<ShopSettings>) => {
      if (roleRef.current === 'staff' && !permissionsRef.current.canEditSettings) {
        showToast('Settings are locked by the Owner.', 'info')
        return
      }
      setSettings((prev) => {
        const next = { ...prev, ...patch }
        // Always persist locally right away so closing/reopening never reverts settings
        void saveSettings(next)
        if (
          userRef.current &&
          (roleRef.current === 'owner' ||
            (roleRef.current === 'staff' && permissionsRef.current.canEditSettings))
        ) {
          if (configPushTimerRef.current) window.clearTimeout(configPushTimerRef.current)
          configPushTimerRef.current = window.setTimeout(() => {
            void saveCloudShopConfig(next).catch(() => {})
          }, 350)
          if (patch.originalLogoUrl && patch.originalLogoUrl !== prev.originalLogoUrl) {
            void saveCloudShopLogo(next.originalLogoUrl).catch(() => {})
          }
        }
        return next
      })
      if (roleRef.current === 'owner' && Array.isArray(patch.salesmen)) {
        const addedNames = patch.salesmen
          .map((n) => n.trim())
          .filter((n) => n && n.toLowerCase() !== 'walk in customer')
        if (addedNames.length > 0) {
          setStaffRoster((prevRoster) => {
            const existing = new Set(prevRoster.map((s) => s.name.trim().toLowerCase()))
            const toAdd: StaffMember[] = []
            for (const name of addedNames) {
              const key = name.toLowerCase()
              if (!existing.has(key)) {
                existing.add(key)
                toAdd.push({
                  id: generateId('stf'),
                  name,
                  role: 'Salesman',
                  active: true,
                  leftAt: null,
                  createdAt: Date.now(),
                })
              }
            }
            if (toAdd.length === 0) return prevRoster
            if (userRef.current) {
              for (const m of toAdd) {
                void saveCloudStaffMember(m).catch(() => {})
              }
            }
            return [...toAdd, ...prevRoster]
          })
        }
      }
    },
    [showToast],
  )

  const insertIntoCart = (prev: CartItem[], newItems: CartItem[], insertAtIndex?: number): CartItem[] => {
    if (typeof insertAtIndex === 'number' && insertAtIndex >= 0 && insertAtIndex <= prev.length) {
      return [...prev.slice(0, insertAtIndex), ...newItems, ...prev.slice(insertAtIndex)]
    }
    return [...prev, ...newItems]
  }

  // Cart Operations — always add as a separate row (never merge duplicates into qty)
  const handleAddCatalogItem = useCallback(
    (item: CatalogItem, insertAtIndex?: number) => {
      const nextRow: CartItem = {
        id: generateId('cart'),
        itemId: item.id,
        barcode: item.barcode || item.sku,
        name: item.name,
        price: item.price,
        purchaseCost: item.purchaseCost,
        qty: 1,
        warranty: item.warranty,
        hasPhoto: item.hasPhoto,
        showWarranty: false,
      }
      setCart((prev) => insertIntoCart(prev, [nextRow], insertAtIndex))
      showToast(
        typeof insertAtIndex === 'number'
          ? `Inserted #${insertAtIndex + 1}: ${item.name}`
          : `Added ${item.name}`,
        'success',
      )
    },
    [showToast],
  )

  const handleAddOutsideItem = useCallback(
    (payload: OutsideItemPayload, insertAtIndex?: number) => {
      const nextRow: CartItem = {
        id: generateId('cart'),
        name: payload.name,
        price: payload.salePrice,
        purchaseCost: payload.purchaseCost,
        qty: payload.qty,
        isOutsideItem: true,
        outsideShopkeeper: payload.shopkeeper,
        outsidePaymentMode: payload.paymentMode,
        outsideBroughtBy: payload.broughtBy,
        outsideReason: payload.reason,
        showWarranty: false,
      }
      setCart((prev) => insertIntoCart(prev, [nextRow], insertAtIndex))
      showToast(
        typeof insertAtIndex === 'number'
          ? `Inserted #${insertAtIndex + 1} Outside Item: ${payload.name} (${payload.paymentMode})`
          : `Added Outside Item: ${payload.name} (${payload.paymentMode})`,
        'success',
      )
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
      insertAtIndex?: number,
    ) => {
      let savedCount = 0
      const updatedItems = items.map((cartItem) => {
        if (saveOptions?.saveToCatalog && !cartItem.itemId && canAddCatalog) {
          const now = Date.now()
          const catItem: CatalogItem = {
            id: generateId('itm'),
            name: cartItem.name,
            category: saveOptions.categoriesById[cartItem.id] || saveOptions.defaultCategory || 'Crockery',
            sku: `BK-${String(now).slice(-4)}-${savedCount + 1}`,
            price: cartItem.price,
            createdAt: now,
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
      setCart((prev) => insertIntoCart(prev, updatedItems, insertAtIndex))
      showToast(
        savedCount > 0
          ? `Added ${items.length} to bill & saved ${savedCount} new item${savedCount > 1 ? 's' : ''} to catalog!`
          : typeof insertAtIndex === 'number'
            ? `Inserted ${items.length} item${items.length > 1 ? 's' : ''} at #${insertAtIndex + 1}`
            : `Added ${items.length} item${items.length > 1 ? 's' : ''} to bill`,
        'success',
      )
    },
    [canAddCatalog, showToast],
  )

  const handleQuickAddItem = useCallback(
    (
      payload: {
        name: string
        price: number
        qty: number
        saveToCatalog: boolean
        category: string
      },
      insertAtIndex?: number,
    ) => {
      let createdCatalogId: string | undefined
      let savedPermanent = false
      if (payload.saveToCatalog) {
        if (!canAddCatalog) {
          showToast('Added to bill (Owner has not enabled Manage Products for this account).', 'info')
        } else {
          const now = Date.now()
          const skuCode = `QK-${now.toString().slice(-4)}`
          const newItem: CatalogItem = {
            id: generateId('itm'),
            barcode: skuCode,
            name: payload.name,
            price: payload.price,
            category: (payload.category || 'General').trim() || 'General',
            sku: skuCode,
            createdAt: now,
            updatedAt: now,
          }
          createdCatalogId = newItem.id
          savedPermanent = true
          setCatalog((prev) => [newItem, ...prev])
          if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void upsertCloudItem(newItem, userRef.current.uid).catch((err) => {
              console.warn('Quick item cloud save failed:', err)
              showToast('Item bill mein add ho gaya, magar cloud save fail hua — net/permission check karein.', 'error')
            })
          }
        }
      }
      const nextRow: CartItem = {
        id: generateId('cart'),
        itemId: createdCatalogId,
        name: payload.name,
        price: payload.price,
        qty: payload.qty,
        showWarranty: false,
      }
      setCart((prev) => insertIntoCart(prev, [nextRow], insertAtIndex))
      showToast(
        savedPermanent
          ? `Added & saved "${payload.name}" to permanent catalog`
          : typeof insertAtIndex === 'number'
            ? `Inserted #${insertAtIndex + 1}: "${payload.name}"`
            : `Added "${payload.name}" to bill`,
        'success',
      )
    },
    [canAddCatalog, showToast],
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

  const handleMoveCartItem = useCallback((fromIndex: number, toIndex: number) => {
    setCart((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev
      }
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }, [])

  const handleRemoveCartItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const handleClearCart = useCallback(() => {
    setCart([])
    setCustomerName('')
    setCustomTotal(null)
    setAdvancePaid(null)
    setIsSplitPayment(false)
    setSplitCash(0)
    setSplitOnline(0)
    showToast('Bill cleared.', 'info')
  }, [showToast])

  // Held Bills Operations
  const handleHoldBill = useCallback(() => {
    if (cart.length === 0 && billScrapItems.length === 0) return
    const nextNum = heldBills.length + 1
    const now = Date.now()
    const splitBreakdown: PaymentEntry[] | undefined =
      isSplitPayment && (splitCash > 0 || splitOnline > 0)
        ? [
            ...(splitCash > 0
              ? [{ id: `held_c_${now}`, source: 'cash' as const, amount: Math.round(splitCash), at: now }]
              : []),
            ...(splitOnline > 0
              ? [{ id: `held_o_${now}`, source: transferChannel, amount: Math.round(splitOnline), at: now }]
              : []),
          ]
        : undefined
    const newHeld: HeldBill = {
      id: generateId('held'),
      ownerId: userRef.current?.uid,
      label: customerName.trim() || `Held Bill #${nextNum}`,
      customerName: customerName.trim(),
      items: cart.map((i) => ({ ...i })),
      paymentMethod: isSplitPayment ? (splitOnline > splitCash ? 'Transfer' : 'Cash') : paymentMethod,
      transferChannel:
        isSplitPayment || paymentMethod === 'Transfer' ? transferChannel : undefined,
      salesman,
      customTotal,
      advancePaid,
      paymentBreakdown: splitBreakdown,
      heldAt: now,
    }
    setHeldBills((prev) => [newHeld, ...prev])
    if (userRef.current && isCloudMember) {
      void upsertCloudHeldBill(newHeld, userRef.current.uid).catch(() => {})
    }
    setCart([])
    setCustomerName('')
    setCustomTotal(null)
    setAdvancePaid(null)
    setIsSplitPayment(false)
    setSplitCash(0)
    setSplitOnline(0)
    showToast(`Bill parked in Held Bills (${newHeld.label})`, 'success')
  }, [cart, billScrapItems.length, heldBills.length, customerName, paymentMethod, transferChannel, isSplitPayment, splitCash, splitOnline, salesman, customTotal, advancePaid, isCloudMember, showToast])

  const handleResumeHeldBill = useCallback(
    (bill: HeldBill) => {
      setHeldBills((prev) => {
        const withoutTarget = prev.filter((b) => b.id !== bill.id)
        if (cart.length > 0) {
          const now = Date.now()
          const splitBreakdown: PaymentEntry[] | undefined =
            isSplitPayment && (splitCash > 0 || splitOnline > 0)
              ? [
                  ...(splitCash > 0
                    ? [{ id: `held_c_${now}`, source: 'cash' as const, amount: Math.round(splitCash), at: now }]
                    : []),
                  ...(splitOnline > 0
                    ? [{ id: `held_o_${now}`, source: transferChannel, amount: Math.round(splitOnline), at: now }]
                    : []),
                ]
              : undefined
          const autoParked: HeldBill = {
            id: generateId('held'),
            ownerId: userRef.current?.uid,
            label: customerName.trim() || `Held Bill #${withoutTarget.length + 1}`,
            customerName: customerName.trim(),
            items: cart.map((i) => ({ ...i })),
            paymentMethod: isSplitPayment ? (splitOnline > splitCash ? 'Transfer' : 'Cash') : paymentMethod,
            transferChannel:
              isSplitPayment || paymentMethod === 'Transfer' ? transferChannel : undefined,
            salesman,
            customTotal,
            advancePaid,
            paymentBreakdown: splitBreakdown,
            heldAt: now,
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
      setTransferChannel(bill.transferChannel || 'bank')
      if (bill.paymentBreakdown && bill.paymentBreakdown.length > 0) {
        const cashSum = bill.paymentBreakdown
          .filter((p) => p.source === 'cash')
          .reduce((s, p) => s + p.amount, 0)
        const onlineEntry = bill.paymentBreakdown.find((p) => p.source !== 'cash')
        const onlineSum = bill.paymentBreakdown
          .filter((p) => p.source !== 'cash')
          .reduce((s, p) => s + p.amount, 0)
        if (cashSum > 0 && onlineSum > 0) {
          setIsSplitPayment(true)
          setSplitCash(cashSum)
          setSplitOnline(onlineSum)
          if (onlineEntry && onlineEntry.source !== 'cash') {
            setTransferChannel(onlineEntry.source)
          }
        } else {
          setIsSplitPayment(false)
          setSplitCash(0)
          setSplitOnline(0)
        }
      } else {
        setIsSplitPayment(false)
        setSplitCash(0)
        setSplitOnline(0)
      }
      setSalesman(bill.salesman || settings.defaultSalesman)
      setCustomTotal(bill.customTotal ?? null)
      setAdvancePaid(bill.advancePaid ?? null)
      showToast(
        cart.length > 0
          ? `Resumed "${bill.customerName || bill.label}" (previous bill held)`
          : `Resumed "${bill.customerName || bill.label}"`,
        'success',
      )
    },
    [cart, customerName, paymentMethod, transferChannel, isSplitPayment, splitCash, splitOnline, salesman, customTotal, advancePaid, settings.defaultSalesman, isCloudMember, showToast],
  )

  const handleCopyBillToRegister = useCallback(
    (receipt: Receipt) => {
      if (isAttendanceOnlyStaff) return
      let parkedPrevious = false
      if (cart.length > 0) {
        parkedPrevious = true
        const autoParked: HeldBill = {
          id: generateId('held'),
          ownerId: userRef.current?.uid,
          label: customerName.trim() || `Auto-Held Bill`,
          customerName: customerName.trim(),
          items: cart.map((i) => ({ ...i })),
          paymentMethod,
          transferChannel: paymentMethod === 'Transfer' ? transferChannel : undefined,
          salesman,
          customTotal,
          advancePaid,
          heldAt: Date.now(),
        }
        setHeldBills((prev) => [autoParked, ...prev])
        if (userRef.current && isCloudMember) {
          void upsertCloudHeldBill(autoParked, userRef.current.uid).catch(() => {})
        }
      }
      const copiedItems: CartItem[] = (receipt.items || []).map((i) => ({
        ...i,
        id: generateId('cart'),
      }))
      const copiedScrap: ScrapLineItem[] = (receipt.scrapItems || []).map((s) => ({
        ...s,
        id: generateId('sc'),
      }))
      const subtotal = Math.round(copiedItems.reduce((s, i) => s + i.price * i.qty, 0))
      const hasCustom = receipt.discount > 0 || receipt.total !== subtotal

      setCart(copiedItems)
      setCustomerName(receipt.customerName || '')
      setCustomerPhone('')
      setPaymentMethod(receipt.paymentMethod || 'Cash')
      setTransferChannel(receipt.transferChannel || 'bank')
      setIsUdhaar(receipt.note === 'Udhaar')
      setSalesman(
        roleRef.current === 'staff'
          ? assignedSalesman || salesman || settings.defaultSalesman
          : receipt.salesman || settings.defaultSalesman,
      )
      setCustomTotal(hasCustom ? receipt.total : null)
      setAdvancePaid(null)
      setBillScrapItems(copiedScrap)
      setCashRefundSource(receipt.cashRefundSource || 'upar_galla')
      setActiveTab('register')
      setRegisterFocusTick((n) => n + 1)
      showToast(
        parkedPrevious
          ? `Copied ${receipt.invoiceNumber} to Invoice (previous bill Held mein save ho gaya)`
          : `Copied ${receipt.invoiceNumber} to Invoice (${copiedItems.length} items)`,
        'success',
      )
    },
    [
      isAttendanceOnlyStaff,
      cart,
      customerName,
      paymentMethod,
      transferChannel,
      salesman,
      customTotal,
      advancePaid,
      isCloudMember,
      assignedSalesman,
      settings.defaultSalesman,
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
    (
      status: ReceiptStatus,
      overrides?: { salesman?: string; customerName?: string; customerPhone?: string },
    ): Receipt => {
      const subtotal = Math.round(cart.reduce((s, i) => s + i.price * i.qty, 0))
      const total = customTotal !== null ? Math.max(0, Math.round(customTotal)) : subtotal
      const discount = total < subtotal ? Math.max(0, subtotal - total) : 0
      const receiptSubtotal = total > subtotal ? total : subtotal

      const scrapCredit = Math.round(
        billScrapItems.reduce((s, sc) => s + Math.max(0, sc.amount || 0), 0),
      )
      const netAfterScrap = Math.max(0, total - scrapCredit)
      const cashRefundToCustomer = Math.max(0, scrapCredit - total)

      const adv =
        advancePaid !== null && advancePaid > 0
          ? Math.min(netAfterScrap, Math.max(0, Math.round(advancePaid)))
          : 0
      const rawSplitCash = Math.max(0, Math.round(splitCash))
      const rawSplitOnline = Math.max(0, Math.round(splitOnline))
      const useSplit = isSplitPayment && !isUdhaar && (rawSplitCash > 0 || rawSplitOnline > 0)
      const splitEnteredTotal = rawSplitCash + rawSplitOnline

      // For split payments: clamp digital & cash so overpaid change is NEVER booked as shop revenue
      const effectiveSplitOnline = useSplit ? Math.min(netAfterScrap, rawSplitOnline) : 0
      const effectiveSplitCash = useSplit
        ? Math.min(Math.max(0, netAfterScrap - effectiveSplitOnline), rawSplitCash)
        : 0

      const rem = useSplit
        ? Math.max(0, netAfterScrap - (effectiveSplitCash + effectiveSplitOnline))
        : isUdhaar
          ? Math.max(0, netAfterScrap - adv)
          : adv > 0
            ? Math.max(0, netAfterScrap - adv)
            : 0
      const paidAmount = useSplit
        ? effectiveSplitCash + effectiveSplitOnline
        : isUdhaar
          ? adv
          : adv > 0
            ? adv
            : netAfterScrap
      const effectiveAdv = useSplit && rem > 0 ? paidAmount : adv

      // True profit calculation across catalog & outside items
      let grossProfit = 0
      let hasAnyCost = false
      for (const i of cart) {
        if (typeof i.purchaseCost === 'number' && Number.isFinite(i.purchaseCost)) {
          hasAnyCost = true
          grossProfit += (i.price - i.purchaseCost) * i.qty
        }
      }
      const profit = hasAnyCost ? Math.round(grossProfit - discount) : undefined

      const now = Date.now()
      const receiptId = generateId('rcp')
      const finalPaymentMethod: PaymentMethod = useSplit
        ? effectiveSplitOnline > effectiveSplitCash
          ? 'Transfer'
          : 'Cash'
        : paymentMethod
      const activeTransferChannel =
        useSplit && effectiveSplitOnline > 0
          ? transferChannel
          : !useSplit && finalPaymentMethod === 'Transfer'
            ? transferChannel
            : undefined
      const autoBreakdown: PaymentEntry[] | undefined = useSplit
        ? [
            ...(effectiveSplitCash > 0
              ? [
                  {
                    id: `${receiptId}_cash`,
                    source: 'cash' as const,
                    amount: effectiveSplitCash,
                    at: now,
                    note: rem > 0 ? 'Split (Cash)' : undefined,
                  },
                ]
              : []),
            ...(effectiveSplitOnline > 0
              ? [
                  {
                    id: `${receiptId}_tr`,
                    source: transferChannel,
                    amount: effectiveSplitOnline,
                    at: now,
                    note: rem > 0 ? 'Split (Online)' : undefined,
                  },
                ]
              : []),
          ]
        : activeTransferChannel && paidAmount > 0
          ? [
              {
                id: `${receiptId}_tr`,
                source: activeTransferChannel,
                amount: paidAmount,
                at: now,
                note: adv > 0 ? 'Advance (Biyana)' : undefined,
              },
            ]
          : undefined

      const finalCustomerName =
        overrides?.customerName !== undefined
          ? overrides.customerName.trim()
          : customerName.trim()
      const finalSalesman =
        overrides?.salesman?.trim() || salesman || settings.salesmen[0] || 'Staff'
      const phoneNote =
        overrides?.customerPhone !== undefined
          ? overrides.customerPhone.trim()
          : customerPhone.trim()
      const noteParts: string[] = []
      if (isUdhaar && rem > 0) noteParts.push('Udhaar')
      if (useSplit && splitEnteredTotal > 0 && rawSplitCash > 0 && rawSplitOnline > 0) {
        noteParts.push('Split')
      }
      if (phoneNote) noteParts.push(`Ph: ${phoneNote}`)

      return {
        id: receiptId,
        invoiceNumber: nextInvoiceNumber,
        createdAt: now,
        createdByUid: userRef.current?.uid,
        customerName: finalCustomerName || undefined,
        salesman: finalSalesman,
        paymentMethod: finalPaymentMethod,
        transferChannel: activeTransferChannel,
        paymentBreakdown: autoBreakdown && autoBreakdown.length > 0 ? autoBreakdown : undefined,
        items: cart.map((i) => ({
          ...i,
          warranty: i.showWarranty && i.warranty?.trim() ? i.warranty.trim() : undefined,
          showWarranty: i.showWarranty && i.warranty?.trim() ? true : undefined,
        })),
        subtotal: receiptSubtotal,
        discount,
        total,
        scrapItems: billScrapItems.length > 0 ? billScrapItems : undefined,
        scrapCredit: scrapCredit > 0 ? scrapCredit : undefined,
        cashRefundToCustomer: cashRefundToCustomer > 0 ? cashRefundToCustomer : undefined,
        cashRefundSource: cashRefundToCustomer > 0 ? cashRefundSource : undefined,
        paidAmount,
        advancePaid: effectiveAdv > 0 ? effectiveAdv : undefined,
        remainingBalance: rem > 0 ? rem : undefined,
        note: noteParts.length > 0 ? noteParts.join(' • ') : undefined,
        profit,
        stockDeducted: true,
        status,
        paperWidthMm: settings.paper.widthMm,
        marginMm: settings.paper.marginMm,
      }
    },
    [
      cart,
      customTotal,
      billScrapItems,
      cashRefundSource,
      advancePaid,
      isUdhaar,
      isSplitPayment,
      splitCash,
      splitOnline,
      nextInvoiceNumber,
      customerName,
      customerPhone,
      salesman,
      paymentMethod,
      transferChannel,
      settings,
    ],
  )

  const recordBillSideEffects = useCallback(
    (receipt: Receipt, phoneHint?: string) => {
      // Auto-record Scrap Exchange into Scrap Inventory (idempotent ID si_ex_${receipt.id}!)
      if (receipt.scrapItems && receipt.scrapItems.length > 0) {
        const totalWeightKg = Number(
          receipt.scrapItems.reduce((s, l) => s + (Number(String(l.weightKg).replace(/,/g, '')) || 0), 0).toFixed(3),
        )
        const totalAmount = receipt.scrapItems.reduce(
          (s, l) => s + (Math.round(Number(String(l.amount).replace(/,/g, ''))) || 0),
          0,
        )
        const intakeRec: ScrapIntakeRecord = {
          id: `si_ex_${receipt.id}`,
          dateKey: getPktDateKey(receipt.createdAt),
          kind: 'exchange',
          receiptId: receipt.id,
          invoiceNumber: receipt.invoiceNumber,
          lines: receipt.scrapItems,
          totalWeightKg,
          totalAmount,
          customerName: receipt.customerName,
          handledBy: receipt.salesman || userRef.current?.displayName || 'Owner',
          createdAt: Date.now(),
        }
        setScrapIntakes((prev) =>
          prev.some((x) => x.id === intakeRec.id) ? prev : [intakeRec, ...prev],
        )
        if (
          userRef.current &&
          (roleRef.current === 'owner' ||
            (roleRef.current === 'staff' && permissionsRef.current.canAddScrapExchange))
        ) {
          void saveCloudScrapIntake(intakeRec).catch((err) => {
            showToast(
              `Scrap stock sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
              'error',
            )
          })
        } else if (userRef.current && roleRef.current === 'staff') {
          showToast(
            'Scrap bill saved — Owner kholte hi Scrap stock mein auto-add ho jayega.',
            'info',
          )
        }
      }

      // Auto-post Udhaar / Remaining Balance into Customer Udhaar Khata (local + Firestore for Owner)
      const due = Math.max(0, receipt.remainingBalance ?? 0)
      const custName = (receipt.customerName || '').trim()
      if (due > 0 && custName) {
        const cleanPhone = (phoneHint || '').trim()
        const existing = customerKhataRef.current.find(
          (c) =>
            (cleanPhone && c.phone && c.phone.replace(/\D/g, '') === cleanPhone.replace(/\D/g, '')) ||
            c.name.trim().toLowerCase() === custName.toLowerCase(),
        )
        const txId = `ctx_${receipt.id}`
        const tx = {
          id: txId,
          type: 'udhaar' as const,
          amount: due,
          note: `Bill #${receipt.invoiceNumber}`,
          at: Date.now(),
        }
        if (existing) {
          if (!existing.transactions.some((t) => t.id === txId)) {
            const updated: CustomerKhataEntry = {
              ...existing,
              phone: existing.phone || cleanPhone,
              totalUdhaar: existing.totalUdhaar + due,
              transactions: [tx, ...existing.transactions],
              updatedAt: Date.now(),
            }
            const nextList = customerKhataRef.current.map((c) => (c.id === existing.id ? updated : c))
            customerKhataRef.current = nextList
            setCustomerKhata(nextList)
            if (userRef.current && roleRef.current === 'owner') {
              void setDoc(doc(db, 'customer_khata', updated.id), updated).catch(() => {
                showToast('Could not sync Customer Udhaar Khata to cloud.', 'error')
              })
            }
          }
        } else {
          const entry: CustomerKhataEntry = {
            id: generateId('ckh'),
            name: custName,
            phone: cleanPhone,
            totalUdhaar: due,
            paymentsReceived: 0,
            transactions: [tx],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          }
          const nextList = [entry, ...customerKhataRef.current]
          customerKhataRef.current = nextList
          setCustomerKhata(nextList)
          if (userRef.current && roleRef.current === 'owner') {
            void setDoc(doc(db, 'customer_khata', entry.id), entry).catch(() => {
              showToast('Could not sync new Customer Udhaar Khata to cloud.', 'error')
            })
          }
        }
      }
    },
    [showToast],
  )

  const commitReceipt = useCallback(
    (receipt: Receipt, clearAfter: boolean) => {
      const phoneSnap = customerPhone.trim()
      setReceipts((prev) => [receipt, ...prev])
      setSettings((prev) => ({ ...prev, nextInvoiceSeq: prev.nextInvoiceSeq + 1 }))
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        void createCloudReceipt(receipt, userRef.current.uid).catch((err) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) return
          showToast(
            `Cloud receipt save error: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
      }

      // 1. Auto stock deduction from Main Shop for non-outside tracked items
      const newMovements: StockMovement[] = []
      const qtyByItemId = new Map<string, number>()
      for (const it of receipt.items) {
        if (it.isOutsideItem || !it.itemId) continue
        qtyByItemId.set(it.itemId, (qtyByItemId.get(it.itemId) ?? 0) + it.qty)
      }
      if (qtyByItemId.size > 0) {
        const nextCatalog = catalogRef.current.map((catItem) => {
          const soldQty = qtyByItemId.get(catItem.id)
          if (!soldQty || !catItem.stockByLocation) return catItem
          const updated: CatalogItem = {
            ...catItem,
            stockByLocation: {
              ...catItem.stockByLocation,
              main: Math.max(0, (catItem.stockByLocation.main || 0) - soldQty),
            },
            updatedAt: Date.now(),
          }
          newMovements.push({
            id: generateId('mov'),
            itemId: catItem.id,
            itemName: catItem.name,
            location: 'main',
            delta: -soldQty,
            reason: 'sale',
            refId: receipt.invoiceNumber,
            actorName: receipt.salesman,
            createdAt: Date.now(),
          })
          if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
            void updateDoc(doc(db, 'items', catItem.id), {
              stockByLocation: updated.stockByLocation,
              updatedAt: updated.updatedAt,
            }).catch(() => {})
          }
          return updated
        })
        catalogRef.current = nextCatalog
        setCatalog(nextCatalog)
        if (newMovements.length > 0) {
          setStockMovements((prev) => [...newMovements, ...prev].slice(0, 500))
        }
      }

      // 2. Log Outside / Market Items to Outside Khata (Cash or Udhaar Payable)
      const newOutside: OutsideEntry[] = []
      for (const it of receipt.items) {
        if (!it.isOutsideItem) continue
        const entry: OutsideEntry = {
          id: generateId('out'),
          shopkeeper: it.outsideShopkeeper || 'Market Cash',
          itemName: it.name,
          salePrice: it.price,
          purchaseCost:
            it.purchaseCost === null || it.purchaseCost === undefined
              ? null
              : Math.max(0, Math.round(it.purchaseCost)),
          qty: it.qty,
          paymentMode: it.outsidePaymentMode || 'Cash',
          broughtBy: it.outsideBroughtBy || receipt.salesman,
          reason: it.outsideReason || '',
          receiptId: receipt.id,
          invoiceNumber: receipt.invoiceNumber,
          settled: (it.outsidePaymentMode || 'Cash') === 'Cash',
          createdAt: Date.now(),
        }
        newOutside.push(entry)
        if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
          void setDoc(doc(db, 'outside_udhaar', entry.id), entry).catch(() => {})
        }
      }
      if (newOutside.length > 0) {
        setOutsideEntries((prev) => [...newOutside, ...prev])
      }

      // 3. Auto-record Scrap Exchange & Customer Udhaar Khata on non-pending bills
      if (receipt.status !== 'Pending Approval') {
        recordBillSideEffects(receipt, phoneSnap)
      }

      if (clearAfter) {
        setCart([])
        setCustomerName('')
        setCustomerPhone('')
        setCustomTotal(null)
        setAdvancePaid(null)
        setIsUdhaar(false)
        setIsSplitPayment(false)
        setSplitCash(0)
        setSplitOnline(0)
        setBillScrapItems([])
        setCashRefundSource('upar_galla')
      }
    },
    [customerPhone, recordBillSideEffects],
  )

  const handleSettleReceiptBalance = useCallback(
    (receipt: Receipt, method: PaymentMethod, splitEntries?: PaymentEntry[]) => {
      const settledAt = Date.now()
      const existingBreakdown = receipt.paymentBreakdown || []
      const newEntries = splitEntries && splitEntries.length > 0 ? splitEntries : []
      const combined = newEntries.length > 0 ? [...existingBreakdown, ...newEntries] : existingBreakdown
      const addedTotal = newEntries.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0)
      const prevDue = Math.max(0, receipt.remainingBalance ?? 0)
      const paidAmount = addedTotal > 0 ? addedTotal : prevDue
      const nextDue = newEntries.length > 0 ? Math.max(0, prevDue - addedTotal) : 0
      const isCleared = nextDue <= 0
      setReceipts((prev) =>
        prev.map((r) =>
          r.id === receipt.id
            ? {
                ...r,
                paymentBreakdown: combined.length > 0 ? combined : r.paymentBreakdown,
                remainingBalance: nextDue,
                balanceSettledAt: isCleared ? settledAt : r.balanceSettledAt,
                balanceSettledMethod: isCleared ? method : r.balanceSettledMethod,
                clearedAt: isCleared ? settledAt : r.clearedAt,
              }
            : r,
        ),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void settleCloudReceiptBalance(receipt.id, method, {
          remainingBalance: nextDue,
          paymentBreakdown: combined.length > 0 ? combined : undefined,
          clearedAt: isCleared ? settledAt : undefined,
        }).catch((err) => {
          showToast(
            `Could not sync balance settlement: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
      }
      // Keep linked Customer Udhaar Khata in sync strictly ONCE (no double-entry)
      if (paidAmount > 0 && roleRef.current === 'owner') {
        const invKey = (receipt.invoiceNumber || '').trim().toLowerCase()
        const linkedCust = customerKhataRef.current.find((c) =>
          c.transactions.some(
            (t) =>
              t.id === `ctx_${receipt.id}` ||
              (t.type === 'udhaar' &&
                invKey &&
                (t.note || '').trim().toLowerCase() === `bill #${invKey}`),
          ),
        )
        if (linkedCust) {
          const payTxId = `ckp_${receipt.id}_${settledAt}`
          const payTx = {
            id: payTxId,
            type: 'payment' as const,
            amount: paidAmount,
            note: `Payment — Bill #${receipt.invoiceNumber} (${method})`,
            at: settledAt,
          }
          const updatedCust: CustomerKhataEntry = {
            ...linkedCust,
            paymentsReceived: linkedCust.paymentsReceived + paidAmount,
            transactions: [payTx, ...linkedCust.transactions],
            updatedAt: settledAt,
          }
          const nextKhata = customerKhataRef.current.map((c) =>
            c.id === linkedCust.id ? updatedCust : c,
          )
          customerKhataRef.current = nextKhata
          setCustomerKhata(nextKhata)
          if (userRef.current) {
            void setDoc(doc(db, 'customer_khata', updatedCust.id), updatedCust).catch(() => {
              showToast('Could not sync Customer Khata payment.', 'error')
            })
          }
        }
      }
      logActivity(
        'Biyana Settlement',
        `${receipt.invoiceNumber}: paid ${paidAmount} (${method}) — ${isCleared ? 'CLEARED 100%' : `Rem ${nextDue}`}`,
        userRef.current?.displayName || 'Owner',
        receipt.invoiceNumber,
      )
      showToast(
        isCleared
          ? `Balance cleared for ${receipt.invoiceNumber}!`
          : `Payment received — baqi Rs. ${nextDue}`,
        'success',
      )
    },
    [logActivity, showToast],
  )

  const handleReceiveCustomerKhataForReceipt = useCallback(
    (
      receipt: Receipt,
      amount: number,
      method: 'Cash' | 'Transfer',
      channel?: AccountChannel,
      trxId?: string,
    ) => {
      const safeAmt = Math.max(0, Math.round(amount))
      if (safeAmt <= 0) return
      const now = Date.now()
      const entry: PaymentEntry = {
        id: generateId('pay'),
        source: method === 'Transfer' ? channel || 'jazzcash' : 'cash',
        amount: safeAmt,
        trxId: trxId || undefined,
        at: now,
        note: 'Khata Wasool',
      }
      handleSettleReceiptBalance(receipt, method, [entry])
    },
    [handleSettleReceiptBalance],
  )

  const handleSaveBill = useCallback(() => {
    if (cart.length === 0 && billScrapItems.length === 0) return
    const receipt = buildCurrentReceipt('Saved')
    if (isUdhaar || (receipt.remainingBalance ?? 0) > 0) {
      const check = validateUdhaarCustomer(receipt.customerName, customerPhone)
      if (!check.ok) {
        showToast(check.message, 'error')
        return
      }
    }
    commitReceipt(receipt, true)
    showToast(`Saved bill ${receipt.invoiceNumber}`, 'success')
  }, [cart.length, billScrapItems.length, buildCurrentReceipt, isUdhaar, customerPhone, commitReceipt, showToast])

  const handlePrintLan = useCallback(
    (
      receiptNode: HTMLElement | null,
      overrides?: { salesman?: string; customerName?: string; customerPhone?: string },
    ) => {
      if (cart.length === 0 && billScrapItems.length === 0) return
      void receiptNode
      const effectiveName =
        overrides?.customerName !== undefined ? overrides.customerName : customerName
      const effectivePhone =
        overrides?.customerPhone !== undefined ? overrides.customerPhone : customerPhone
      // Staff without Direct Print sends bill to Owner for approval before printing
      if (roleRef.current === 'staff' && !permissionsRef.current.canDirectPrint) {
        const reqReceipt = buildCurrentReceipt('Pending Approval', overrides)
        if (isUdhaar || (reqReceipt.remainingBalance ?? 0) > 0) {
          const check = validateUdhaarCustomer(effectiveName, effectivePhone)
          if (!check.ok) {
            showToast(check.message, 'error')
            return
          }
        }
        commitReceipt(reqReceipt, true)
        showToast(
          `Sent ${reqReceipt.invoiceNumber} (${reqReceipt.salesman}) to Owner for approval!`,
          'success',
        )
        return
      }
      const draftReceipt = buildCurrentReceipt('Sent to Print', overrides)
      if (isUdhaar || (draftReceipt.remainingBalance ?? 0) > 0) {
        const check = validateUdhaarCustomer(effectiveName, effectivePhone)
        if (!check.ok) {
          showToast(check.message, 'error')
          return
        }
      }
      commitReceipt(draftReceipt, true)
      if (Capacitor.isNativePlatform()) {
        enqueuePrintJob(draftReceipt)
        showToast(`Saved & printing ${draftReceipt.invoiceNumber}...`, 'success')
      } else {
        printReceiptFromComputer(draftReceipt, settingsRef.current)
        showToast(`Saved & sent ${draftReceipt.invoiceNumber} to printer.`, 'success')
      }
    },
    [
      cart.length,
      billScrapItems.length,
      buildCurrentReceipt,
      isUdhaar,
      customerName,
      customerPhone,
      commitReceipt,
      enqueuePrintJob,
      showToast,
    ],
  )

  useEffect(() => {
    enqueuePrintJobRef.current = enqueuePrintJob
  }, [enqueuePrintJob])

  const pendingReceipts = useMemo(
    () => receipts.filter((r) => !r.deletedAt && r.status === 'Pending Approval'),
    [receipts],
  )

  const handleTallyReceipt = useCallback(
    (receipt: Receipt) => {
      const now = Date.now()
      const actor = userRef.current?.displayName || 'Owner'
      setReceipts((prev) =>
        prev.map((r) => (r.id === receipt.id ? { ...r, talliedBy: actor, talliedAt: now } : r)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateCloudReceiptStatus(receipt.id, receipt.status, {
          talliedBy: actor,
          talliedAt: now,
        }).catch(() => {
          showToast('Could not sync Tally stamp to cloud.', 'error')
        })
      }
      logActivity('Bill Tally', `Tallied ${receipt.salesman}'s pending bill (${receipt.items.length} lines)`, actor, receipt.invoiceNumber)
      showToast(`Tallied ${receipt.salesman}'s bill!`, 'success')
    },
    [logActivity, showToast],
  )

  const handleApproveAndPrint = useCallback(
    async (receipt: Receipt) => {
      setOwnerPinPrompt({
        title: 'Approve & Print Bill',
        subtitle: `Enter Owner 4-digit PIN to approve ${receipt.salesman}'s bill (${receipt.invoiceNumber})`,
        onConfirm: (owner) => {
          setOwnerPinPrompt(null)
          const approvedReceipt: Receipt = {
            ...receipt,
            status: 'Approved',
            approvedBy: owner.ownerName,
            approvedByOwnerId: owner.ownerId,
            approvedAt: owner.timestamp,
          }
          setReceipts((prev) =>
            prev.map((r) => (r.id === receipt.id ? approvedReceipt : r)),
          )
          if (userRef.current && roleRef.current === 'owner') {
            void updateCloudReceiptStatus(receipt.id, 'Approved', {
              approvedBy: owner.ownerName,
              approvedByOwnerId: owner.ownerId,
              approvedAt: owner.timestamp,
            }).catch((err) => {
              showToast(
                `Approval sync error: ${err instanceof Error ? err.message : 'Check connection'}`,
                'error',
              )
            })
          }
          recordBillSideEffects(approvedReceipt)
          logActivity(
            'Bill Approve',
            `Approved & printed ${receipt.salesman}'s bill (Rs. ${receipt.total})`,
            owner.ownerName,
            receipt.invoiceNumber,
            owner.ownerId,
          )
          if (settingsRef.current.approvalPrintTarget === 'staff-phone') {
            showToast(`Approved by ${owner.ownerName} — staff phone will auto-print!`, 'success')
            return
          }
          if (Capacitor.isNativePlatform()) {
            enqueuePrintJob(approvedReceipt)
          } else {
            printReceiptFromComputer(approvedReceipt, settingsRef.current)
            showToast(`Approved by ${owner.ownerName} & printing ${receipt.invoiceNumber}!`, 'success')
          }
        },
      })
    },
    [enqueuePrintJob, logActivity, recordBillSideEffects, showToast],
  )

  const handleApproveOnly = useCallback(
    (receipt: Receipt) => {
      setOwnerPinPrompt({
        title: 'Approve Bill (No Print)',
        subtitle: `Enter Owner 4-digit PIN to approve ${receipt.invoiceNumber}`,
        onConfirm: (owner) => {
          setOwnerPinPrompt(null)
          const approvedReceipt: Receipt = {
            ...receipt,
            status: 'Approved',
            approvedBy: owner.ownerName,
            approvedByOwnerId: owner.ownerId,
            approvedAt: owner.timestamp,
          }
          setReceipts((prev) =>
            prev.map((r) => (r.id === receipt.id ? approvedReceipt : r)),
          )
          if (userRef.current && roleRef.current === 'owner') {
            void updateCloudReceiptStatus(receipt.id, 'Approved', {
              approvedBy: owner.ownerName,
              approvedByOwnerId: owner.ownerId,
              approvedAt: owner.timestamp,
            }).catch((err) => {
              showToast(
                `Approval sync error: ${err instanceof Error ? err.message : 'Check connection'}`,
                'error',
              )
            })
          }
          recordBillSideEffects(approvedReceipt)
          logActivity(
            'Bill Approve',
            `Approved ${receipt.salesman}'s bill without print (Rs. ${receipt.total})`,
            owner.ownerName,
            receipt.invoiceNumber,
            owner.ownerId,
          )
          showToast(`Approved by ${owner.ownerName} (${receipt.invoiceNumber})`, 'success')
        },
      })
    },
    [logActivity, recordBillSideEffects, showToast],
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
      if (cart.length === 0 && billScrapItems.length === 0) return
      const draftReceipt = buildCurrentReceipt('Shared')
      if (isUdhaar || (draftReceipt.remainingBalance ?? 0) > 0) {
        const check = validateUdhaarCustomer(draftReceipt.customerName, customerPhone)
        if (!check.ok) {
          showToast(check.message, 'error')
          return
        }
      }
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
    [
      cart.length,
      billScrapItems.length,
      buildCurrentReceipt,
      isUdhaar,
      customerPhone,
      settings,
      commitReceipt,
      showToast,
    ],
  )

  // Past Receipt Actions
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
        showToast('Only the Owner can cancel/delete receipts.', 'info')
        return
      }
      const now = Date.now()
      const deletedBy = userRef.current?.displayName || 'Owner'
      setReceipts((prev) =>
        prev.map((r) => (r.id === id ? { ...r, deletedAt: now, deletedBy } : r)),
      )
      // Reverse any linked Scrap Exchange intake so no ghost scrap weight remains
      const exId = `si_ex_${id}`
      setScrapIntakes((prev) =>
        prev.map((si) => (si.id === exId ? { ...si, deletedAt: now } : si)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void softDeleteCloudReceipt(id, deletedBy).catch((err) => {
          showToast(
            `Cloud delete error: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
        void softDeleteCloudScrapIntake(exId).catch(() => {})
      }
      showToast('Bill moved to Cancelled / Trash.', 'info')
    },
    [cloudRole, showToast],
  )

  const handleRestoreReceipt = useCallback(
    (id: string) => {
      setReceipts((prev) => prev.map((r) => (r.id === id ? { ...r, deletedAt: null } : r)))
      const exId = `si_ex_${id}`
      setScrapIntakes((prev) =>
        prev.map((si) => (si.id === exId ? { ...si, deletedAt: null } : si)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void restoreCloudReceipt(id).catch(() => {})
        void restoreCloudScrapIntake(exId).catch(() => {})
      }
      showToast('Bill & scrap restored from Trash!', 'success')
    },
    [showToast],
  )

  const handlePermanentDeleteReceipt = useCallback(
    (id: string) => {
      if (roleRef.current !== 'owner') {
        showToast('Sirf Owner bill permanently remove kar sakta hai.', 'error')
        return
      }
      const target = receipts.find((r) => r.id === id)
      const exId = `si_ex_${id}`
      setReceipts((prev) => prev.filter((r) => r.id !== id))
      setScrapIntakes((prev) => prev.filter((si) => si.id !== exId))
      if (userRef.current) {
        void deleteCloudReceipt(id).catch((err) => {
          showToast(
            `Bill delete sync error: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
        void deleteDoc(doc(db, 'scrap_intakes', exId)).catch(() => {})
      }
      logActivity(
        'Permanent Delete Bill',
        `Permanently deleted bill ${target?.invoiceNumber || id}`,
        userRef.current?.displayName || 'Owner',
        id,
      )
      showToast(`${target?.invoiceNumber || 'Bill'} permanently delete ho gaya.`, 'info')
    },
    [logActivity, receipts, showToast],
  )

  const handleEmptyTrashReceipts = useCallback(() => {
    if (roleRef.current !== 'owner') {
      showToast('Sirf Owner Trash empty kar sakta hai.', 'error')
      return
    }
    const deleted = receipts.filter((r) => Boolean(r.deletedAt))
    if (deleted.length === 0) return
    const deletedIds = new Set(deleted.map((r) => r.id))
    const deletedExIds = new Set(deleted.map((r) => `si_ex_${r.id}`))
    setReceipts((prev) => prev.filter((r) => !deletedIds.has(r.id)))
    setScrapIntakes((prev) => prev.filter((si) => !deletedExIds.has(si.id)))
    if (userRef.current) {
      let failed = 0
      void Promise.all(
        deleted.map(async (r) => {
          try {
            await deleteCloudReceipt(r.id)
          } catch {
            failed += 1
          }
          await deleteDoc(doc(db, 'scrap_intakes', `si_ex_${r.id}`)).catch(() => {})
        }),
      ).then(() => {
        if (failed > 0) {
          showToast(`${failed} bills cloud se delete nahi hue — internet check karein.`, 'error')
        }
      })
    }
    logActivity(
      'Empty Bills Trash',
      `Permanently deleted ${deleted.length} cancelled bill(s)`,
      userRef.current?.displayName || 'Owner',
    )
    showToast(`${deleted.length} cancelled bill(s) permanently delete ho gaye.`, 'info')
  }, [logActivity, receipts, showToast])

  const handleRequestEditReceipt = useCallback(
    (receipt: Receipt) => {
      if (roleRef.current !== 'owner') {
        showToast('Only the Owner can edit receipts.', 'info')
        return
      }
      const dk = getPktDateKey(receipt.createdAt)
      const isLocked = dayLocks.some((d) => d.dateKey === dk && d.locked)
      if (isLocked) {
        setOwnerPinPrompt({
          title: 'Day Locked — Edit Sale',
          subtitle: `${dk} locked hai. ${receipt.invoiceNumber} edit karne ke liye 4-digit Owner PIN dalein.`,
          onConfirm: () => {
            setOwnerPinPrompt(null)
            setEditingReceipt(receipt)
          },
        })
        return
      }
      setEditingReceipt(receipt)
    },
    [dayLocks, showToast],
  )

  const handleSaveEditedReceipt = useCallback(
    (updated: Receipt) => {
      const original = receipts.find((r) => r.id === updated.id)
      if (!original) {
        setEditingReceipt(null)
        return
      }

      // 1. Update receipt locally + in Firestore (preserving immutable id, createdByUid, createdAt, invoiceNumber)
      setReceipts((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      if (userRef.current && roleRef.current === 'owner') {
        const originalUid = original.createdByUid || userRef.current.uid
        void createCloudReceipt(updated, originalUid).catch((err) => {
          showToast(
            `Edit receipt cloud error: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
      }

      // 2. Adjust Main Shop stock delta cleanly for tracked catalog items
      const oldQtyById = new Map<string, number>()
      for (const it of original.items) {
        if (it.isOutsideItem || !it.itemId) continue
        oldQtyById.set(it.itemId, (oldQtyById.get(it.itemId) ?? 0) + it.qty)
      }
      const newQtyById = new Map<string, number>()
      for (const it of updated.items) {
        if (it.isOutsideItem || !it.itemId) continue
        newQtyById.set(it.itemId, (newQtyById.get(it.itemId) ?? 0) + it.qty)
      }
      const affectedIds = new Set([...oldQtyById.keys(), ...newQtyById.keys()])
      const stockDeltas = new Map<string, number>()
      for (const itemId of affectedIds) {
        const delta = (oldQtyById.get(itemId) ?? 0) - (newQtyById.get(itemId) ?? 0)
        if (delta !== 0) stockDeltas.set(itemId, delta)
      }
      if (stockDeltas.size > 0) {
        const nextCatalog = catalogRef.current.map((catItem) => {
          const delta = stockDeltas.get(catItem.id)
          if (!delta || !catItem.stockByLocation) return catItem
          const patched: CatalogItem = {
            ...catItem,
            stockByLocation: {
              ...catItem.stockByLocation,
              main: Math.max(0, (catItem.stockByLocation.main || 0) + delta),
            },
            updatedAt: Date.now(),
          }
          if (userRef.current && roleRef.current === 'owner') {
            void updateDoc(doc(db, 'items', catItem.id), {
              stockByLocation: patched.stockByLocation,
              updatedAt: patched.updatedAt,
            }).catch(() => {})
          }
          return patched
        })
        catalogRef.current = nextCatalog
        setCatalog(nextCatalog)
      }

      // 3. Immediately sync linked Scrap Exchange intake (si_ex_${updated.id}) — preserves original createdAt!
      const exId = `si_ex_${updated.id}`
      const existingIntake = scrapIntakes.find((si) => si.id === exId)
      const nextScrapLines = updated.scrapItems || []
      if (nextScrapLines.length > 0 && updated.status !== 'Pending Approval' && updated.status !== 'Rejected') {
        const totalWeightKg = Number(
          nextScrapLines.reduce((s, l) => s + (Number(String(l.weightKg).replace(/,/g, '')) || 0), 0).toFixed(3),
        )
        const totalAmount = nextScrapLines.reduce(
          (s, l) => s + (Math.round(Number(String(l.amount).replace(/,/g, ''))) || 0),
          0,
        )
        const nextIntake: ScrapIntakeRecord = {
          id: exId,
          dateKey: existingIntake?.dateKey || getPktDateKey(updated.createdAt),
          kind: 'exchange',
          receiptId: updated.id,
          invoiceNumber: updated.invoiceNumber,
          lines: nextScrapLines,
          totalWeightKg,
          totalAmount,
          customerName: updated.customerName,
          handledBy: updated.salesman || existingIntake?.handledBy || userRef.current?.displayName || 'Owner',
          createdAt: existingIntake?.createdAt || updated.approvedAt || updated.createdAt || Date.now(),
          deletedAt: null,
        }
        setScrapIntakes((prev) =>
          prev.some((x) => x.id === exId)
            ? prev.map((x) => (x.id === exId ? nextIntake : x))
            : [nextIntake, ...prev],
        )
        if (userRef.current && roleRef.current === 'owner') {
          void saveCloudScrapIntake(nextIntake).catch((err) => {
            showToast(
              `Scrap update sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
              'error',
            )
          })
        }
      } else if (existingIntake && !existingIntake.deletedAt) {
        const delAt = Date.now()
        setScrapIntakes((prev) => prev.map((si) => (si.id === exId ? { ...si, deletedAt: delAt } : si)))
        if (userRef.current && roleRef.current === 'owner') {
          void softDeleteCloudScrapIntake(exId).catch((err) => {
            showToast(
              `Scrap remove sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
              'error',
            )
          })
        }
      }

      logActivity(
        'Bill Edit',
        `${updated.invoiceNumber}: Rs.${original.total} -> Rs.${updated.total} | Scrap Rs.${original.scrapCredit || 0} -> Rs.${updated.scrapCredit || 0}`,
        userRef.current?.displayName || 'Owner',
        updated.invoiceNumber,
      )
      setEditingReceipt(null)
      showToast(`Bill ${updated.invoiceNumber} update ho gaya! (Stock & Scrap synced)`, 'success')
    },
    [receipts, scrapIntakes, logActivity, showToast],
  )

  // Product Categories & Sub-Categories (Owner/canEditSettings persist to shared config/shop)
  const categoryDefs = useMemo<ProductCategory[]>(() => {
    const norm = (s: string) => s.trim().toLowerCase()
    const base: ProductCategory[] = Array.isArray(settings.categories)
      ? settings.categories.map((c) => ({
          name: c.name.trim(),
          subCategories: [...(c.subCategories || [])],
        }))
      : DEFAULT_CATEGORIES.map((name) => ({ name, subCategories: [] }))

    const byKey = new Map<string, ProductCategory>()
    for (const c of base) {
      if (!c.name) continue
      byKey.set(norm(c.name), c)
    }
    // Ensure categories/sub-categories currently used by active products are always visible
    for (const item of catalog) {
      if (item.deletedAt) continue
      const cName = (item.category || 'General').trim()
      if (!cName) continue
      const cKey = norm(cName)
      let entry = byKey.get(cKey)
      if (!entry) {
        entry = { name: cName, subCategories: [] }
        byKey.set(cKey, entry)
        base.push(entry)
      }
      const sName = item.subCategory?.trim()
      if (sName && !entry.subCategories.some((x) => norm(x) === norm(sName))) {
        entry.subCategories.push(sName)
      }
    }
    return base
  }, [settings.categories, catalog])

  const companyDefs = useMemo<string[]>(() => {
    const seen = new Set<string>()
    const out: string[] = []
    const push = (val?: string) => {
      const clean = (val || '').trim()
      if (!clean) return
      const key = clean.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      out.push(clean)
    }
    if (Array.isArray(settings.companies)) {
      for (const c of settings.companies) push(c)
    }
    for (const item of catalog) {
      if (!item.deletedAt) push(item.company)
    }
    return out
  }, [settings.companies, catalog])

  const handleAddCompany = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 80)
      if (!clean) return
      if (roleRef.current === 'staff' && !permissionsRef.current.canEditSettings) {
        showToast('Company list edit karne ke liye Owner permission chahiye.', 'error')
        return
      }
      const key = clean.toLowerCase()
      if (companyDefs.some((c) => c.trim().toLowerCase() === key)) {
        return
      }
      const nextCompanies = [...companyDefs, clean].slice(0, 200)
      setSettings((prev) => {
        const next = { ...prev, companies: nextCompanies }
        void saveSettings(next)
        if (userRef.current) {
          void saveCloudShopConfig(next).catch((err) => {
            console.warn('Company config sync failed:', err)
          })
        }
        return next
      })
      showToast(`Company added: ${clean}`, 'success')
    },
    [companyDefs, showToast],
  )

  const persistCategories = useCallback(
    (nextCats: ProductCategory[]) => {
      if (roleRef.current === 'staff' && !permissionsRef.current.canEditSettings) {
        showToast('Categories edit karne ke liye Owner permission chahiye.', 'error')
        return false
      }
      setSettings((prev) => {
        const next = { ...prev, categories: nextCats }
        void saveSettings(next)
        if (userRef.current) {
          void saveCloudShopConfig(next).catch((err) => {
            console.warn('Category config sync failed:', err)
          })
        }
        return next
      })
      return true
    },
    [showToast],
  )

  const handleAddCategory = useCallback(
    (name: string) => {
      const clean = name.trim()
      if (!clean) return
      const key = clean.toLowerCase()
      if (categoryDefs.some((c) => c.name.trim().toLowerCase() === key)) {
        showToast(`"${clean}" pehle se maujood hai.`, 'info')
        return
      }
      const nextCats = [...categoryDefs, { name: clean, subCategories: [] }]
      if (persistCategories(nextCats)) {
        showToast(`Category added: ${clean}`, 'success')
      }
    },
    [categoryDefs, persistCategories, showToast],
  )

  const handleRenameCategory = useCallback(
    (oldName: string, newName: string) => {
      const cleanNew = newName.trim()
      const oldKey = oldName.trim().toLowerCase()
      const newKey = cleanNew.toLowerCase()
      if (!cleanNew || oldKey === newKey) return
      const targetExists = categoryDefs.some((c) => c.name.trim().toLowerCase() === newKey)
      const oldEntry = categoryDefs.find((c) => c.name.trim().toLowerCase() === oldKey)
      const nextCats: ProductCategory[] = []
      for (const c of categoryDefs) {
        const k = c.name.trim().toLowerCase()
        if (k === oldKey) {
          if (!targetExists) {
            nextCats.push({ ...c, name: cleanNew })
          }
          continue
        }
        if (k === newKey && oldEntry) {
          const mergedSubs = Array.from(new Set([...c.subCategories, ...oldEntry.subCategories]))
          nextCats.push({ ...c, subCategories: mergedSubs })
          continue
        }
        nextCats.push(c)
      }
      if (!persistCategories(nextCats)) return

      const now = Date.now()
      const changed: CatalogItem[] = []
      setCatalog((prev) =>
        prev.map((it) => {
          if (it.deletedAt || (it.category || 'General').trim().toLowerCase() !== oldKey) return it
          const updated = { ...it, category: cleanNew, updatedAt: now }
          changed.push(updated)
          return updated
        }),
      )
      if (userRef.current) {
        for (const it of changed) {
          void upsertCloudItem(it, userRef.current.uid, true).catch(() => {})
        }
      }
      showToast(`"${oldName}" → "${cleanNew}" (${changed.length} items updated)`, 'success')
    },
    [categoryDefs, persistCategories, showToast],
  )

  const handleDeleteCategory = useCallback(
    (name: string) => {
      const key = name.trim().toLowerCase()
      const fallback = 'General'
      let nextCats = categoryDefs.filter((c) => c.name.trim().toLowerCase() !== key)
      const affectedCount = catalog.filter(
        (it) => !it.deletedAt && (it.category || 'General').trim().toLowerCase() === key,
      ).length
      if (
        affectedCount > 0 &&
        key !== fallback.toLowerCase() &&
        !nextCats.some((c) => c.name.trim().toLowerCase() === fallback.toLowerCase())
      ) {
        nextCats = [...nextCats, { name: fallback, subCategories: [] }]
      }
      if (!persistCategories(nextCats)) return

      if (affectedCount > 0 && key !== fallback.toLowerCase()) {
        const now = Date.now()
        const changed: CatalogItem[] = []
        setCatalog((prev) =>
          prev.map((it) => {
            if (it.deletedAt || (it.category || 'General').trim().toLowerCase() !== key) return it
            const updated = { ...it, category: fallback, subCategory: undefined, updatedAt: now }
            changed.push(updated)
            return updated
          }),
        )
        if (userRef.current) {
          for (const it of changed) {
            void upsertCloudItem(it, userRef.current.uid, true).catch(() => {})
          }
        }
      }
      showToast(
        affectedCount > 0
          ? `"${name}" deleted — ${affectedCount} items shifted to General.`
          : `"${name}" deleted.`,
        'info',
      )
    },
    [catalog, categoryDefs, persistCategories, showToast],
  )

  const handleAddSubCategory = useCallback(
    (catName: string, subName: string) => {
      const cleanCat = catName.trim() || 'General'
      const cleanSub = subName.trim()
      if (!cleanSub) return
      const catKey = cleanCat.toLowerCase()
      const subKey = cleanSub.toLowerCase()
      let found = false
      const nextCats = categoryDefs.map((c) => {
        if (c.name.trim().toLowerCase() !== catKey) return c
        found = true
        if (c.subCategories.some((s) => s.trim().toLowerCase() === subKey)) return c
        return { ...c, subCategories: [...c.subCategories, cleanSub] }
      })
      if (!found) {
        nextCats.push({ name: cleanCat, subCategories: [cleanSub] })
      }
      if (persistCategories(nextCats)) {
        showToast(`Sub-category added: ${cleanSub}`, 'success')
      }
    },
    [categoryDefs, persistCategories, showToast],
  )

  const handleRenameSubCategory = useCallback(
    (catName: string, oldSub: string, newSub: string) => {
      const catKey = catName.trim().toLowerCase()
      const oldKey = oldSub.trim().toLowerCase()
      const cleanNew = newSub.trim()
      if (!cleanNew || oldKey === cleanNew.toLowerCase()) return
      const nextCats = categoryDefs.map((c) => {
        if (c.name.trim().toLowerCase() !== catKey) return c
        const renamed = Array.from(
          new Set(
            c.subCategories.map((s) => (s.trim().toLowerCase() === oldKey ? cleanNew : s)),
          ),
        )
        return { ...c, subCategories: renamed }
      })
      if (!persistCategories(nextCats)) return

      const now = Date.now()
      const changed: CatalogItem[] = []
      setCatalog((prev) =>
        prev.map((it) => {
          if (
            it.deletedAt ||
            (it.category || 'General').trim().toLowerCase() !== catKey ||
            (it.subCategory || '').trim().toLowerCase() !== oldKey
          ) {
            return it
          }
          const updated = { ...it, subCategory: cleanNew, updatedAt: now }
          changed.push(updated)
          return updated
        }),
      )
      if (userRef.current) {
        for (const it of changed) {
          void upsertCloudItem(it, userRef.current.uid, true).catch(() => {})
        }
      }
      showToast(`"${oldSub}" → "${cleanNew}"`, 'success')
    },
    [categoryDefs, persistCategories, showToast],
  )

  const handleDeleteSubCategory = useCallback(
    (catName: string, subName: string) => {
      const catKey = catName.trim().toLowerCase()
      const subKey = subName.trim().toLowerCase()
      const nextCats = categoryDefs.map((c) => {
        if (c.name.trim().toLowerCase() !== catKey) return c
        return { ...c, subCategories: c.subCategories.filter((s) => s.trim().toLowerCase() !== subKey) }
      })
      if (!persistCategories(nextCats)) return

      const now = Date.now()
      const changed: CatalogItem[] = []
      setCatalog((prev) =>
        prev.map((it) => {
          if (
            it.deletedAt ||
            (it.category || 'General').trim().toLowerCase() !== catKey ||
            (it.subCategory || '').trim().toLowerCase() !== subKey
          ) {
            return it
          }
          const updated = { ...it, subCategory: undefined, updatedAt: now }
          changed.push(updated)
          return updated
        }),
      )
      if (userRef.current) {
        for (const it of changed) {
          void upsertCloudItem(it, userRef.current.uid, true).catch(() => {})
        }
      }
      showToast(`Sub-category "${subName}" deleted.`, 'info')
    },
    [categoryDefs, persistCategories, showToast],
  )

  // Catalog Actions (Owner or staff granted specific catalog permissions)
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

  const handleRapidScanItem = useCallback(
    (item: CatalogItem, openingDelta: number, location: StockLocationId) => {
      if (!canAddCatalog && !canEditCatalog) {
        showToast('Owner has not allowed inventory editing.', 'info')
        return
      }
      const exists = catalog.some((i) => i.id === item.id)
      setCatalog((prev) => {
        const found = prev.some((i) => i.id === item.id)
        return found ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev]
      })
      if (openingDelta > 0) {
        const mov: StockMovement = {
          id: generateId('mov'),
          itemId: item.id,
          itemName: item.name,
          location,
          delta: openingDelta,
          reason: 'opening',
          actorName: salesman || 'Owner',
          createdAt: Date.now(),
        }
        setStockMovements((prev) => [mov, ...prev].slice(0, 500))
      }
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        void upsertCloudItem(item, userRef.current.uid, exists).catch(() => {})
      }
    },
    [catalog, canAddCatalog, canEditCatalog, salesman, showToast],
  )

  const handleBulkSaveCatalogItems = useCallback(
    (newItems: CatalogItem[], location?: StockLocationId) => {
      if (!canAddCatalog) {
        showToast('Owner has not allowed adding catalog items for this account.', 'info')
        return
      }
      if (newItems.length === 0) return
      setCatalog((prev) => [...newItems, ...prev])
      if (location) {
        const movs: StockMovement[] = newItems
          .filter((i) => (i.stockByLocation?.[location] || 0) > 0)
          .map((i) => ({
            id: generateId('mov'),
            itemId: i.id,
            itemName: i.name,
            location,
            delta: i.stockByLocation?.[location] || 0,
            reason: 'opening',
            note: 'CSV Import',
            actorName: salesman || 'Owner',
            createdAt: Date.now(),
          }))
        if (movs.length > 0) setStockMovements((prev) => [...movs, ...prev].slice(0, 500))
      }
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        const uid = userRef.current.uid
        for (const item of newItems) {
          void upsertCloudItem(item, uid, false).catch(() => {})
        }
      }
      showToast(
        `Saved ${newItems.length} item${newItems.length > 1 ? 's' : ''} to Inventory!`,
        'success',
      )
    },
    [canAddCatalog, salesman, showToast],
  )

  const handleDeleteCatalogItem = useCallback(
    (id: string) => {
      if (!canDeleteCatalog) {
        showToast('Owner has not allowed deleting catalog items for this account.', 'info')
        return
      }
      const deletedBy = userRef.current?.displayName || 'Owner'
      const now = Date.now()
      const existing = catalogRef.current.find((i) => i.id === id)
      if (!existing) return
      const target: CatalogItem = { ...existing, deletedAt: now, deletedBy, updatedAt: now }
      const nextCatalog = catalogRef.current.map((i) => (i.id === id ? target : i))
      catalogRef.current = nextCatalog
      setCatalog(nextCatalog)
      if (userRef.current && (roleRef.current === 'owner' || roleRef.current === 'staff')) {
        void updateDoc(doc(db, 'items', target.id), {
          deletedAt: target.deletedAt,
          deletedBy: target.deletedBy,
          updatedAt: target.updatedAt,
        }).catch(() => {
          showToast('Cloud delete sync failed.', 'error')
        })
      }
      showToast('Product moved to Trash.', 'info')
    },
    [canDeleteCatalog, showToast],
  )

  const handleRestoreCatalogItem = useCallback(
    (id: string) => {
      const existing = catalogRef.current.find((i) => i.id === id)
      if (!existing) return
      const target: CatalogItem = { ...existing, deletedAt: null, updatedAt: Date.now() }
      const nextCatalog = catalogRef.current.map((i) => (i.id === id ? target : i))
      catalogRef.current = nextCatalog
      setCatalog(nextCatalog)
      if (userRef.current && roleRef.current === 'owner') {
        void upsertCloudItem(target, userRef.current.uid, true).catch(() => {
          showToast('Cloud restore sync failed.', 'error')
        })
      }
      showToast('Product restored from Trash!', 'success')
    },
    [showToast],
  )

  const handlePermanentDeleteItem = useCallback(
    (id: string) => {
      if (roleRef.current !== 'owner') {
        showToast('Sirf Owner product permanently remove kar sakta hai.', 'error')
        return
      }
      const existing = catalogRef.current.find((i) => i.id === id)
      const nextCatalog = catalogRef.current.filter((i) => i.id !== id)
      catalogRef.current = nextCatalog
      setCatalog(nextCatalog)
      void deleteLocalItemPhoto(id).catch(() => {})
      if (userRef.current) {
        void deleteCloudItem(id).catch((err) => {
          showToast(
            `Product delete sync error: ${err instanceof Error ? err.message : 'Check connection'}`,
            'error',
          )
        })
        void deleteDoc(doc(db, 'item_photos', id)).catch(() => {})
      }
      logActivity(
        'Permanent Delete Product',
        `Permanently deleted product "${existing?.name || id}"`,
        userRef.current?.displayName || 'Owner',
        id,
      )
      showToast(`${existing?.name || 'Product'} permanently delete ho gaya.`, 'info')
    },
    [logActivity, showToast],
  )

  const handleEmptyTrashItems = useCallback(() => {
    if (roleRef.current !== 'owner') {
      showToast('Sirf Owner Trash empty kar sakta hai.', 'error')
      return
    }
    const deleted = catalogRef.current.filter((i) => Boolean(i.deletedAt))
    if (deleted.length === 0) return
    const deletedIds = new Set(deleted.map((i) => i.id))
    const nextCatalog = catalogRef.current.filter((i) => !deletedIds.has(i.id))
    catalogRef.current = nextCatalog
    setCatalog(nextCatalog)
    for (const item of deleted) {
      void deleteLocalItemPhoto(item.id).catch(() => {})
    }
    if (userRef.current) {
      let failed = 0
      void Promise.all(
        deleted.map(async (item) => {
          try {
            await deleteCloudItem(item.id)
          } catch {
            failed += 1
          }
          await deleteDoc(doc(db, 'item_photos', item.id)).catch(() => {})
        }),
      ).then(() => {
        if (failed > 0) {
          showToast(`${failed} products cloud se delete nahi hue — internet check karein.`, 'error')
        }
      })
    }
    logActivity(
      'Empty Products Trash',
      `Permanently deleted ${deleted.length} deleted product(s)`,
      userRef.current?.displayName || 'Owner',
    )
    showToast(`${deleted.length} deleted product(s) permanently delete ho gaye.`, 'info')
  }, [logActivity, showToast])

  // --- Module Handlers ---
  const handleExecuteTransfer = useCallback(
    (transfer: StockTransfer) => {
      const existing = catalogRef.current.find((item) => item.id === transfer.itemId)
      const now = Date.now()
      let updatedItem: CatalogItem | undefined
      if (existing) {
        const st = existing.stockByLocation || { main: 0, godown: 0, branch2: 0 }
        updatedItem = {
          ...existing,
          stockByLocation: {
            ...st,
            [transfer.from]: Math.max(0, (st[transfer.from] || 0) - transfer.qty),
            [transfer.to]: (st[transfer.to] || 0) + transfer.qty,
          },
          updatedAt: now,
        }
        const nextCatalog = catalogRef.current.map((i) => (i.id === existing.id ? updatedItem! : i))
        catalogRef.current = nextCatalog
        setCatalog(nextCatalog)
      }
      setStockTransfers((prev) => [transfer, ...prev])
      const movOut: StockMovement = {
        id: generateId('mov'),
        itemId: transfer.itemId,
        itemName: transfer.itemName,
        location: transfer.from,
        delta: -transfer.qty,
        reason: 'transfer-out',
        refId: transfer.id,
        actorName: transfer.actorName,
        createdAt: transfer.createdAt,
      }
      const movIn: StockMovement = {
        id: generateId('mov'),
        itemId: transfer.itemId,
        itemName: transfer.itemName,
        location: transfer.to,
        delta: transfer.qty,
        reason: 'transfer-in',
        refId: transfer.id,
        actorName: transfer.actorName,
        createdAt: transfer.createdAt,
      }
      setStockMovements((prev) => [movIn, movOut, ...prev].slice(0, 500))
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessTransfers)
      ) {
        void setDoc(doc(db, 'stock_transfers', transfer.id), transfer).catch(() => {})
        if (updatedItem) {
          void updateDoc(doc(db, 'items', updatedItem.id), {
            stockByLocation: updatedItem.stockByLocation,
            updatedAt: updatedItem.updatedAt,
          }).catch(() => {})
        }
      }
      showToast(`Transferred ${transfer.qty} pcs of ${transfer.itemName}!`, 'success')
    },
    [showToast],
  )

  const handleToggleOutsideSettled = useCallback(
    (id: string, settled: boolean) => {
      const settledAt = settled ? Date.now() : undefined
      setOutsideEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, settled, settledAt } : e)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateDoc(doc(db, 'outside_udhaar', id), {
          settled,
          settledAt: settledAt ?? null,
        }).catch(() => {})
      }
      showToast(settled ? 'Marked Outside Udhaar as Paid.' : 'Reopened Udhaar.', 'info')
    },
    [showToast],
  )

  const handleUpdateOutsideCost = useCallback(
    (id: string, purchaseCost: number | null) => {
      setOutsideEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, purchaseCost } : e)),
      )
      if (userRef.current && roleRef.current === 'owner') {
        void updateDoc(doc(db, 'outside_udhaar', id), { purchaseCost }).catch(() => {})
      }
    },
    [],
  )

  const handleAddDadaAbuEntry = useCallback(
    (entry: DadaAbuEntry) => {
      setDadaAbuEntries((prev) => [entry, ...prev])
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessDadaAbu)
      ) {
        void setDoc(doc(db, 'dada_abu_entries', entry.id), entry).catch(() => {})
      }
      showToast('Added Dada Abu Khata entry.', 'success')
    },
    [showToast],
  )

  const handleUpdateDadaAbuRate = useCallback((id: string, rate: number | null) => {
    setDadaAbuEntries((prev) => prev.map((e) => (e.id === id ? { ...e, rate } : e)))
    if (
      userRef.current &&
      (roleRef.current === 'owner' || permissionsRef.current.canAccessDadaAbu)
    ) {
      void updateDoc(doc(db, 'dada_abu_entries', id), { rate }).catch(() => {})
    }
  }, [])

  const handleDeleteDadaAbuEntry = useCallback(
    (id: string) => {
      setDadaAbuEntries((prev) => prev.filter((e) => e.id !== id))
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessDadaAbu)
      ) {
        void deleteDoc(doc(db, 'dada_abu_entries', id)).catch(() => {})
      }
      showToast('Entry removed from current week.', 'info')
    },
    [showToast],
  )

  const handleSettleDadaAbuWeek = useCallback(
    (settlement: DadaAbuWeekSettlement, carryForwardEntry?: DadaAbuEntry | null) => {
      const settledIds = settlement.entriesSnapshot.map((e) => e.id)
      const nextEntries = carryForwardEntry ? [carryForwardEntry] : []
      setDadaAbuSettlements((prev) => [settlement, ...prev])
      setDadaAbuEntries(nextEntries)
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessDadaAbu)
      ) {
        void setDoc(doc(db, 'dada_abu_settlements', settlement.id), settlement).catch(() => {})
        for (const eid of settledIds) {
          void deleteDoc(doc(db, 'dada_abu_entries', eid)).catch(() => {})
        }
        if (carryForwardEntry) {
          void setDoc(doc(db, 'dada_abu_entries', carryForwardEntry.id), carryForwardEntry).catch(() => {})
        }
      }
      const rem = settlement.remainingBalance ?? 0
      if (rem !== 0) {
        showToast(
          `Week settled! Rs. ${Math.abs(rem).toLocaleString('en-PK')} (${rem > 0 ? 'Dena Hai' : 'Lena Hai'}) carried to Previous Balance.`,
          'success',
        )
      } else {
        showToast('Week settled & archived! Balance is Rs. 0 (Saaf).', 'success')
      }
    },
    [showToast],
  )

  const handleAddComplaint = useCallback(
    (c: Complaint) => {
      const withHistory: Complaint = {
        ...c,
        statusHistory:
          c.statusHistory && c.statusHistory.length > 0
            ? c.statusHistory
            : [{ status: c.status, at: c.createdAt }],
      }
      const nextList = [withHistory, ...complaintsRef.current]
      complaintsRef.current = nextList
      setComplaints(nextList)
      setSettings((prev) => ({ ...prev, nextComplaintSeq: (prev.nextComplaintSeq || 104) + 1 }))
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessComplaints)
      ) {
        void setDoc(doc(db, 'complaints', withHistory.id), withHistory).catch(() => {
          showToast('Could not save complaint to cloud.', 'error')
        })
      }
      showToast(`Complaint ${withHistory.number} saved!`, 'success')
    },
    [showToast],
  )

  // FIXED React 19 bug: compute updated Complaint synchronously via complaintsRef BEFORE setComplaints
  const handleAdvanceComplaintStatus = useCallback(
    (id: string, nextStatus: ComplaintStatus, sentNote?: string) => {
      const now = Date.now()
      const existing = complaintsRef.current.find((c) => c.id === id)
      if (!existing) return
      const prevHist =
        existing.statusHistory && existing.statusHistory.length > 0
          ? existing.statusHistory
          : [{ status: existing.status, at: existing.createdAt }]
      const historyEvent =
        sentNote && sentNote.trim()
          ? { status: nextStatus, at: now, note: sentNote.trim() }
          : { status: nextStatus, at: now }
      const updated: Complaint = {
        ...existing,
        status: nextStatus,
        updatedAt: now,
        sentDate: nextStatus === 'sent_company' ? now : existing.sentDate,
        sentNote: sentNote ?? existing.sentNote,
        statusHistory: [...prevHist, historyEvent],
      }
      const nextList = complaintsRef.current.map((c) => (c.id === id ? updated : c))
      complaintsRef.current = nextList
      setComplaints(nextList)
      if (
        userRef.current &&
        (roleRef.current === 'owner' || permissionsRef.current.canAccessComplaints)
      ) {
        void setDoc(doc(db, 'complaints', id), updated).catch((err) => {
          showToast(`Failed to sync complaint status: ${err instanceof Error ? err.message : 'error'}`, 'error')
        })
      }
      showToast(
        nextStatus === 'delivered'
          ? `Complaint ${updated.number} marked Delivered / Closed!`
          : 'Complaint status updated.',
        'success',
      )
    },
    [showToast],
  )

  // --- v3.2.0 Owner Modules: Daily Expenses, Galla & Customer Khata ---
  const handleAddExpense = useCallback(
    (expense: DailyExpense) => {
      const cleanExpense = Object.fromEntries(
        Object.entries(expense).filter(([, v]) => v !== undefined),
      ) as DailyExpense
      setDailyExpenses((prev) => [cleanExpense, ...prev])
      if (userRef.current && roleRef.current === 'owner') {
        void setDoc(doc(db, 'daily_expenses', cleanExpense.id), cleanExpense).catch(() => {
          showToast('Could not sync expense to cloud.', 'error')
        })
      }
      showToast(`Expense added (${cleanExpense.category})`, 'success')
    },
    [showToast],
  )

  const handleDeleteExpense = useCallback(
    (id: string) => {
      const deletedAt = Date.now()
      setDailyExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, deletedAt } : e)))
      if (userRef.current && roleRef.current === 'owner') {
        void updateDoc(doc(db, 'daily_expenses', id), { deletedAt }).catch(() => {})
      }
      showToast('Expense removed.', 'info')
    },
    [showToast],
  )

  const handleSaveGallaRecord = useCallback((record: GallaRecord) => {
    const cleanRecord = Object.fromEntries(
      Object.entries(record).filter(([, v]) => v !== undefined),
    ) as GallaRecord
    setGallaRecords((prev) => {
      const exists = prev.some((r) => r.dateKey === cleanRecord.dateKey)
      return exists
        ? prev.map((r) => (r.dateKey === cleanRecord.dateKey ? cleanRecord : r))
        : [cleanRecord, ...prev]
    })
    if (userRef.current && roleRef.current === 'owner') {
      void setDoc(doc(db, 'galla_records', cleanRecord.id), cleanRecord).catch(() => {
        showToast('Could not sync Galla record to cloud.', 'error')
      })
    }
  }, [showToast])

  const handleSaveCustomerKhata = useCallback(
    (entry: CustomerKhataEntry) => {
      const nextList = [entry, ...customerKhataRef.current]
      customerKhataRef.current = nextList
      setCustomerKhata(nextList)
      if (userRef.current && roleRef.current === 'owner') {
        void setDoc(doc(db, 'customer_khata', entry.id), entry).catch(() => {
          showToast('Could not sync customer to cloud.', 'error')
        })
      }
      showToast(`Added ${entry.name} to Customer Khata!`, 'success')
    },
    [showToast],
  )

  const handleAddCustomerKhataTx = useCallback(
    (customerId: string, type: 'udhaar' | 'payment', amount: number, note: string) => {
      const existing = customerKhataRef.current.find((c) => c.id === customerId)
      if (!existing) return
      const now = Date.now()
      const cleanNote = note.trim()
      const tx = cleanNote
        ? { id: generateId('ktx'), type, amount, note: cleanNote, at: now }
        : { id: generateId('ktx'), type, amount, at: now }
      const updated: CustomerKhataEntry = {
        ...existing,
        totalUdhaar: type === 'udhaar' ? existing.totalUdhaar + amount : existing.totalUdhaar,
        paymentsReceived:
          type === 'payment' ? existing.paymentsReceived + amount : existing.paymentsReceived,
        transactions: [tx, ...existing.transactions],
        updatedAt: now,
      }
      const nextList = customerKhataRef.current.map((c) => (c.id === customerId ? updated : c))
      customerKhataRef.current = nextList
      setCustomerKhata(nextList)
      if (userRef.current && roleRef.current === 'owner') {
        void setDoc(doc(db, 'customer_khata', customerId), updated).catch(() => {
          showToast('Could not sync Khata update to cloud.', 'error')
        })
      }
      showToast(
        type === 'udhaar' ? `Added Udhaar to ${updated.name}` : `Payment recorded for ${updated.name}`,
        'success',
      )
    },
    [showToast],
  )

  // --- Phase 1-3 Handlers ---
  const handleSaveStaffMember = useCallback(
    (member: StaffMember) => {
      const existsInRoster = staffRoster.some((s) => s.id === member.id)
      const isOwner = roleRef.current === 'owner'
      const canHaazriAddNew = !isOwner && !existsInRoster && Boolean(permissionsRef.current.canMarkAttendance)
      if (!isOwner && !canHaazriAddNew) {
        showToast('Sirf Owner purane staff ko edit ya archive kar sakta hai.', 'error')
        return
      }
      const safeMember: StaffMember = isOwner
        ? member
        : {
            id: member.id,
            name: member.name.trim(),
            role: member.role,
            active: true,
            phone: member.phone?.trim() || undefined,
            address: member.address?.trim() || undefined,
            leftAt: null,
            createdAt: member.createdAt || Date.now(),
          }
      if (deletedStaffIdsRef.current.has(safeMember.id)) {
        deletedStaffIdsRef.current.delete(safeMember.id)
        persistDeletedStaffIds()
      }
      setStaffRoster((prev) => {
        const exists = prev.some((s) => s.id === safeMember.id)
        return exists ? prev.map((s) => (s.id === safeMember.id ? safeMember : s)) : [safeMember, ...prev]
      })
      if (userRef.current && (isOwner || canHaazriAddNew)) {
        void saveCloudStaffMember(safeMember).catch((err) => {
          showToast(`Staff sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      if (isOwner && safeMember.role === 'Salesman') {
        const normKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')
        const memberKey = normKey(safeMember.name)
        setSettings((prev) => {
          let nextSalesmen = prev.salesmen
          let nextDefault = prev.defaultSalesman
          if (safeMember.active) {
            if (prev.salesmen.some((s) => normKey(s) === memberKey)) return prev
            nextSalesmen = [...prev.salesmen, safeMember.name]
          } else {
            if (!prev.salesmen.some((s) => normKey(s) === memberKey)) return prev
            nextSalesmen = prev.salesmen.filter((s) => normKey(s) !== memberKey)
            if (normKey(prev.defaultSalesman || '') === memberKey) {
              nextDefault = nextSalesmen[0] || 'Counter'
            }
          }
          const next = { ...prev, salesmen: nextSalesmen, defaultSalesman: nextDefault }
          void saveSettings(next)
          if (userRef.current) {
            void saveCloudShopConfig(next).catch(() => {})
          }
          return next
        })
      }
      logActivity(
        'Staff Update',
        `${safeMember.name} (${safeMember.role}) — ${safeMember.active ? 'Active' : 'Left / Archived'}`,
        userRef.current?.displayName || (isOwner ? 'Owner' : 'Haazri Boy'),
        safeMember.id,
      )
    },
    [logActivity, persistDeletedStaffIds, showToast, staffRoster],
  )

  const handleMarkAttendance = useCallback(
    (record: AttendanceRecord) => {
      const fineId = `kh_late_${record.id}`.slice(0, 128)
      const safeFine =
        record.status === 'late' &&
        typeof record.lateFine === 'number' &&
        Number.isFinite(record.lateFine) &&
        record.lateFine > 0
          ? Math.min(50000, Math.round(record.lateFine))
          : 0
      const cleanRecord: AttendanceRecord = {
        ...record,
        lateFine: safeFine > 0 ? safeFine : undefined,
      }
      setAttendanceRecords((prev) => {
        const exists = prev.some((r) => r.id === cleanRecord.id)
        return exists
          ? prev.map((r) => (r.id === cleanRecord.id ? cleanRecord : r))
          : [cleanRecord, ...prev]
      })
      const isOwnerRole = roleRef.current === 'owner'
      const isHaazriRole = roleRef.current === 'staff' && Boolean(permissionsRef.current.canMarkAttendance)
      if (userRef.current && (isOwnerRole || isHaazriRole)) {
        void saveCloudAttendanceRecord(cleanRecord).catch((err) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) return
          showToast(`Haazri sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }

      // Sync optional Late Fine to Staff Running Khata (pure salary deduction — no drawer source)
      if (safeFine > 0) {
        const fmt12 = (hhmm?: string) => {
          if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return ''
          const [h, m] = hhmm.split(':').map(Number)
          const p = h >= 12 ? 'PM' : 'AM'
          return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${p}`
        }
        const timeStr = fmt12(cleanRecord.arrivalTime)
        const cleanReason = (cleanRecord.note || '').trim().slice(0, 120)
        const baseFineNote = timeStr ? `Late Fine (${timeStr})` : 'Late Fine'
        const fineEntry: StaffKhataEntry = {
          id: fineId,
          staffId: cleanRecord.staffId,
          staffName: cleanRecord.staffName,
          dateKey: cleanRecord.dateKey,
          direction: 'debit',
          type: 'other_debit',
          amount: safeFine,
          refId: cleanRecord.id,
          note: cleanReason ? `${baseFineNote} — ${cleanReason}` : baseFineNote,
          handledBy: cleanRecord.markedBy || userRef.current?.displayName || (isOwnerRole ? 'Owner' : 'Haazri Boy'),
          createdAt: Date.now(),
        }
        if (isOwnerRole) {
          setStaffKhataEntries((prev) => {
            const exists = prev.some((e) => e.id === fineId)
            return exists ? prev.map((e) => (e.id === fineId ? fineEntry : e)) : [fineEntry, ...prev]
          })
        }
        if (userRef.current && (isOwnerRole || isHaazriRole)) {
          void saveCloudStaffKhataEntry(fineEntry).catch((err) => {
            if (typeof navigator !== 'undefined' && !navigator.onLine) return
            showToast(
              `Late fine khata sync error: ${err instanceof Error ? err.message : 'Owner se change karwayein'}`,
              'error',
            )
          })
        }
      } else if (isOwnerRole) {
        const hadFineEntry = ownerBackfillDataRef.current.staffKhataEntries.some(
          (e) => e.id === fineId,
        )
        if (hadFineEntry) {
          setStaffKhataEntries((prev) => prev.filter((e) => e.id !== fineId))
          if (userRef.current) {
            void deleteCloudStaffKhataEntry(fineId).catch(() => {})
          }
        }
      }
    },
    [showToast],
  )

  const handleDeleteAttendanceRecord = useCallback(
    (recordId: string) => {
      const fineId = `kh_late_${recordId}`.slice(0, 128)
      setAttendanceRecords((prev) => prev.filter((r) => r.id !== recordId))
      const isOwnerRole = roleRef.current === 'owner'
      if (
        userRef.current &&
        (isOwnerRole ||
          (roleRef.current === 'staff' && permissionsRef.current.canMarkAttendance))
      ) {
        void deleteCloudAttendanceRecord(recordId).catch((err) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) return
          showToast(`Haazri undo sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      if (isOwnerRole) {
        const hadFineEntry = ownerBackfillDataRef.current.staffKhataEntries.some(
          (e) => e.id === fineId,
        )
        if (hadFineEntry) {
          setStaffKhataEntries((prev) => prev.filter((e) => e.id !== fineId))
          if (userRef.current) {
            void deleteCloudStaffKhataEntry(fineId).catch(() => {})
          }
        }
      }
    },
    [showToast],
  )

  const handleSaveAttendanceConfig = useCallback(
    async (cfg: AttendanceConfig) => {
      setAttendanceConfig(cfg)
      try {
        localStorage.setItem('hanan_pos_attendance_cfg', JSON.stringify(cfg))
      } catch {
        // ignore quota
      }
      handleUpdateSettings({ lateAfterTime: cfg.lateAfterTime })
      if (userRef.current && roleRef.current === 'owner') {
        await saveAttendanceConfig(cfg)
        logActivity(
          'Settings Change',
          `Haazri config updated (PIN lock ${cfg.pinEnabled ? 'ON' : 'OFF'}, Late after ${cfg.lateAfterTime})`,
          userRef.current?.displayName || 'Owner',
          'config/attendance',
        )
      }
    },
    [handleUpdateSettings, logActivity],
  )

  const handleChangeLateAfterTime = useCallback(
    (time: string) => {
      handleUpdateSettings({ lateAfterTime: time })
      setAttendanceConfig((prev) => {
        const next: AttendanceConfig = {
          lateAfterTime: time,
          pinEnabled: prev?.pinEnabled ?? false,
          pinSalt: prev?.pinSalt,
          pinHash: prev?.pinHash,
          staffOrder: prev?.staffOrder,
          updatedAt: Date.now(),
        }
        try {
          localStorage.setItem('hanan_pos_attendance_cfg', JSON.stringify(next))
        } catch {
          // ignore
        }
        if (userRef.current && roleRef.current === 'owner') {
          void saveAttendanceConfig(next).catch((err) => {
            showToast(`Late time sync error: ${err instanceof Error ? err.message : 'error'}`, 'error')
          })
        }
        return next
      })
    },
    [handleUpdateSettings, showToast],
  )

  const handleVerifyAttendanceOwnerPin = useCallback(
    async (pin: string) => {
      const matched = await verifyPinAgainstOwners(pin, ownersConfig, settings.ownerPin || '1234')
      return Boolean(matched)
    },
    [ownersConfig, settings.ownerPin],
  )

  const handleAddDarazEntry = useCallback(
    (entry: DarazEntry) => {
      setDarazEntries((prev) => [entry, ...prev])
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudDarazEntry(entry).catch((err) => {
          showToast(`Daraz sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      logActivity('Neeche Daraz', `${entry.direction.toUpperCase()} Rs.${entry.amount} (${entry.category})`, entry.handledBy, entry.id)
    },
    [logActivity, showToast],
  )

  const handleAddAccountEntry = useCallback(
    (entry: AccountEntry) => {
      setAccountEntries((prev) => [entry, ...prev])
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudAccountEntry(entry).catch((err) => {
          showToast(`Account sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      logActivity('Account Ledger', `${entry.channel} ${entry.direction.toUpperCase()} Rs.${entry.amount} (${entry.category})`, entry.handledBy, entry.trxId || entry.id)
    },
    [logActivity, showToast],
  )

  const handleAddStaffKhataEntry = useCallback(
    (entry: StaffKhataEntry) => {
      const isOwnerRole = roleRef.current === 'owner'
      const isAllowedHaazriDebit =
        !isOwnerRole &&
        Boolean(permissionsRef.current.canMarkAttendance) &&
        entry.direction === 'debit' &&
        (entry.type === 'advance' || entry.type === 'other_debit') &&
        entry.amount > 0 &&
        entry.amount <= 50000
      if (!isOwnerRole && !isAllowedHaazriDebit) {
        showToast('Sirf Owner ye khata entry daal sakta hai.', 'error')
        return
      }
      if (isOwnerRole) {
        setStaffKhataEntries((prev) => [entry, ...prev])
      }
      if (userRef.current && (isOwnerRole || isAllowedHaazriDebit)) {
        void saveCloudStaffKhataEntry(entry).catch((err) => {
          showToast(`Staff khata sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      if (isOwnerRole) {
        if (entry.direction === 'debit' && entry.source === 'neeche_daraz') {
          handleAddDarazEntry({
            id: generateId('drz'),
            dateKey: entry.dateKey,
            direction: 'out',
            category: 'Staff Payment / Advance',
            amount: entry.amount,
            handledBy: entry.handledBy,
            refId: entry.id,
            note: `${entry.staffName} — ${entry.type}`,
            createdAt: Date.now(),
          })
        } else if (entry.direction === 'debit' && entry.source && entry.source !== 'upar_galla') {
          handleAddAccountEntry({
            id: generateId('acc'),
            dateKey: entry.dateKey,
            channel: entry.source as 'bank' | 'jazzcash' | 'easypaisa',
            direction: 'out',
            category: 'Staff Payment',
            amount: entry.amount,
            handledBy: entry.handledBy,
            refId: entry.id,
            note: `${entry.staffName} — ${entry.type}`,
            createdAt: Date.now(),
          })
        }
        logActivity('Staff Khata', `${entry.staffName}: ${entry.direction} Rs.${entry.amount} (${entry.type})`, entry.handledBy, entry.id)
      }
    },
    [handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  const handleDeleteStaffMember = useCallback(
    (member: StaffMember) => {
      if (roleRef.current !== 'owner') {
        showToast('Sirf Owner staff member remove kar sakta hai.', 'error')
        return
      }
      deletedStaffIdsRef.current.add(member.id)
      persistDeletedStaffIds()
      setStaffRoster((prev) => prev.filter((s) => s.id !== member.id))
      if (userRef.current) {
        void deleteDoc(doc(db, 'staff_roster', member.id)).catch((err) => {
          showToast(`Staff remove sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      const normKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')
      const memberKey = normKey(member.name)
      const prevSettings = settingsRef.current
      const nextSalesmen = prevSettings.salesmen.filter((n) => normKey(n) !== memberKey)
      if (nextSalesmen.length !== prevSettings.salesmen.length) {
        const next: ShopSettings = {
          ...prevSettings,
          salesmen: nextSalesmen.length > 0 ? nextSalesmen : ['Counter'],
          defaultSalesman:
            normKey(prevSettings.defaultSalesman || '') === memberKey
              ? nextSalesmen[0] || 'Counter'
              : prevSettings.defaultSalesman,
        }
        setSettings(next)
        void saveSettings(next)
        if (userRef.current) {
          void saveCloudShopConfig(next).catch((err) => {
            showToast(
              `Salesmen list sync error: ${err instanceof Error ? err.message : 'Check connection'}`,
              'error',
            )
          })
        }
      }
      logActivity('Staff Remove', `Removed Left Staff: ${member.name} (${member.role})`, userRef.current?.displayName || 'Owner', member.id)
      showToast(`${member.name} permanently remove ho gaya.`, 'info')
    },
    [logActivity, persistDeletedStaffIds, showToast],
  )

  const handleExecuteGoLiveReset = useCallback(
    async (
      options: GoLiveResetOptions,
      onProgress: (label: string, pct: number) => void,
    ): Promise<{ deletedCount: number; errors: string[] }> => {
      if (roleRef.current !== 'owner') {
        return { deletedCount: 0, errors: ['Sirf Owner Go-Live Reset chala sakta hai.'] }
      }
      const collectionsToClear: { name: string; label: string }[] = []
      if (options.clearReceiptsAndHeld) {
        collectionsToClear.push(
          { name: 'receipts', label: 'Receipts' },
          { name: 'heldBills', label: 'Held Bills' },
        )
      }
      if (options.clearStaffKhataAndAttendance) {
        collectionsToClear.push(
          { name: 'staff_khata', label: 'Staff Khata' },
          { name: 'attendance_records', label: 'Haazri Records' },
        )
      }
      if (options.clearCashAndAccounts) {
        collectionsToClear.push(
          { name: 'galla_records', label: 'Galla Records' },
          { name: 'daraz_entries', label: 'Daraz Entries' },
          { name: 'account_entries', label: 'Account Entries' },
          { name: 'daily_expenses', label: 'Daily Expenses' },
          { name: 'committee_entries', label: 'Committee Entries' },
          { name: 'day_locks', label: 'Day Locks' },
        )
      }
      if (options.clearPartiesAndLogs) {
        collectionsToClear.push(
          { name: 'customer_khata', label: 'Customer Udhaar' },
          { name: 'outside_udhaar', label: 'Outside Udhaar' },
          { name: 'dada_abu_entries', label: 'Dada Abu Entries' },
          { name: 'dada_abu_settlements', label: 'Dada Abu Settlements' },
          { name: 'complaints', label: 'Complaints' },
          { name: 'stock_movements', label: 'Stock Movements' },
          { name: 'stock_transfers', label: 'Stock Transfers' },
          { name: 'maal_trips', label: 'Maal Trips' },
          { name: 'chai_slips', label: 'Chai Slips' },
        )
      }
      if (options.clearScrapTransactions) {
        collectionsToClear.push(
          { name: 'scrap_intakes', label: 'Scrap Intakes' },
          { name: 'scrap_sales', label: 'Scrap Sales' },
        )
      }
      if (options.clearItemsAndPhotos) {
        collectionsToClear.push(
          { name: 'items', label: 'Products / Items' },
          { name: 'item_photos', label: 'Product Photos' },
        )
      }

      let deletedCount = 0
      const errors: string[] = []
      const totalSteps = Math.max(1, collectionsToClear.length)

      if (userRef.current) {
        for (let i = 0; i < collectionsToClear.length; i += 1) {
          const { name, label } = collectionsToClear[i]
          const pct = Math.round(10 + ((i + 0.2) / totalSteps) * 80)
          onProgress(`${label} clear ho rahe hain…`, pct)
          try {
            const snap = await getDocs(collection(db, name))
            const docs = snap.docs
            const CHUNK = 15
            for (let j = 0; j < docs.length; j += CHUNK) {
              const slice = docs.slice(j, j + CHUNK)
              await Promise.all(slice.map((d) => deleteDoc(d.ref)))
              deletedCount += slice.length
            }
          } catch (err) {
            errors.push(`${label}: ${err instanceof Error ? err.message : 'delete error'}`)
          }
        }
      }

      // Clear matching local React state (Settings, Scrap Categories/Rates, Staff Roster/Logins & Owners stay 100% untouched!)
      if (options.clearReceiptsAndHeld) {
        setReceipts([])
        setHeldBills([])
      }
      if (options.clearStaffKhataAndAttendance) {
        setStaffKhataEntries([])
        setAttendanceRecords([])
      }
      if (options.clearCashAndAccounts) {
        setGallaRecords([])
        setDarazEntries([])
        setAccountEntries([])
        setDailyExpenses([])
        setCommitteeEntries([])
        setDayLocks([])
      }
      if (options.clearPartiesAndLogs) {
        setCustomerKhata([])
        setOutsideEntries([])
        setDadaAbuEntries([])
        setDadaAbuSettlements([])
        setComplaints([])
        setStockMovements([])
        setStockTransfers([])
        setMaalTrips([])
        setChaiSlips([])
        saveAllChaiSlips([])
      }
      if (options.clearScrapTransactions) {
        setScrapIntakes([])
        setScrapSales([])
        setScrapCategories((prev) => {
          const resetCats = prev.map((c) => ({ ...c, currentWeightKg: 0, costBasis: 0 }))
          if (userRef.current && roleRef.current === 'owner') {
            for (const cat of resetCats) {
              void saveCloudScrapCategory(cat).catch(() => {})
            }
          }
          return resetCats
        })
      }
      if (options.clearItemsAndPhotos) {
        for (const item of catalogRef.current) {
          void deleteLocalItemPhoto(item.id).catch(() => {})
        }
        catalogRef.current = []
        setCatalog([])
      }
      if (options.resetReceiptSeq) {
        handleUpdateSettings({ nextInvoiceSeq: 1 })
      }

      logActivity(
        'Go-Live Reset',
        `Cleared ${deletedCount} demo records (Settings, Items, Scrap Types & Staff kept intact)`,
        userRef.current?.displayName || 'Owner',
      )
      onProgress('Complete!', 100)
      showToast(`Go-Live Reset complete — ${deletedCount} demo entries clear ho gayi!`, 'success')
      return { deletedCount, errors }
    },
    [handleUpdateSettings, logActivity, showToast],
  )

  const handleAddCommitteeEntry = useCallback(
    (entry: CommitteeEntry) => {
      setCommitteeEntries((prev) => [entry, ...prev])
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudCommitteeEntry(entry).catch((err) => {
          showToast(`Committee sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      logActivity('Daily Committee', `Total Rs.${entry.totalAmount} (Upar ${entry.uparGallaAmount} / Daraz ${entry.neecheDarazAmount})`, entry.handledBy, entry.id)
    },
    [logActivity, showToast],
  )

  const handleSaveOwners = useCallback(
    (next: OwnerAccount[]) => {
      setOwnersConfig(next)
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudOwnersConfig(next).catch((err) => {
          showToast(`Owners cloud save error: ${err instanceof Error ? err.message : 'Check permissions'}`, 'error')
        })
      }
      logActivity('Owners Config', `Updated Main Owners list (${next.length}/3 configured)`, userRef.current?.displayName || 'Owner')
    },
    [logActivity, showToast],
  )

  const handleFinalizeCloseDay = useCallback(
    (params: {
      dateKey: string
      closingExpected: number
      cashWithdrawal: number
      closingCash: number
      physicalCash?: number
      difference?: number
      closingNotes?: import('./types').NoteBreakdown
      closingCountedBy: string
      ownerId: string
      ownerName: string
    }) => {
      const now = Date.now()
      const existing = gallaRecords.find((r) => r.dateKey === params.dateKey)
      const gallaRec: GallaRecord = {
        id: params.dateKey,
        dateKey: params.dateKey,
        status: 'closed',
        openingCash: existing?.openingCash ?? 0,
        openingCountedBy: existing?.openingCountedBy ?? params.closingCountedBy,
        openingAt: existing?.openingAt ?? now,
        closingExpected: params.closingExpected,
        cashWithdrawal: params.cashWithdrawal,
        closingCash: params.closingCash,
        physicalCash: params.physicalCash,
        difference: params.difference,
        closingNotes: params.closingNotes,
        closingCountedBy: params.closingCountedBy,
        closingAt: now,
        updatedAt: now,
      }
      handleSaveGallaRecord(gallaRec)
      const nextLock: DayLockRecord = {
        dateKey: params.dateKey,
        locked: true,
        closedByOwnerId: params.ownerId,
        closedByOwnerName: params.ownerName,
        closedAt: now,
      }
      setDayLocks((prev) =>
        prev.some((d) => d.dateKey === params.dateKey)
          ? prev.map((d) => (d.dateKey === params.dateKey ? nextLock : d))
          : [nextLock, ...prev],
      )
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudDayLock(nextLock).catch((err) => {
          showToast(`Day lock sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      logActivity('Day Close / Lock', `Closed & locked ${params.dateKey} (Closing Rs.${params.closingCash})`, params.ownerName, params.dateKey, params.ownerId)
      showToast(`Day ${params.dateKey} closed & locked by ${params.ownerName}!`, 'success')
    },
    [gallaRecords, handleSaveGallaRecord, logActivity, showToast],
  )

  const handleSaveScrapCategories = useCallback(
    (cats: ScrapCategory[]) => {
      setScrapCategories(cats)
      if (userRef.current && roleRef.current === 'owner') {
        void Promise.all(cats.map((c) => saveCloudScrapCategory(c))).catch((err) => {
          showToast(
            `Scrap rate cloud save error: ${err instanceof Error ? err.message : 'Check permissions'}`,
            'error',
          )
        })
      }
    },
    [showToast],
  )

  const handleAddScrapIntake = useCallback(
    (rec: ScrapIntakeRecord) => {
      setScrapIntakes((prev) => (prev.some((x) => x.id === rec.id) ? prev : [rec, ...prev]))
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudScrapIntake(rec).catch((err) => {
          showToast(
            `Scrap kharid sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
            'error',
          )
        })
      }
      if (rec.kind === 'direct_purchase' && rec.source === 'neeche_daraz') {
        handleAddDarazEntry({
          id: generateId('drz'),
          dateKey: rec.dateKey,
          direction: 'out',
          category: 'Scrap Purchase / Sale',
          amount: rec.totalAmount,
          handledBy: rec.handledBy,
          refId: rec.id,
          note: `Direct Scrap Buy (${rec.totalWeightKg}kg)`,
          createdAt: Date.now(),
        })
      } else if (rec.kind === 'direct_purchase' && rec.source && rec.source !== 'upar_galla') {
        handleAddAccountEntry({
          id: generateId('acc'),
          dateKey: rec.dateKey,
          channel: rec.source as 'bank' | 'jazzcash' | 'easypaisa',
          direction: 'out',
          category: 'Scrap Purchase / Sale',
          amount: rec.totalAmount,
          handledBy: rec.handledBy,
          refId: rec.id,
          note: `Direct Scrap Buy (${rec.totalWeightKg}kg)`,
          createdAt: Date.now(),
        })
      }
      logActivity('Scrap Intake', `${rec.kind}: ${rec.totalWeightKg}kg (Rs.${rec.totalAmount})`, rec.handledBy, rec.id)
    },
    [handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  const handleAddScrapDealerSale = useCallback(
    (sale: ScrapDealerSale) => {
      setScrapSales((prev) => (prev.some((x) => x.id === sale.id) ? prev : [sale, ...prev]))
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudScrapSale(sale as unknown as Record<string, unknown> & { id: string }).catch((err) => {
          showToast(
            `Scrap sale sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
            'error',
          )
        })
      }
      if (sale.cashReceivedAmount > 0 && sale.cashReceivedSource === 'neeche_daraz') {
        handleAddDarazEntry({
          id: generateId('drz'),
          dateKey: sale.dateKey,
          direction: 'in',
          category: 'Scrap Purchase / Sale',
          amount: sale.cashReceivedAmount,
          handledBy: sale.handledBy,
          refId: sale.id,
          note: `Scrap Sale cash from ${sale.dealerName}`,
          createdAt: Date.now(),
        })
      } else if (sale.cashReceivedAmount > 0 && sale.cashReceivedSource && sale.cashReceivedSource !== 'upar_galla') {
        handleAddAccountEntry({
          id: generateId('acc'),
          dateKey: sale.dateKey,
          channel: sale.cashReceivedSource as 'bank' | 'jazzcash' | 'easypaisa',
          direction: 'in',
          category: 'Scrap Purchase / Sale',
          amount: sale.cashReceivedAmount,
          trxId: sale.cashReceivedTrxId,
          handledBy: sale.handledBy,
          refId: sale.id,
          note: `Scrap Sale from ${sale.dealerName}`,
          createdAt: Date.now(),
        })
      }
      logActivity('Scrap Dealer Sale', `${sale.dealerName}: ${sale.totalGrossKg}kg (Kata ${sale.totalKaatKg}kg) Total Bika Rs.${sale.totalDealAmount} Munafa Rs.${sale.netProfit}`, sale.handledBy, sale.id)
    },
    [handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  const handleSettleDealerSale = useCallback(
    (saleId: string, amount: number, source: MoneySource, trxId?: string) => {
      const existing = scrapSales.find((s) => s.id === saleId)
      if (!existing) return
      const now = Date.now()
      const dateKey = getPktDateKey(now)
      const actor = userRef.current?.displayName || 'Owner'
      const safeAmt = Math.max(0, Math.round(Number(amount) || 0))
      if (safeAmt <= 0) return
      const updatedSale: ScrapDealerSale = {
        ...existing,
        dealerDueAmount: Math.max(0, existing.dealerDueAmount - safeAmt),
        cashReceivedAmount: existing.cashReceivedAmount + safeAmt,
        settlementLines: [
          ...(existing.settlementLines || []),
          { id: generateId('stl'), amount: safeAmt, source, trxId, dateKey, handledBy: actor, at: now },
        ],
      }
      setScrapSales((prev) => prev.map((s) => (s.id === saleId ? updatedSale : s)))
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudScrapSale(updatedSale as unknown as Record<string, unknown> & { id: string }).catch((err) => {
          showToast(
            `Settlement sync error: ${err instanceof Error ? err.message : 'Check permissions'}`,
            'error',
          )
        })
      }
      if (source === 'neeche_daraz') {
        handleAddDarazEntry({ id: generateId('drz'), dateKey, direction: 'in', category: 'Scrap Purchase / Sale', amount: safeAmt, handledBy: actor, refId: saleId, note: 'Dealer Baqi Settlement', createdAt: now })
      } else if (source !== 'upar_galla') {
        handleAddAccountEntry({ id: generateId('acc'), dateKey, channel: source as 'bank' | 'jazzcash' | 'easypaisa', direction: 'in', category: 'Scrap Purchase / Sale', amount: safeAmt, trxId, handledBy: actor, refId: saleId, note: 'Dealer Baqi Settlement', createdAt: now })
      }
      logActivity('Scrap Settlement', `Settled Rs.${safeAmt} (${source})`, actor, saleId)
      showToast(`Settled Rs.${safeAmt.toLocaleString('en-PK')} dealer balance!`, 'success')
    },
    [scrapSales, handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  const handleDeleteScrapDealerSale = useCallback(
    (saleId: string) => {
      const existing = scrapSales.find((s) => s.id === saleId)
      if (!existing) return
      const now = Date.now()
      const deletedSale: ScrapDealerSale = { ...existing, deletedAt: now }
      setScrapSales((prev) => prev.map((s) => (s.id === saleId ? deletedSale : s)))
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudScrapSale(deletedSale as unknown as Record<string, unknown> & { id: string }).catch((err) => {
          showToast(
            `Scrap sale delete error: ${err instanceof Error ? err.message : 'Check permissions'}`,
            'error',
          )
        })
      }
      logActivity(
        'Scrap Sale Delete',
        `Cancelled dealer sale: ${existing.dealerName} (${existing.totalGrossKg} kg)`,
        userRef.current?.displayName || 'Owner',
        saleId,
      )
      showToast(`Sale hata di (${existing.totalGrossKg} kg stock wapis aa gaya)!`, 'success')
    },
    [scrapSales, logActivity, showToast],
  )

  const handleCreateMaalTrip = useCallback(
    (trip: MaalTrip) => {
      setMaalTrips((prev) => [trip, ...prev])
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudMaalTrip(trip as unknown as Record<string, unknown> & { id: string }).catch((err) => {
          showToast(`Maal trip sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      for (const cf of trip.openingCashFlows) {
        if (cf.source === 'neeche_daraz') {
          handleAddDarazEntry({ id: generateId('drz'), dateKey: trip.dateKey, direction: 'out', category: 'Maal Trip Out (Lahore / Gujranwala)', amount: cf.amount, handledBy: trip.whoWent, refId: trip.id, note: trip.city, createdAt: cf.at })
        } else if (cf.source !== 'upar_galla') {
          handleAddAccountEntry({ id: generateId('acc'), dateKey: trip.dateKey, channel: cf.source as 'bank' | 'jazzcash' | 'easypaisa', direction: 'out', category: 'Maal Trip Out (Lahore / Gujranwala)', amount: cf.amount, trxId: cf.trxId, handledBy: trip.whoWent, refId: trip.id, note: trip.city, createdAt: cf.at })
        }
      }
      logActivity('Maal Trip Open', `Opened ${trip.city} (${trip.whoWent})`, trip.whoWent, trip.id)
      showToast(`Opened ${trip.city}!`, 'success')
    },
    [handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  const handleUpdateMaalTrip = useCallback(
    (trip: MaalTrip) => {
      setMaalTrips((prev) => prev.map((t) => (t.id === trip.id ? trip : t)))
      if (userRef.current && roleRef.current === 'owner') {
        void saveCloudMaalTrip(trip as unknown as Record<string, unknown> & { id: string }).catch((err) => {
          showToast(`Maal trip update error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
    },
    [showToast],
  )

  const handleRequestCloseTrip = useCallback(
    (trip: MaalTrip, expectedPocket: number, returnFlows: MaalTripCashFlow[], closeNote: string) => {
      setOwnerPinPrompt({
        title: 'Close Maal Trip',
        subtitle: `Confirm 4-digit Owner PIN to lock ${trip.city}`,
        onConfirm: (owner) => {
          setOwnerPinPrompt(null)
          const actual = returnFlows.reduce((s, f) => s + f.amount, 0)
          const closed: MaalTrip = {
            ...trip,
            status: 'closed',
            returnCashFlows: returnFlows,
            expectedPocketAtClose: expectedPocket,
            actualReturnedTotal: actual,
            difference: actual - expectedPocket,
            closeNote: closeNote || undefined,
            closedBy: owner.ownerName,
            closedByOwnerId: owner.ownerId,
            closedAt: owner.timestamp,
          }
          setMaalTrips((prev) => prev.map((t) => (t.id === trip.id ? closed : t)))
          if (userRef.current && roleRef.current === 'owner') {
            void saveCloudMaalTrip(closed as unknown as Record<string, unknown> & { id: string }).catch((err) => {
              showToast(`Maal trip close sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
            })
          }
          for (const rf of returnFlows) {
            if (rf.source === 'neeche_daraz') {
              handleAddDarazEntry({ id: generateId('drz'), dateKey: trip.dateKey, direction: 'in', category: 'Maal Trip Return (Lahore / Gujranwala)', amount: rf.amount, handledBy: owner.ownerName, refId: trip.id, note: trip.city, createdAt: owner.timestamp })
            } else if (rf.source !== 'upar_galla') {
              handleAddAccountEntry({ id: generateId('acc'), dateKey: trip.dateKey, channel: rf.source as 'bank' | 'jazzcash' | 'easypaisa', direction: 'in', category: 'Maal Trip Return (Lahore / Gujranwala)', amount: rf.amount, trxId: rf.trxId, handledBy: owner.ownerName, refId: trip.id, note: trip.city, createdAt: owner.timestamp })
            }
          }
          logActivity('Maal Trip Close', `Closed ${trip.city} — Returned Rs.${actual} (Exp Rs.${expectedPocket})`, owner.ownerName, trip.id, owner.ownerId)
          showToast(`${trip.city} closed! Remember to update stock & cost in Items.`, 'success')
        },
      })
    },
    [handleAddAccountEntry, handleAddDarazEntry, logActivity, showToast],
  )

  // --- Suppliers & Candela-Style Purchase GRN Handlers (Owner-only) ---
  const nextGrnNumber = useMemo(() => {
    let maxSeq = 0
    for (const g of purchaseGrns) {
      const m = String(g.grnNumber || '').match(/(\d+)$/)
      if (m) {
        const num = Number(m[1])
        if (Number.isFinite(num) && num > maxSeq) maxSeq = num
      }
    }
    return `GRN-${String(maxSeq + 1).padStart(3, '0')}`
  }, [purchaseGrns])

  const handleSaveSupplier = useCallback(
    (sup: Supplier) => {
      if (roleRef.current !== 'owner') return
      setSuppliers((prev) => {
        const exists = prev.some((s) => s.id === sup.id)
        const next = exists ? prev.map((s) => (s.id === sup.id ? sup : s)) : [sup, ...prev]
        return next.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      })
      if (userRef.current) {
        void saveCloudSupplier(sup).catch((err) => {
          console.warn('Supplier cloud sync error:', err)
          showToast('Supplier cloud sync error.', 'error')
        })
      }
      showToast(`Saved supplier "${sup.name}"`, 'success')
    },
    [showToast],
  )

  const handleDeleteSupplier = useCallback(
    (supplierId: string) => {
      if (roleRef.current !== 'owner') return
      setSuppliers((prev) => prev.filter((s) => s.id !== supplierId))
      if (userRef.current) {
        void deleteCloudSupplier(supplierId).catch((err) => {
          console.warn('Supplier delete error:', err)
        })
      }
      showToast('Supplier removed.', 'info')
    },
    [showToast],
  )

  const handleSaveGrn = useCallback(
    (grn: PurchaseGrn, isEdit: boolean, oldGrn?: PurchaseGrn) => {
      if (roleRef.current !== 'owner') return
      const now = Date.now()
      setPurchaseGrns((prev) => {
        const exists = prev.some((g) => g.id === grn.id)
        return exists
          ? prev.map((g) => (g.id === grn.id ? grn : g))
          : [grn, ...prev]
      })

      // Compute exact per-item per-location stock deltas (reversing old GRN cleanly on edit!)
      const deltaMap = new Map<string, { main: number; godown: number }>()
      const ensureDelta = (id: string) => {
        let entry = deltaMap.get(id)
        if (!entry) {
          entry = { main: 0, godown: 0 }
          deltaMap.set(id, entry)
        }
        return entry
      }
      if (isEdit && oldGrn) {
        for (const it of oldGrn.items) {
          if (!it.itemId) continue
          ensureDelta(it.itemId)[oldGrn.location] -= Math.max(0, Math.round(it.qty || 0))
        }
      }
      const priceCostMap = new Map<string, { costPrice: number; salePrice: number }>()
      for (const it of grn.items) {
        if (!it.itemId) continue
        ensureDelta(it.itemId)[grn.location] += Math.max(0, Math.round(it.qty || 0))
        priceCostMap.set(it.itemId, { costPrice: it.costPrice, salePrice: it.salePrice })
      }

      if (deltaMap.size > 0 || priceCostMap.size > 0) {
        const newMovements: StockMovement[] = []
        const updatedItems: CatalogItem[] = []
        const nextCatalog = catalogRef.current.map((catItem) => {
          const d = deltaMap.get(catItem.id)
          const pc = priceCostMap.get(catItem.id)
          if (!d && !pc) return catItem
          const prevStock = catItem.stockByLocation || { main: 0, godown: 0, branch2: 0 }
          const nextMain = Math.max(0, (prevStock.main || 0) + (d?.main || 0))
          const nextGodown = Math.max(0, (prevStock.godown || 0) + (d?.godown || 0))
          const updated: CatalogItem = {
            ...catItem,
            purchaseCost: pc && pc.costPrice > 0 ? pc.costPrice : catItem.purchaseCost,
            price: pc && pc.salePrice > 0 ? pc.salePrice : catItem.price,
            stockByLocation: {
              ...prevStock,
              main: nextMain,
              godown: nextGodown,
            },
            updatedAt: now,
          }
          if (d?.main) {
            newMovements.push({
              id: generateId('mov'),
              itemId: catItem.id,
              itemName: catItem.name,
              location: 'main',
              delta: d.main,
              reason: 'adjust',
              refId: grn.grnNumber,
              note: isEdit ? 'Purchase GRN Edit' : 'Purchase GRN',
              actorName: grn.createdByName || 'Owner',
              createdAt: now,
            })
          }
          if (d?.godown) {
            newMovements.push({
              id: generateId('mov'),
              itemId: catItem.id,
              itemName: catItem.name,
              location: 'godown',
              delta: d.godown,
              reason: 'adjust',
              refId: grn.grnNumber,
              note: isEdit ? 'Purchase GRN Edit' : 'Purchase GRN',
              actorName: grn.createdByName || 'Owner',
              createdAt: now,
            })
          }
          updatedItems.push(updated)
          return updated
        })
        catalogRef.current = nextCatalog
        setCatalog(nextCatalog)
        if (newMovements.length > 0) {
          setStockMovements((prev) => [...newMovements, ...prev].slice(0, 500))
        }
        if (userRef.current) {
          const uid = userRef.current.uid
          for (const it of updatedItems) {
            void upsertCloudItem(it, uid, true).catch((err) =>
              console.warn('GRN stock sync err:', it.id, err),
            )
          }
        }
      }

      if (userRef.current) {
        void saveCloudPurchaseGrn(grn).catch((err) => {
          console.warn('GRN cloud sync error:', err)
          showToast('GRN cloud sync error — retry when online.', 'error')
        })
      }
      logActivity(
        isEdit ? 'GRN Edited' : 'GRN Created',
        `${grn.grnNumber} (${grn.supplierName}) — ${grn.totalQty} pcs • Rs.${grn.totalAmount} → ${grn.location === 'main' ? 'Plaza' : 'Godown'}`,
        grn.createdByName || 'Owner',
        grn.id,
      )
      showToast(
        isEdit
          ? `Updated ${grn.grnNumber} (stock adjusted!)`
          : `Saved ${grn.grnNumber} (+${grn.totalQty} pcs → ${grn.location === 'main' ? 'Plaza' : 'Godown'})`,
        'success',
      )
    },
    [logActivity, showToast],
  )

  const handleDeleteGrn = useCallback(
    (grn: PurchaseGrn) => {
      if (roleRef.current !== 'owner') return
      const now = Date.now()
      const deleted: PurchaseGrn = { ...grn, deletedAt: now, updatedAt: now }
      setPurchaseGrns((prev) => prev.map((g) => (g.id === grn.id ? deleted : g)))

      // Reverse stock added by this GRN
      const revMap = new Map<string, number>()
      for (const it of grn.items) {
        if (!it.itemId) continue
        revMap.set(it.itemId, (revMap.get(it.itemId) || 0) + Math.max(0, Math.round(it.qty || 0)))
      }
      if (revMap.size > 0) {
        const updatedItems: CatalogItem[] = []
        const nextCatalog = catalogRef.current.map((catItem) => {
          const revQty = revMap.get(catItem.id)
          if (!revQty) return catItem
          const prevStock = catItem.stockByLocation || { main: 0, godown: 0, branch2: 0 }
          const updated: CatalogItem = {
            ...catItem,
            stockByLocation: {
              ...prevStock,
              [grn.location]: Math.max(0, (prevStock[grn.location] || 0) - revQty),
            },
            updatedAt: now,
          }
          updatedItems.push(updated)
          return updated
        })
        catalogRef.current = nextCatalog
        setCatalog(nextCatalog)
        if (userRef.current) {
          const uid = userRef.current.uid
          for (const it of updatedItems) {
            void upsertCloudItem(it, uid, true).catch(() => {})
          }
        }
      }
      if (userRef.current) {
        void saveCloudPurchaseGrn(deleted).catch((err) => {
          console.warn('GRN delete sync err:', err)
        })
      }
      logActivity(
        'GRN Deleted',
        `Deleted ${grn.grnNumber} (${grn.supplierName}) — reversed ${grn.totalQty} pcs from ${grn.location === 'main' ? 'Plaza' : 'Godown'}`,
        userRef.current?.displayName || 'Owner',
        grn.id,
      )
      showToast(`Deleted ${grn.grnNumber} & reversed stock.`, 'info')
    },
    [logActivity, showToast],
  )

  const handleSendNightlyWhatsApp = useCallback(() => {
    const todayKey = getPktDateKey(Date.now())
    const closed = gallaRecords.find((r) => r.dateKey === todayKey)
    const text = buildNightlyWhatsAppText({
      dateKey: todayKey,
      shopShortName: settings.shortName,
      closedByName: closed?.closingCountedBy || userRef.current?.displayName || 'Owner',
      receipts,
      expenses: dailyExpenses,
      committeeEntries,
      darazEntries,
      accountEntries,
      staffKhataEntries,
      scrapIntakes,
      scrapSales,
      maalTrips,
      uparClosingCash: closed?.closingCash ?? closed?.openingCash ?? 0,
    })
    openNightlyWhatsApp(text, settings.ownerWhatsApp)
  }, [gallaRecords, settings, receipts, dailyExpenses, committeeEntries, darazEntries, accountEntries, staffKhataEntries, scrapIntakes, scrapSales, maalTrips])

  const liveAccountBalances = useMemo(
    () => getAccountBalances(receipts, accountEntries),
    [receipts, accountEntries],
  )
  const liveDarazBalance = useMemo(() => getDarazRunningBalance(darazEntries), [darazEntries])
  const liveUparGallaExpected = useMemo(() => {
    const dk = getPktDateKey(Date.now())
    const openCash = gallaRecords.find((r) => r.dateKey === dk)?.openingCash ?? 0
    const scrapCashOut = scrapIntakes
      .filter((s) => !s.deletedAt && s.kind === 'direct_purchase' && s.dateKey === dk && (s.source || 'upar_galla') === 'upar_galla')
      .reduce((sum, x) => sum + x.totalAmount, 0)
    const scrapRefundOut = receipts
      .filter((r) => !r.deletedAt && getPktDateKey(r.createdAt) === dk && (r.cashRefundToCustomer ?? 0) > 0 && (r.cashRefundSource || 'upar_galla') === 'upar_galla')
      .reduce((sum, r) => sum + (r.cashRefundToCustomer || 0), 0)
    const scrapDealerCashIn = scrapSales
      .filter((s) => !s.deletedAt && s.dateKey === dk && s.cashReceivedSource === 'upar_galla')
      .reduce((sum, x) => sum + x.cashReceivedAmount, 0)
    const scrapExtraPaidOut = scrapSales
      .filter((s) => !s.deletedAt && !s.linkedTripId && s.dateKey === dk && s.extraPaidSource === 'upar_galla')
      .reduce((sum, x) => sum + x.extraPaidAmount, 0)
    const maalTripCashOut = maalTrips
      .filter((t) => !t.deletedAt && t.dateKey === dk)
      .reduce(
        (sum, t) =>
          sum +
          [...t.openingCashFlows, ...t.topUpCashFlows]
            .filter((cf) => cf.source === 'upar_galla')
            .reduce((s, c) => s + c.amount, 0),
        0,
      )
    const maalTripCashIn = maalTrips
      .filter((t) => !t.deletedAt && t.status === 'closed' && t.closedAt && getPktDateKey(t.closedAt) === dk)
      .reduce(
        (sum, t) =>
          sum +
          (t.returnCashFlows || [])
            .filter((cf) => cf.source === 'upar_galla')
            .reduce((s, c) => s + c.amount, 0),
        0,
      )
    return calculateUparGallaExpected({
      openingCash: openCash,
      dateKey: dk,
      receipts,
      outsideEntries,
      expenses: dailyExpenses,
      darazEntries,
      accountEntries,
      staffKhataEntries,
      committeeEntries,
      scrapCashOut,
      scrapRefundOut,
      scrapDealerCashIn,
      scrapExtraPaidOut,
      maalTripCashOut,
      maalTripCashIn,
    })
  }, [
    gallaRecords,
    scrapIntakes,
    receipts,
    scrapSales,
    maalTrips,
    outsideEntries,
    dailyExpenses,
    darazEntries,
    accountEntries,
    staffKhataEntries,
    committeeEntries,
  ])

  const buildBackupPayload = useCallback(
    () => ({
      exportedAt: new Date().toISOString(),
      shop: settings.shopName,
      catalog,
      receipts,
      heldBills,
      stockMovements,
      stockTransfers,
      outsideEntries,
      dadaAbuEntries,
      dadaAbuSettlements,
      complaints,
      dailyExpenses,
      gallaRecords,
      customerKhata,
      staffRoster,
      attendanceRecords,
      staffKhataEntries,
      darazEntries,
      accountEntries,
      committeeEntries,
      dayLocks,
      activityLogs,
      scrapCategories,
      scrapIntakes,
      scrapSales,
      maalTrips,
      chaiSlips,
      settings: { ...settings, originalLogoUrl: '(excluded)', ditheredLogoUrl: '' },
    }),
    [
      settings,
      catalog,
      receipts,
      heldBills,
      stockMovements,
      stockTransfers,
      outsideEntries,
      dadaAbuEntries,
      dadaAbuSettlements,
      complaints,
      dailyExpenses,
      gallaRecords,
      customerKhata,
      staffRoster,
      attendanceRecords,
      staffKhataEntries,
      darazEntries,
      accountEntries,
      committeeEntries,
      dayLocks,
      activityLogs,
      scrapCategories,
      scrapIntakes,
      scrapSales,
      maalTrips,
      chaiSlips,
    ],
  )

  // Manual 1-Click JSON Download (separate from silent PC folder auto-save)
  const handleExportBackupJson = useCallback(() => {
    const stamp = getPktDateKey(Date.now())
    triggerFileDownload(
      `hanan-pos-backup-${stamp}.json`,
      JSON.stringify(buildBackupPayload(), null, 2),
      'application/json',
    )
    showToast('Manual JSON Backup downloaded!', 'success')
  }, [buildBackupPayload, showToast])

  // Real Silent PC Folder Auto-Save (File System Access API — NO browser downloads!)
  const runSilentFolderSave = useCallback(
    async (silent = true) => {
      const handle = folderHandleRef.current
      if (!handle) return
      setIsAutoSavingFolder(true)
      try {
        const res = await writeSilentBackupToFolder(handle, buildBackupPayload())
        if (res.ok && res.savedAt) {
          setLastAutoSaveAt(res.savedAt)
          setFolderStatus('connected')
          if (!silent) showToast(`Saved silently to ${folderName || 'PC folder'}!`, 'success')
        } else if (res.error === 'needs-permission') {
          setFolderStatus('needs-permission')
          if (!silent) showToast('Click "Reconnect Folder" to resume auto-save.', 'info')
        } else if (!silent) {
          showToast(`Auto-save error: ${res.error || 'write failed'}`, 'error')
        }
      } finally {
        setIsAutoSavingFolder(false)
      }
    },
    [buildBackupPayload, folderName, showToast],
  )

  const handleBrowsePcFolder = useCallback(async () => {
    const res = await pickAndSavePcFolder()
    if (res.ok && res.handle) {
      folderHandleRef.current = res.handle
      setFolderName(res.folderName || 'Selected Folder')
      setFolderStatus('connected')
      showToast(`Connected backup folder: ${res.folderName}`, 'success')
      // Immediately write initial silent snapshot
      const writeRes = await writeSilentBackupToFolder(res.handle, buildBackupPayload())
      if (writeRes.ok && writeRes.savedAt) {
        setLastAutoSaveAt(writeRes.savedAt)
      }
    } else if (res.error && res.error !== 'Cancelled.') {
      showToast(res.error, 'error')
    }
  }, [buildBackupPayload, showToast])

  const handleReconnectPcFolder = useCallback(async () => {
    const res = await reconnectSavedFolder()
    if (res.ok && res.handle) {
      folderHandleRef.current = res.handle
      setFolderName(res.folderName || folderName)
      setFolderStatus('connected')
      showToast(`Reconnected folder: ${res.folderName}`, 'success')
      const writeRes = await writeSilentBackupToFolder(res.handle, buildBackupPayload())
      if (writeRes.ok && writeRes.savedAt) {
        setLastAutoSaveAt(writeRes.savedAt)
      }
    } else {
      showToast('Folder permission denied. Please select the folder again.', 'info')
    }
  }, [buildBackupPayload, folderName, showToast])

  const handleDisconnectPcFolder = useCallback(async () => {
    await clearSavedFolder()
    folderHandleRef.current = null
    setFolderName(null)
    setFolderStatus('unlinked')
    setLastAutoSaveAt(null)
    showToast('PC backup folder disconnected.', 'info')
  }, [showToast])

  // Debounced (1.5s) silent auto-save whenever shop data changes
  useEffect(() => {
    if (!hydrated || !isOwnerCloud || folderStatus !== 'connected' || !folderHandleRef.current) {
      return
    }
    if (folderSaveTimerRef.current) window.clearTimeout(folderSaveTimerRef.current)
    folderSaveTimerRef.current = window.setTimeout(() => {
      void runSilentFolderSave(true)
    }, 1500)
    return () => {
      if (folderSaveTimerRef.current) window.clearTimeout(folderSaveTimerRef.current)
    }
  }, [
    hydrated,
    isOwnerCloud,
    folderStatus,
    catalog,
    receipts,
    heldBills,
    stockMovements,
    stockTransfers,
    outsideEntries,
    dadaAbuEntries,
    dadaAbuSettlements,
    complaints,
    dailyExpenses,
    gallaRecords,
    customerKhata,
    chaiSlips,
    settings,
    runSilentFolderSave,
  ])

  const handleInstallPwa = useCallback(async () => {
    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt()
        const choice = await deferredInstallPrompt.userChoice
        if (choice.outcome === 'accepted') {
          setIsPwaInstalled(true)
          setDeferredInstallPrompt(null)
        }
      } catch {
        // Fallback hint below
      }
      return
    }
    showToast(
      'Chrome/Edge: click Install icon in address bar (or Menu → Install Hanan POS). iPhone: Share → Add to Home Screen.',
      'info',
    )
  }, [deferredInstallPrompt, showToast])

  const handleExportBackupExcel = useCallback(() => {
    const stamp = getPktDateKey(Date.now())
    exportCsvExcel(
      `hanan-pos-sales-backup-${stamp}.csv`,
      ['Invoice', 'Date', 'Customer', 'Salesman', 'Payment', 'Subtotal', 'Discount', 'Total', 'Profit', 'Status', 'Deleted'],
      receipts.map((r) => [
        r.invoiceNumber,
        new Date(r.createdAt).toLocaleString(),
        r.customerName || '',
        r.salesman,
        r.paymentMethod,
        r.subtotal,
        r.discount,
        r.total,
        r.profit ?? '',
        r.status,
        r.deletedAt ? 'Yes' : 'No',
      ]),
    )
    showToast('Excel CSV Sales Backup downloaded!', 'success')
  }, [receipts, showToast])

  // Personal Staff Commission, 150k Target & 14-Day History (STRICT PKT + current user ONLY!)
  const staffEarnings = useMemo(() => {
    if (!isStaff || !user) return null
    const myUid = user.uid
    const myName = (assignedSalesman || salesman || '').trim().toLowerCase()
    const now = Date.now()
    const todayStart = startOfPktDay(now)
    const todayKey = getPktDateKey(now)
    const monthPrefix = todayKey.slice(0, 7)
    const monthStartMs = new Date(`${monthPrefix}-01T00:00:00+05:00`).getTime()
    const dayMs = 86_400_000

    // Exclude deleted, Rejected, and unapproved Pending Approval bills; strictly match current user!
    const myValidBills = receipts.filter((r) => {
      if (r.deletedAt) return false
      if (r.status === 'Rejected' || r.status === 'Pending Approval') return false
      if (r.createdByUid) return r.createdByUid === myUid
      if (myName) return (r.salesman || '').trim().toLowerCase() === myName
      return false
    })

    const getProfit = (r: Receipt) => {
      if (typeof r.profit === 'number' && Number.isFinite(r.profit)) return r.profit
      let gross = 0
      let hasCost = false
      for (const it of r.items || []) {
        if (typeof it.purchaseCost === 'number' && Number.isFinite(it.purchaseCost)) {
          hasCost = true
          gross += (it.price - it.purchaseCost) * it.qty
        }
      }
      return hasCost ? Math.round(gross - (r.discount || 0)) : 0
    }

    const todayBillsList = myValidBills.filter((r) => getPktDateKey(r.createdAt) === todayKey)
    const todaySales = todayBillsList.reduce((sum, r) => sum + r.total, 0)
    const todayProfit = todayBillsList.reduce((sum, r) => sum + getProfit(r), 0)
    const monthSales = myValidBills
      .filter((r) => r.createdAt >= monthStartMs)
      .reduce((sum, r) => sum + r.total, 0)

    const todayCommission = calcProfitCommission(todayProfit)
    // Strictly 1-day (today PKT) target & bonus — NOT multi-day or monthly!
    const target = calcTargetBonus(todaySales)

    // Build 14-day PKT day-by-day history (newest first — covers 6d, 7d, 14d toggles)
    const history: StaffHistoryDay[] = []
    for (let i = 0; i < 14; i++) {
      const start = todayStart - i * dayMs
      const end = start + dayMs - 1
      const dateKey = getPktDateKey(start)
      const dayBills = myValidBills.filter((r) => r.createdAt >= start && r.createdAt <= end)
      const sales = dayBills.reduce((s, r) => s + r.total, 0)
      const profit = dayBills.reduce((s, r) => s + getProfit(r), 0)
      const commission = calcProfitCommission(profit)
      const dayTarget = calcTargetBonus(sales)
      const dt = new Date(start + 12 * 3600_000)
      const label =
        i === 0
          ? 'Today'
          : i === 1
            ? 'Yesterday'
            : dt.toLocaleDateString('en-GB', {
                timeZone: 'Asia/Karachi',
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })
      history.push({
        dateKey,
        label,
        bills: dayBills.length,
        sales,
        commission,
        earning: commission + dayTarget.bonus,
      })
    }

    return {
      todaySales,
      todayBills: todayBillsList.length,
      todayCommission,
      monthSales,
      targetPct: target.progressPct,
      targetAchieved: target.achieved,
      targetBonus: target.bonus,
      totalEarning: todayCommission + target.bonus,
      history,
    }
  }, [isStaff, user, assignedSalesman, salesman, receipts])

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

  const handleDirectScrapBuyFromRegister = useCallback(
    (payload: { line: ScrapLineItem; source: MoneySource; customerName?: string }) => {
      const rec: ScrapIntakeRecord = {
        id: generateId('si'),
        dateKey: getPktDateKey(Date.now()),
        kind: 'direct_purchase',
        lines: [payload.line],
        totalWeightKg: payload.line.weightKg,
        totalAmount: payload.line.amount,
        source: payload.source,
        customerName: payload.customerName,
        handledBy: salesman || userRef.current?.displayName || 'Owner',
        createdAt: Date.now(),
      }
      handleAddScrapIntake(rec)
      showToast(
        `Scrap kharida: ${payload.line.weightKg} kg ${payload.line.categoryName} (Rs. ${payload.line.amount.toLocaleString('en-PK')})`,
        'success',
      )
    },
    [handleAddScrapIntake, salesman, showToast],
  )

  // Chai / Washing Machine / Pankha / Silai Machine Slip Actions (tracked separately from sales revenue)
  const handlePrintChaiSlip = useCallback(
    async (
      cups: number,
      note: string,
      slipNode: HTMLElement | null,
      itemType: QuickSlipItemType = 'chai',
      slipSalesman?: string,
    ) => {
      const dateKey = getTodayDateKey()
      const todayCount = chaiSlips
        .filter((s) => s.dateKey === dateKey)
        .reduce((max, s) => Math.max(max, s.slipNumber), 0)
      const meta = getQuickSlipMeta(itemType)
      const slip: ChaiSlipRecord = {
        id: generateId('chai'),
        slipNumber: todayCount + 1,
        dateKey,
        cups,
        itemType,
        salesman: meta.needsSalesman ? slipSalesman?.trim() || undefined : undefined,
        note: note || undefined,
        createdBy: (assignedSalesman || userRef.current?.displayName || salesman || (roleRef.current === 'owner' ? 'Owner' : 'Staff')).slice(0, 100),
        createdAt: Date.now(),
      }
      setChaiSlips((prev) => {
        const next = [slip, ...prev]
        saveAllChaiSlips(next)
        return next
      })
      if (
        userRef.current &&
        (roleRef.current === 'owner' ||
          (roleRef.current === 'staff' && permissionsRef.current.canPrintChaiSlip))
      ) {
        void saveCloudChaiSlip(slip).catch((err) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) return
          showToast(`Chai sync error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
        })
      }
      const slipLabel =
        itemType === 'chai'
          ? `Chai slip #${slip.slipNumber} (${cups} cup${cups > 1 ? 's' : ''})`
          : `${meta.label} slip #${slip.slipNumber} (${cups}${slip.salesman ? ` • ${slip.salesman}` : ''})`
      if (Capacitor.isNativePlatform()) {
        const raster = await buildRasterEscPosFromNode(slipNode, settingsRef.current)
        const bytes = raster || buildEscPosChaiSlip(slip, settingsRef.current)
        const res = await printRawBytesToLan(bytes, settingsRef.current)
        showToast(
          res.ok
            ? `${slipLabel} printed!`
            : `Slip saved locally — printer error: ${res.message}`,
          res.ok ? 'success' : 'error',
        )
      } else {
        printChaiSlipFromComputer(slip, settingsRef.current)
        showToast(`${slipLabel} sent to printer!`, 'success')
      }
    },
    [assignedSalesman, chaiSlips, salesman, showToast],
  )

  const handleDeleteChaiSlip = useCallback((id: string) => {
    setChaiSlips((prev) => {
      const next = prev.filter((s) => s.id !== id)
      saveAllChaiSlips(next)
      return next
    })
    if (
      userRef.current &&
      (roleRef.current === 'owner' ||
        (roleRef.current === 'staff' && permissionsRef.current.canPrintChaiSlip))
    ) {
      void deleteCloudChaiSlip(id).catch(() => {})
    }
  }, [])

  const handleResetTodayChai = useCallback(() => {
    const todayKey = getTodayDateKey()
    const removedIds = chaiSlips.filter((s) => s.dateKey === todayKey).map((s) => s.id)
    setChaiSlips((prev) => {
      const next = prev.filter((s) => s.dateKey !== todayKey)
      saveAllChaiSlips(next)
      return next
    })
    if (
      userRef.current &&
      (roleRef.current === 'owner' ||
        (roleRef.current === 'staff' && permissionsRef.current.canPrintChaiSlip))
    ) {
      for (const id of removedIds) {
        void deleteCloudChaiSlip(id).catch(() => {})
      }
    }
    showToast("Today's chai tally cleared.", 'info')
  }, [chaiSlips, showToast])

  useEffect(() => {
    if (isAttendanceOnlyStaff && activeTab !== 'staff_attendance') {
      setActiveTab('staff_attendance')
    }
  }, [isAttendanceOnlyStaff, activeTab])

  const handleNavigateTab = useCallback(
    (tab: TabId) => {
      if (isAttendanceOnlyStaff && tab !== 'staff_attendance') {
        setActiveTab('staff_attendance')
        showToast('Yeh account sirf Haazri ke liye hai.', 'info')
        return
      }
      if (tab === 'dashboard' || tab === 'reports') {
        if (!isOwnerCloud) {
          showToast(
            tab === 'dashboard' ? 'Owner Dashboard is Owner-only.' : 'Reports are Owner-only.',
            'info',
          )
          return
        }
        if (!pinUnlocked) {
          setPendingPinTab(tab)
          setPinModalOpen(true)
          return
        }
      }
      if (tab === 'complaints' && !canAccessComplaints) {
        showToast('Breakage & Complaints access is disabled by Owner.', 'info')
        return
      }
      if (tab === 'transfers' && !canAccessTransfers) {
        showToast('Stock Transfer access is disabled by Owner.', 'info')
        return
      }
      if (tab === 'dada_abu' && !canAccessDadaAbu) {
        showToast('Dada Abu Khata access is disabled by Owner.', 'info')
        return
      }
      if (tab === 'staff_khata' && !isOwnerCloud && !canViewOwnKhata) {
        showToast('My Running Khata access is disabled by Owner.', 'info')
        return
      }
      if (tab === 'staff_attendance' && !isOwnerCloud && !canMarkAttendance) {
        showToast('Haazri access is disabled by Owner.', 'info')
        return
      }
      if (
        (tab === 'outside_khata' ||
          tab === 'trash' ||
          tab === 'expenses' ||
          tab === 'galla' ||
          tab === 'accounts' ||
          tab === 'scrap' ||
          tab === 'maal_trips' ||
          tab === 'activity_log' ||
          tab === 'customer_khata') &&
        !isOwnerCloud
      ) {
        showToast('This section is Owner-only.', 'info')
        return
      }
      setActiveTab(tab)
    },
    [isAttendanceOnlyStaff, isOwnerCloud, pinUnlocked, canAccessComplaints, canAccessTransfers, canAccessDadaAbu, canViewOwnKhata, canMarkAttendance, showToast],
  )

  // Global PC Keyboard Shortcuts (F1 = Sale/Register, F2 = Quick Expense, F3 = Items, F4 = Dashboard)
  useEffect(() => {
    if (!isCloudMember || isAttendanceOnlyStaff) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault()
        handleNavigateTab('register')
        setRegisterFocusTick((n) => n + 1)
      } else if (e.key === 'F2' && isOwnerCloud) {
        e.preventDefault()
        setQuickExpenseCategory('Chai')
        setQuickExpenseOpen(true)
      } else if (e.key === 'F3') {
        e.preventDefault()
        handleNavigateTab('items')
      } else if (e.key === 'F4' && isOwnerCloud) {
        e.preventDefault()
        handleNavigateTab('dashboard')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCloudMember, isAttendanceOnlyStaff, isOwnerCloud, handleNavigateTab])

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => !c.deletedAt && c.status !== 'delivered').length,
    [complaints],
  )

  const trashCount = useMemo(
    () =>
      receipts.filter((r) => Boolean(r.deletedAt)).length +
      catalog.filter((i) => Boolean(i.deletedAt)).length,
    [receipts, catalog],
  )

  const nextComplaintNumber = `CMP-${settings.nextComplaintSeq || 104}`

  // STRICT AUTH & ACTIVATION GATE — Zero shop data displayed before Active sign-in!
  if (!authReady || !user || !isCloudMember) {
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      <UpdateBanner />
        <AuthGate
          authReady={authReady}
          user={user}
          cloudRole={cloudRole}
          needsExternalBrowser={needsExternalBrowser}
          onSignIn={() => void handleSignIn()}
          onSignInWithCredentials={handleSignInWithCredentials}
          onSignOut={() => void handleSignOut()}
        />
      </>
    )
  }

  // DEDICATED ATTENDANCE-ONLY PORTAL — NO Billing, Items, Receipts, Printing, Settings, or Menu!
  if (isAttendanceOnlyStaff) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#1C211E]">
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      <UpdateBanner />
        <header className="sticky top-0 z-30 border-b border-[#E8E4DA] bg-[#F6F4EE]/95 backdrop-blur-md pt-safe">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={settings.originalLogoUrl}
                alt={settings.shortName}
                className="h-9 w-9 shrink-0 rounded-xl border border-[#E5E2D9] bg-white object-contain p-0.5 shadow-2xs"
              />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold leading-tight text-[#1C211E] sm:text-[15px]">
                  {settings.shortName}
                </h1>
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#146356]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E2EFEA] px-2 py-0.5 ring-1 ring-[#C5DDD4]">
                    Haazri Only
                  </span>
                  <span className="truncate text-[#5A625D]">
                    {assignedSalesman || user.displayName || 'Staff'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void runFullCloudSync(true)}
                title={isOnline ? 'Sync Now' : 'Offline — Data phone mein save ho raha hai'}
                className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
                  !isOnline
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : cloudSyncState === 'syncing'
                      ? 'border-sky-300 bg-sky-50 text-sky-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {!isOnline ? (
                  <WifiOff className="h-3.5 w-3.5" />
                ) : cloudSyncState === 'syncing' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wifi className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {!isOnline ? 'Offline' : cloudSyncState === 'syncing' ? 'Syncing' : 'Online'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 active:scale-95"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
          {!isOnline && (
            <div className="border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-bold text-amber-950">
              Internet band hai (Offline) — Haazri phone mein save ho rahi hai, net aate hi khud sync ho jayegi.
            </div>
          )}
        </header>
        <main className="flex-1 pb-6">
          <StaffAttendanceTab
            roster={staffRoster}
            records={attendanceRecords}
            lateAfterTime={attendanceConfig?.lateAfterTime || settings.lateAfterTime || '10:30'}
            attendanceConfig={attendanceConfig}
            actorName={user.displayName || assignedSalesman || 'Haazri Boy'}
            isOwner={false}
            receipts={[]}
            staffKhataEntries={[]}
            onChangeLateAfterTime={() => {}}
            onSaveAttendanceConfig={undefined}
            onVerifyOwnerPin={undefined}
            onSaveStaffMember={handleSaveStaffMember}
            onAddStaffDeduction={handleAddStaffKhataEntry}
            onMarkAttendance={handleMarkAttendance}
            onDeleteAttendance={handleDeleteAttendanceRecord}
            onOpenStaffKhata={undefined}
            onToast={showToast}
          />
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#1C211E]">
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <UpdateBanner />

      {/* Top App Header */}
      <header className="sticky top-0 z-30 border-b border-[#E8E4DA] bg-[#F6F4EE]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 lg:h-16 lg:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu sidebar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E2D9] bg-white text-[#1C211E] transition hover:bg-[#FBEAD6] active:scale-95"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img
              src={settings.originalLogoUrl}
              alt="Hanan Crockery Centre"
              className="hidden h-9 w-9 shrink-0 rounded-xl border border-[#E5E2D9] bg-white object-contain p-0.5 shadow-2xs sm:block"
            />
            <div className="min-w-0 overflow-hidden">
              <h1 className="truncate text-sm font-extrabold leading-tight tracking-tight text-[#1C211E] sm:text-[15px]">
                {settings.shortName}
              </h1>
              <div className="flex min-w-0 items-center gap-1 text-[10.5px] font-medium text-[#5A625D]">
                <span className="truncate font-mono">{nextInvoiceNumber}</span>
                <span className="shrink-0">•</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="inline-flex min-w-0 shrink-0 items-center gap-1 font-semibold text-[#146356]"
                >
                  <Cloud className="h-2.5 w-2.5 shrink-0" />
                  <span className="hidden sm:inline">Synced</span>
                  <span>{isOwnerCloud ? '(Owner)' : '(Staff)'}</span>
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
                  onClick={() => handleNavigateTab(id)}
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

          {/* Right Header Actions: Quick Sale (F1) + Expense (F2) [Desktop only] + Install PWA + Chai Slip + Requests + Approve + Printer + Queue */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                handleNavigateTab('register')
                setRegisterFocusTick((n) => n + 1)
              }}
              aria-label="Go to Sale / Billing (F1)"
              title="Sale / Billing (F1) — Focus Search & Scan"
              className={`hidden h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-extrabold shadow-xs transition active:scale-95 lg:flex ${
                activeTab === 'register'
                  ? 'border-[#0F4E44] bg-[#0F4E44] text-white ring-2 ring-[#146356]/30'
                  : 'border-[#146356] bg-[#146356] text-white hover:bg-[#0F4E44]'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Sale</span>
              <kbd className="rounded bg-white/20 px-1 py-0.5 text-[9px] font-bold tracking-wide text-white">
                F1
              </kbd>
            </button>

            {isOwnerCloud && (
              <button
                type="button"
                onClick={() => {
                  setQuickExpenseCategory('Chai')
                  setQuickExpenseOpen(true)
                }}
                aria-label="Add Quick Expense (F2)"
                title="Quick Expense / Kharcha (F2)"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-rose-600 bg-rose-600 px-2.5 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-rose-700 active:scale-95 lg:flex"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Expense</span>
                <kbd className="rounded bg-white/20 px-1 py-0.5 text-[9px] font-bold tracking-wide text-white">
                  F2
                </kbd>
              </button>
            )}

            {!Capacitor.isNativePlatform() && !isPwaInstalled && deferredInstallPrompt && (
              <button
                type="button"
                onClick={() => void handleInstallPwa()}
                aria-label="Install Hanan POS app"
                title="Install App (PC / Mobile)"
                className="flex h-9 items-center gap-1 rounded-xl border border-[#146356] bg-[#146356] px-2.5 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            {canPrintChaiSlip && (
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
            )}

            {isOwnerCloud && accessRequests.length > 0 && (
              <button
                type="button"
                onClick={() => setAccessRequestsOpen(true)}
                aria-label="Review new login access requests"
                className="relative flex h-9 animate-pulse items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-600 px-2.5 text-xs font-bold text-white shadow-sm transition active:scale-95"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Requests</span>
                <span className="tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-rose-700">
                  {accessRequests.length}
                </span>
              </button>
            )}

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
        {!isOnline && (
          <div className="flex items-center justify-center gap-2 border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-950">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>Internet band hai (Offline Mode) — bills aur data phone mein save ho raha hai, net aane par khud sync ho jayega.</span>
          </div>
        )}
        {isOnline && cloudSyncState === 'syncing' && (
          <div className="flex items-center justify-center gap-2 border-t border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-900">
            <RefreshCw className="h-3 w-3 shrink-0 animate-spin" />
            <span>Cloud par sync ho raha hai...</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!hydrated ? (
          <div className="flex h-64 items-center justify-center text-sm font-medium text-slate-500">
            Loading shop workspace...
          </div>
        ) : activeTab === 'register' ? (
          <RegisterTab
            catalog={catalog}
            cart={cart}
            customerName={customerName}
            customerPhone={customerPhone}
            paymentMethod={paymentMethod}
            transferChannel={transferChannel}
            isUdhaar={isUdhaar}
            isSplitPayment={isSplitPayment}
            splitCash={splitCash}
            splitOnline={splitOnline}
            activeSalesmen={activeBillingSalesmen}
            salesman={salesman}
            customTotal={customTotal}
            advancePaid={advancePaid}
            billScrapItems={billScrapItems}
            cashRefundSource={cashRefundSource}
            scrapCategories={scrapCategories}
            customerKhata={isOwnerCloud ? customerKhata : []}
            invoiceNumber={nextInvoiceNumber}
            heldBills={heldBills}
            requiresApproval={staffNeedsApproval}
            isStaff={isStaff}
            allowCloudPhoto={isCloudMember}
            focusSearchSignal={registerFocusTick}
            staffEarnings={staffEarnings}
            settings={settings}
            onAddCatalogItem={handleAddCatalogItem}
            onAddCartItems={handleAddCartItems}
            onAddOutsideItem={handleAddOutsideItem}
            onDirectScrapBuy={isOwnerCloud ? handleDirectScrapBuyFromRegister : undefined}
            canSaveToCatalog={canAddCatalog}
            canShare={canShareBill}
            onQuickAddItem={handleQuickAddItem}
            onUpdateCartItem={handleUpdateCartItem}
            onMoveCartItem={handleMoveCartItem}
            onRemoveCartItem={handleRemoveCartItem}
            onClearCart={() => {
              handleClearCart()
              setIsUdhaar(false)
              setIsSplitPayment(false)
              setSplitCash(0)
              setSplitOnline(0)
              setCustomerPhone('')
              setBillScrapItems([])
              setCashRefundSource('upar_galla')
            }}
            onChangeCustomerName={setCustomerName}
            onChangeCustomerPhone={setCustomerPhone}
            onChangePaymentMethod={setPaymentMethod}
            onChangeTransferChannel={setTransferChannel}
            onChangeIsUdhaar={setIsUdhaar}
            onChangeIsSplitPayment={setIsSplitPayment}
            onChangeSplitCash={setSplitCash}
            onChangeSplitOnline={setSplitOnline}
            onChangeSalesman={setSalesman}
            onChangeCustomTotal={setCustomTotal}
            onChangeAdvancePaid={setAdvancePaid}
            onChangeBillScrapItems={setBillScrapItems}
            onChangeCashRefundSource={setCashRefundSource}
            onToast={showToast}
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
            categoryDefs={categoryDefs}
            companies={companyDefs}
            isOwner={isOwnerCloud}
            canAdd={canAddCatalog}
            canEdit={canEditCatalog}
            canDelete={canDeleteCatalog}
            allowCloudPhoto={isCloudMember}
            defaultLowThreshold={settings.defaultLowStockThreshold || 3}
            onSaveItem={handleSaveCatalogItem}
            onRapidScanItem={handleRapidScanItem}
            onBulkSaveItems={handleBulkSaveCatalogItems}
            onDeleteItem={handleDeleteCatalogItem}
            onQuickAddToCart={handleAddCatalogItem}
            onAddCategory={isOwnerCloud || canEditSettings ? handleAddCategory : undefined}
            onRenameCategory={isOwnerCloud || canEditSettings ? handleRenameCategory : undefined}
            onDeleteCategory={isOwnerCloud || canEditSettings ? handleDeleteCategory : undefined}
            onAddSubCategory={isOwnerCloud || canEditSettings ? handleAddSubCategory : undefined}
            onRenameSubCategory={isOwnerCloud || canEditSettings ? handleRenameSubCategory : undefined}
            onDeleteSubCategory={isOwnerCloud || canEditSettings ? handleDeleteSubCategory : undefined}
            onAddCompany={isOwnerCloud || canEditSettings ? handleAddCompany : undefined}
          />
        ) : activeTab === 'purchases' && isOwnerCloud ? (
          <PurchasesTab
            suppliers={suppliers}
            grns={purchaseGrns}
            catalog={catalog}
            categoryDefs={categoryDefs}
            companies={companyDefs}
            shopShortName={settings.shortName || 'Hanan Crockery Centre'}
            nextGrnNumber={nextGrnNumber}
            actorName={user.displayName || 'Owner'}
            allowCloudPhoto={isCloudMember}
            onSaveSupplier={handleSaveSupplier}
            onDeleteSupplier={handleDeleteSupplier}
            onSaveGrn={handleSaveGrn}
            onDeleteGrn={handleDeleteGrn}
            onSaveCatalogItem={handleSaveCatalogItem}
            onQuickAddCategory={handleAddCategory}
            onQuickAddSubCategory={handleAddSubCategory}
            onQuickAddCompany={handleAddCompany}
            onToast={showToast}
          />
        ) : activeTab === 'receipts' ? (
          <ReceiptsTab
            receipts={receipts}
            settings={settings}
            isOwner={isOwnerCloud}
            isStaff={isStaff}
            staffUid={user.uid}
            staffSalesmanName={assignedSalesman || salesman}
            staffEarnings={staffEarnings}
            isCloudSynced={isCloudMember}
            pendingApprovalCount={pendingReceipts.length}
            onOpenApprovals={isOwnerCloud ? () => setApprovalsOpen(true) : undefined}
            onReprint={handleReprint}
            onApproveAndPrint={isOwnerCloud ? (r) => void handleApproveAndPrint(r) : undefined}
            onEditReceipt={isOwnerCloud ? handleRequestEditReceipt : undefined}
            onCopyBill={handleCopyBillToRegister}
            onReshare={handleReshare}
            onDeleteReceipt={isOwnerCloud ? handleDeleteReceipt : undefined}
            onSettleBalance={isOwnerCloud ? handleSettleReceiptBalance : undefined}
          />
        ) : activeTab === 'dashboard' && isOwnerCloud && pinUnlocked ? (
          <DashboardTab
            receipts={receipts}
            catalog={catalog}
            outsideEntries={outsideEntries}
            dadaAbuEntries={dadaAbuEntries}
            complaints={complaints}
            defaultLowThreshold={settings.defaultLowStockThreshold || 3}
            accountBalances={liveAccountBalances}
            darazBalance={liveDarazBalance}
            uparGallaLive={liveUparGallaExpected.expectedCash}
            dailyExpenses={dailyExpenses}
            committeeEntries={committeeEntries}
            staffKhataEntries={staffKhataEntries}
            darazEntries={darazEntries}
            customerKhata={customerKhata}
            scrapCategories={scrapCategories}
            scrapIntakes={scrapIntakes}
            scrapSales={scrapSales}
            maalTrips={maalTrips}
            dayLocks={dayLocks}
            onNavigateTab={handleNavigateTab}
            onOpenCloseDay={() => setCloseDayOpen(true)}
            onOpenApprovals={() => setApprovalsOpen(true)}
            onOpenChaiOrExpense={() => setActiveTab('expenses')}
            onOpenQuickExpense={(cat) => {
              setQuickExpenseCategory(cat || 'Chai')
              setQuickExpenseOpen(true)
            }}
            onSendNightlyWhatsApp={handleSendNightlyWhatsApp}
            onPreviewReceipt={(r) => setApprovalPreviewReceipt(r)}
            onLockDashboard={() => {
              setPinUnlocked(false)
              setActiveTab('register')
              showToast('Dashboard locked.', 'info')
            }}
          />
        ) : activeTab === 'reports' && isOwnerCloud && pinUnlocked ? (
          <ReportsTab
            receipts={receipts}
            catalog={catalog}
            dailyExpenses={dailyExpenses}
            scrapSales={scrapSales}
            staffRoster={staffRoster}
            staffKhataEntries={staffKhataEntries}
            settings={settings}
            onToast={showToast}
          />
        ) : activeTab === 'transfers' && canAccessTransfers ? (
          <TransfersTab
            catalog={catalog}
            transfers={stockTransfers}
            actorName={salesman || user.displayName || 'Owner'}
            onExecuteTransfer={handleExecuteTransfer}
          />
        ) : activeTab === 'dada_abu' && canAccessDadaAbu ? (
          <DadaAbuTab
            entries={dadaAbuEntries}
            settlements={dadaAbuSettlements}
            onAddEntry={handleAddDadaAbuEntry}
            onUpdateRate={handleUpdateDadaAbuRate}
            onDeleteEntry={handleDeleteDadaAbuEntry}
            onSettleWeek={handleSettleDadaAbuWeek}
          />
        ) : activeTab === 'complaints' && canAccessComplaints ? (
          <ComplaintsTab
            complaints={complaints}
            nextNumber={nextComplaintNumber}
            settings={settings}
            onAddComplaint={handleAddComplaint}
            onAdvanceStatus={handleAdvanceComplaintStatus}
            onToast={showToast}
          />
        ) : activeTab === 'outside_khata' && isOwnerCloud ? (
          <OutsideKhataTab
            entries={outsideEntries}
            onToggleSettled={handleToggleOutsideSettled}
            onUpdateCost={handleUpdateOutsideCost}
          />
        ) : activeTab === 'expenses' && isOwnerCloud ? (
          <ExpensesTab
            expenses={dailyExpenses}
            actorName={user.displayName || 'Owner'}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        ) : activeTab === 'galla' && isOwnerCloud ? (
          <GallaTab
            records={gallaRecords}
            receipts={receipts}
            outsideEntries={outsideEntries}
            expenses={dailyExpenses}
            darazEntries={darazEntries}
            accountEntries={accountEntries}
            staffKhataEntries={staffKhataEntries}
            committeeEntries={committeeEntries}
            peopleOptions={settings.salesmen}
            defaultPerson={user.displayName || 'Owner'}
            onSaveRecord={handleSaveGallaRecord}
            onAddDarazEntry={handleAddDarazEntry}
            onAddAccountEntry={handleAddAccountEntry}
            onAddCommitteeEntry={handleAddCommitteeEntry}
            onToast={showToast}
          />
        ) : activeTab === 'accounts' && isOwnerCloud ? (
          <AccountsTab
            receipts={receipts}
            entries={accountEntries}
            darazEntries={darazEntries}
            peopleOptions={settings.salesmen}
            defaultPerson={user.displayName || 'Owner'}
            onAddAccountEntry={handleAddAccountEntry}
            onAddDarazEntry={handleAddDarazEntry}
          />
        ) : activeTab === 'staff_attendance' && (isOwnerCloud || canMarkAttendance) ? (
          <StaffAttendanceTab
            roster={staffRoster}
            records={attendanceRecords}
            lateAfterTime={attendanceConfig?.lateAfterTime || settings.lateAfterTime || '10:30'}
            attendanceConfig={attendanceConfig}
            actorName={user.displayName || (isOwnerCloud ? 'Owner' : assignedSalesman || 'Haazri Boy')}
            isOwner={isOwnerCloud}
            receipts={isOwnerCloud ? receipts : []}
            staffKhataEntries={isOwnerCloud ? staffKhataEntries : []}
            onChangeLateAfterTime={handleChangeLateAfterTime}
            onSaveAttendanceConfig={isOwnerCloud ? handleSaveAttendanceConfig : undefined}
            onVerifyOwnerPin={isOwnerCloud ? handleVerifyAttendanceOwnerPin : undefined}
            onSaveStaffMember={handleSaveStaffMember}
            onDeleteStaffMember={isOwnerCloud ? handleDeleteStaffMember : undefined}
            onAddStaffDeduction={handleAddStaffKhataEntry}
            onMarkAttendance={handleMarkAttendance}
            onDeleteAttendance={handleDeleteAttendanceRecord}
            onOpenStaffKhata={
              isOwnerCloud
                ? (staffId) => {
                    setSelectedKhataStaffId(staffId)
                    setActiveTab('staff_khata')
                  }
                : undefined
            }
            onToast={showToast}
          />
        ) : activeTab === 'staff_khata' && (isOwnerCloud || canViewOwnKhata) ? (
          <StaffKhataTab
            roster={staffRoster}
            entries={staffKhataEntries}
            attendanceRecords={attendanceRecords}
            isOwner={isOwnerCloud}
            lockedStaffName={assignedSalesman || salesman}
            initialStaffId={selectedKhataStaffId}
            actorName={user.displayName || 'Owner'}
            onAddEntry={handleAddStaffKhataEntry}
            onSaveStaffMember={isOwnerCloud ? handleSaveStaffMember : undefined}
            onUpdateStaffSalary={
              isOwnerCloud
                ? (staff, salary) =>
                    handleSaveStaffMember({
                      ...staff,
                      monthlySalary: salary > 0 ? salary : undefined,
                    })
                : undefined
            }
            onDeleteStaffMember={isOwnerCloud ? handleDeleteStaffMember : undefined}
          />
        ) : activeTab === 'scrap' && isOwnerCloud ? (
          <ScrapTab
            categories={scrapCategories}
            intakes={scrapIntakes}
            sales={scrapSales}
            openTrips={maalTrips.filter((t) => !t.deletedAt && t.status === 'open')}
            actorName={user.displayName || 'Owner'}
            initialLinkTripId={scrapLinkTripId}
            onClearInitialLinkTrip={() => setScrapLinkTripId(null)}
            onSaveCategories={handleSaveScrapCategories}
            onAddIntake={handleAddScrapIntake}
            onAddDealerSale={handleAddScrapDealerSale}
            onSettleDealerSale={handleSettleDealerSale}
            onDeleteDealerSale={handleDeleteScrapDealerSale}
            onOpenMaalTrips={() => setActiveTab('maal_trips')}
            onToast={showToast}
          />
        ) : activeTab === 'maal_trips' && isOwnerCloud ? (
          <MaalTripsTab
            trips={maalTrips}
            scrapSales={scrapSales}
            peopleOptions={settings.salesmen}
            defaultPerson={user.displayName || 'Owner'}
            onCreateTrip={handleCreateMaalTrip}
            onUpdateTrip={handleUpdateMaalTrip}
            onRequestCloseTrip={handleRequestCloseTrip}
            onOpenScrapForTrip={(tripId) => {
              setScrapLinkTripId(tripId)
              setActiveTab('scrap')
            }}
            onToast={showToast}
          />
        ) : activeTab === 'activity_log' && isOwnerCloud ? (
          <ActivityLogTab logs={activityLogs} />
        ) : activeTab === 'customer_khata' && isOwnerCloud ? (
          <CustomerKhataTab
            entries={customerKhata}
            receipts={receipts}
            shopShortName={settings.shortName}
            onSaveCustomer={handleSaveCustomerKhata}
            onAddTransaction={handleAddCustomerKhataTx}
            onPreviewReceipt={(r) => setApprovalPreviewReceipt(r)}
            onReceiveForReceipt={handleReceiveCustomerKhataForReceipt}
          />
        ) : activeTab === 'trash' && isOwnerCloud ? (
          <TrashTab
            receipts={receipts}
            catalog={catalog}
            onRestoreReceipt={handleRestoreReceipt}
            onRestoreItem={handleRestoreCatalogItem}
            onPermanentDeleteReceipt={handlePermanentDeleteReceipt}
            onPermanentDeleteItem={handlePermanentDeleteItem}
            onEmptyTrashReceipts={handleEmptyTrashReceipts}
            onEmptyTrashItems={handleEmptyTrashItems}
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
            staffInvites={staffInvites}
            accessRequests={accessRequests}
            canEditSettings={canEditSettings}
            isStaff={isStaff}
            ownersConfig={ownersConfig}
            onSaveOwners={isOwnerCloud ? handleSaveOwners : undefined}
            needsExternalBrowser={needsExternalBrowser}
            isSyncingSeed={isSyncingSeed}
            folderStatus={folderStatus}
            folderName={folderName}
            lastAutoSaveAt={lastAutoSaveAt}
            isAutoSavingFolder={isAutoSavingFolder}
            onBrowsePcFolder={isOwnerCloud ? () => void handleBrowsePcFolder() : undefined}
            onReconnectPcFolder={isOwnerCloud ? () => void handleReconnectPcFolder() : undefined}
            onSavePcFolderNow={isOwnerCloud ? () => void runSilentFolderSave(false) : undefined}
            onDisconnectPcFolder={isOwnerCloud ? () => void handleDisconnectPcFolder() : undefined}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            isPwaInstalled={isPwaInstalled}
            onInstallPwa={() => void handleInstallPwa()}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncSeedToCloud={handleSyncSeedToCloud}
            onOpenAccessRequests={() => setAccessRequestsOpen(true)}
            onExportBackupJson={isOwnerCloud ? handleExportBackupJson : undefined}
            onExportBackupExcel={isOwnerCloud ? handleExportBackupExcel : undefined}
            onAddStaffInvite={handleAddStaffInvite}
            onCreateStaffCredentials={handleCreateStaffCredentials}
            onToggleStaffInvite={handleToggleStaffInvite}
            onUpdateStaffPermissions={handleUpdateStaffPermissions}
            onDeleteStaffInvite={handleDeleteStaffInvite}
            onUpdateSettings={handleUpdateSettings}
            onTestPrint={handleTestPrint}
            onTestComputerPrint={handleTestComputerPrint}
            onOpenGoLiveReset={isOwnerCloud ? () => setGoLiveResetOpen(true) : undefined}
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
                onClick={() => handleNavigateTab(id)}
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
                  {id === 'settings' && isOwnerCloud && accessRequests.length > 0 && (
                    <span className="tabular-nums absolute -top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                      {accessRequests.length}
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

      {/* Collapsible Sidebar Menu */}
      <Sidebar
        open={sidebarOpen}
        activeTab={activeTab}
        isOwner={isOwnerCloud}
        canAccessTransfers={canAccessTransfers}
        canAccessDadaAbu={canAccessDadaAbu}
        canAccessComplaints={canAccessComplaints}
        canViewOwnKhata={canViewOwnKhata}
        canMarkAttendance={canMarkAttendance}
        pinUnlocked={pinUnlocked}
        userName={user.displayName || salesman || 'Shop User'}
        userEmail={user.email || ''}
        shopShortName={settings.shortName}
        logoUrl={settings.originalLogoUrl}
        badges={{
          cartPcs: totalCartPcs,
          pendingApprovals: isOwnerCloud ? pendingReceipts.length : 0,
          pendingComplaints: canAccessComplaints ? openComplaintsCount : 0,
          openTrips: isOwnerCloud ? maalTrips.filter((t) => !t.deletedAt && t.status === 'open').length : 0,
          trashCount: isOwnerCloud ? trashCount : 0,
        }}
        onClose={() => setSidebarOpen(false)}
        onSelectTab={handleNavigateTab}
        onLockDashboard={() => {
          setPinUnlocked(false)
          if (activeTab === 'dashboard') setActiveTab('register')
          showToast('Dashboard locked.', 'info')
        }}
        onSignOut={() => void handleSignOut()}
      />

      {/* Owner PIN Lock Modal */}
      <PinLockModal
        open={pinModalOpen}
        expectedPin={settings.ownerPin || '1234'}
        onClose={() => {
          setPinModalOpen(false)
          setPendingPinTab(null)
        }}
        onUnlock={() => {
          setPinUnlocked(true)
          setPinModalOpen(false)
          const targetTab = pendingPinTab
          setPendingPinTab(null)
          if (targetTab) {
            setActiveTab(targetTab)
          }
          showToast(
            targetTab === 'reports' ? 'Reports unlocked.' : 'Owner Dashboard unlocked.',
            'success',
          )
        }}
      />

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

      {/* Owner Access Requests Modal (instant login approvals) */}
      <AccessRequestsModal
        open={accessRequestsOpen}
        requests={accessRequests}
        salesmen={settings.salesmen}
        onClose={() => setAccessRequestsOpen(false)}
        onApprove={(req, name, perms) => void handleApproveAccessRequest(req, name, perms)}
        onReject={(req) => void handleRejectAccessRequest(req)}
      />

      {/* Owner Bill Approvals Console (2-Button Tally + PIN Approve) */}
      <ApprovalsModal
        open={approvalsOpen}
        pendingReceipts={pendingReceipts}
        settings={settings}
        soundEnabled={soundEnabled}
        actingOwnerName={user.displayName || 'Owner'}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onClose={() => setApprovalsOpen(false)}
        onTallyReceipt={handleTallyReceipt}
        onApproveAndPrint={(r) => void handleApproveAndPrint(r)}
        onApproveOnly={handleApproveOnly}
        onReject={handleRejectReceipt}
        onPreview={(r) => setApprovalPreviewReceipt(r)}
      />

      {/* Fast Counter 4-Digit Owner PIN Switch Modal */}
      <OwnerPinModal
        open={Boolean(ownerPinPrompt)}
        title={ownerPinPrompt?.title}
        subtitle={ownerPinPrompt?.subtitle}
        owners={ownersConfig}
        legacyOwnerPin={settings.ownerPin || '1234'}
        onClose={() => setOwnerPinPrompt(null)}
        onVerified={(owner) => ownerPinPrompt?.onConfirm(owner)}
      />

      {/* Locked Owner-Only Go-Live / Clear Demo Data Modal */}
      {isOwnerCloud && (
        <GoLiveResetModal
          open={goLiveResetOpen}
          counts={{
            receipts: receipts.length,
            heldBills: heldBills.length,
            staffKhata: staffKhataEntries.length,
            attendance: attendanceRecords.length,
            cashAndAccounts:
              gallaRecords.length +
              darazEntries.length +
              accountEntries.length +
              dailyExpenses.length +
              committeeEntries.length +
              dayLocks.length,
            partiesAndLogs:
              customerKhata.length +
              outsideEntries.length +
              dadaAbuEntries.length +
              dadaAbuSettlements.length +
              complaints.length +
              stockMovements.length +
              stockTransfers.length +
              maalTrips.length +
              chaiSlips.length,
            scrapTx: scrapIntakes.length + scrapSales.length,
            items: catalog.length,
          }}
          onClose={() => setGoLiveResetOpen(false)}
          onVerifyOwnerPin={handleVerifyAttendanceOwnerPin}
          onExportBackupFirst={handleExportBackupJson}
          onExecuteReset={handleExecuteGoLiveReset}
        />
      )}

      {/* Guided 4-Step Close Day Wizard */}
      <CloseDayModal
        open={closeDayOpen}
        dateKey={getPktDateKey(Date.now())}
        shopShortName={settings.shortName}
        ownerWhatsApp={settings.ownerWhatsApp}
        owners={ownersConfig}
        legacyOwnerPin={settings.ownerPin || '1234'}
        expectedUparCash={liveUparGallaExpected.expectedCash}
        openingCash={
          gallaRecords.find((r) => r.dateKey === getPktDateKey(Date.now()))?.openingCash ?? 0
        }
        receipts={receipts}
        expenses={dailyExpenses}
        committeeEntries={committeeEntries}
        darazEntries={darazEntries}
        accountEntries={accountEntries}
        staffKhataEntries={staffKhataEntries}
        scrapIntakes={scrapIntakes}
        scrapSales={scrapSales}
        maalTrips={maalTrips}
        peopleOptions={settings.salesmen}
        defaultPerson={user.displayName || 'Owner'}
        onClose={() => setCloseDayOpen(false)}
        onShiftToDaraz={(amt, handledBy, note) =>
          handleAddDarazEntry({
            id: generateId('drz'),
            dateKey: getPktDateKey(Date.now()),
            direction: 'in',
            category: 'Shift from Upar Galla',
            amount: amt,
            handledBy,
            note,
            createdAt: Date.now(),
          })
        }
        onFinalizeCloseDay={handleFinalizeCloseDay}
      />

      {/* Chai Slip Printer Modal (permission-gated) */}
      {canPrintChaiSlip && (
        <ChaiSlipModal
          open={chaiOpen}
          slips={chaiSlips}
          settings={settings}
          defaultSalesman={assignedSalesman || salesman}
          isStaff={isStaff}
          onClose={() => setChaiOpen(false)}
          onPrintChaiSlip={(cups, note, node, itemType, slipSalesman) =>
            void handlePrintChaiSlip(cups, note, node, itemType, slipSalesman)
          }
          onDeleteSlip={handleDeleteChaiSlip}
          onResetToday={handleResetTodayChai}
        />
      )}

      {/* Thermal Receipt Preview triggered from Approvals */}
      <ReceiptPreviewModal
        receipt={approvalPreviewReceipt}
        settings={settings}
        isOwner={isOwnerCloud}
        onClose={() => setApprovalPreviewReceipt(null)}
        onApproveAndPrint={isOwnerCloud ? (r) => void handleApproveAndPrint(r) : undefined}
        onEdit={isOwnerCloud ? handleRequestEditReceipt : undefined}
        onSettleBalance={isOwnerCloud ? handleSettleReceiptBalance : undefined}
        onReprint={(r) => {
          if (Capacitor.isNativePlatform()) {
            handleReprint(r)
          } else {
            printReceiptFromComputer(r, settings)
          }
        }}
        onReshare={handleReshare}
        onCopyBill={handleCopyBillToRegister}
        onDelete={isOwnerCloud ? handleDeleteReceipt : undefined}
      />

      {/* Edit Sale / Edit Receipt Modal (Owner Only — syncs items, stock & scrap immediately) */}
      <EditReceiptModal
        receipt={editingReceipt}
        catalog={catalog}
        scrapCategories={scrapCategories}
        settings={settings}
        onClose={() => setEditingReceipt(null)}
        onSave={handleSaveEditedReceipt}
        onToast={showToast}
      />

      {/* Quick Expense Modal (Owner Only — F2 shortcut or 1-tap category tiles) */}
      {isOwnerCloud && (
        <QuickExpenseModal
          open={quickExpenseOpen}
          initialCategory={quickExpenseCategory}
          actorName={user.displayName || 'Owner'}
          onClose={() => setQuickExpenseOpen(false)}
          onSave={handleAddExpense}
          onToast={showToast}
        />
      )}

      {/* Hidden ThermalReceipt kept inside viewport behind opaque bg so Android WebView always paints it */}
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
