import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  FileText,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  ReceiptText,
  Scale,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  Unlock,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import type { TabId } from '../types'

interface SidebarProps {
  open: boolean
  activeTab: TabId
  isOwner: boolean
  canAccessTransfers?: boolean
  canAccessDadaAbu?: boolean
  canAccessComplaints?: boolean
  canViewOwnKhata?: boolean
  canMarkAttendance?: boolean
  pinUnlocked: boolean
  userName: string
  userEmail: string
  shopShortName: string
  logoUrl: string
  badges: {
    cartPcs?: number
    pendingApprovals?: number
    pendingComplaints?: number
    openTrips?: number
    trashCount?: number
  }
  onClose: () => void
  onSelectTab: (tab: TabId) => void
  onLockDashboard: () => void
  onSignOut: () => void
}

interface NavItemDef {
  id: TabId
  label: string
  sub?: string
  icon: typeof ShoppingCart
  visible?: boolean
  pinProtected?: boolean
  badge?: number
  badgeTone?: string
}

export function Sidebar({
  open,
  activeTab,
  isOwner,
  canAccessTransfers = false,
  canAccessDadaAbu = false,
  canAccessComplaints = false,
  canViewOwnKhata = false,
  canMarkAttendance = false,
  pinUnlocked,
  userName,
  userEmail,
  shopShortName,
  logoUrl,
  badges,
  onClose,
  onSelectTab,
  onLockDashboard,
  onSignOut,
}: SidebarProps) {
  const groups: { title: string; items: NavItemDef[] }[] = [
    ...(isOwner
      ? [
          {
            title: 'Main',
            items: [
              {
                id: 'dashboard' as TabId,
                label: 'Dashboard',
                sub: 'Live Sale, Profit, Stock & Expenses',
                icon: LayoutDashboard,
                visible: true,
                pinProtected: true,
              },
            ],
          },
        ]
      : []),
    {
      title: 'Daily Operations',
      items: [
        { id: 'register', label: 'POS / Sale (F1)', icon: ShoppingCart, badge: badges.cartPcs, badgeTone: 'bg-[#146356] text-white' },
        { id: 'receipts', label: 'Receipts', icon: ReceiptText, badge: badges.pendingApprovals, badgeTone: 'bg-amber-600 text-white' },
        { id: 'items', label: 'Items & Inventory (F3)', icon: Package },
        {
          id: 'purchases',
          label: 'Purchase & GRN',
          sub: 'Suppliers, Invoices & Zebra Barcodes',
          icon: Truck,
          visible: isOwner,
        },
        {
          id: 'scrap',
          label: 'Scrap / Purane Bartan',
          sub: '9 Types, Kaat & Dealer Sales',
          icon: Scale,
          visible: isOwner,
        },
        {
          id: 'galla',
          label: 'Cash & 2-Galla',
          sub: 'Upar / Neeche / Committee',
          icon: Banknote,
          visible: isOwner,
        },
        {
          id: 'accounts',
          label: 'Accounts Ledger',
          sub: 'Bank, JazzCash, EasyPaisa',
          icon: Landmark,
          visible: isOwner,
        },
        {
          id: 'expenses',
          label: 'Daily Expenses (F2)',
          sub: 'Chai, Food, Loader, Misc',
          icon: Wallet,
          visible: isOwner,
        },
      ],
    },
    {
      title: 'People & Khatas',
      items: [
        {
          id: 'customer_khata',
          label: 'Customer Udhaar Khata',
          sub: 'Credit & WhatsApp Reminder',
          icon: Users,
          visible: isOwner,
        },
        {
          id: 'staff_attendance',
          label: isOwner ? 'Staff & Haazri' : 'Mark Haazri',
          sub: isOwner ? 'Arrival, Half-Day, Reports' : 'Morning Attendance Only',
          icon: Users,
          visible: isOwner || canMarkAttendance,
        },
        {
          id: 'staff_khata',
          label: isOwner ? 'Staff Running Khata' : 'My Running Khata',
          sub: 'Commission, Advance & Salary',
          icon: BookOpen,
          visible: isOwner || canViewOwnKhata,
        },
        {
          id: 'dada_abu',
          label: 'Dada Abu Weekly Khata',
          sub: 'Thu Weekly Settlement',
          icon: BookOpen,
          visible: isOwner || canAccessDadaAbu,
        },
        {
          id: 'outside_khata',
          label: 'Outside Market Khata',
          sub: 'Udhaar & True Profit',
          icon: Store,
          visible: isOwner,
        },
      ],
    },
    {
      title: 'Reports & Owner',
      items: [
        {
          id: 'reports',
          label: 'Reports & Hisab',
          sub: 'Profit, Expense, Stock, Comm. & Target',
          icon: FileText,
          visible: isOwner,
        },
        {
          id: 'maal_trips',
          label: 'Maal Trips',
          sub: 'Lahore & Gujranwala Kharidari',
          icon: Truck,
          visible: isOwner,
          badge: badges.openTrips,
          badgeTone: 'bg-sky-600 text-white',
        },
        {
          id: 'transfers',
          label: 'Stock Transfer',
          sub: 'Plaza / Godown / B2 Dispatch',
          icon: ArrowLeftRight,
          visible: isOwner || canAccessTransfers,
        },
        {
          id: 'complaints',
          label: 'Breakage & Complaints',
          sub: 'Lahore / Company Flow',
          icon: Wrench,
          visible: isOwner || canAccessComplaints,
          badge: badges.pendingComplaints,
          badgeTone: 'bg-rose-600 text-white',
        },
        {
          id: 'activity_log',
          label: 'Activity Log',
          sub: 'Owner-Only Audit Trail',
          icon: ShieldAlert,
          visible: isOwner,
        },
        {
          id: 'trash',
          label: 'Cancelled / Trash',
          sub: 'Soft-deleted bills & items',
          icon: Trash2,
          visible: isOwner,
          badge: badges.trashCount,
          badgeTone: 'bg-slate-600 text-white',
        },
        { id: 'settings', label: 'Settings & Backup', sub: 'Owners, PINs & PC Folder', icon: Settings },
      ],
    },
  ]

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="animate-slide-right relative z-10 flex h-full w-[300px] max-w-[86vw] flex-col bg-[#F6F4EE] shadow-2xl">
        {/* Top Shop Identity */}
        <div className="flex items-center justify-between border-b border-[#E5E2D9] bg-white px-4 py-4 pt-safe">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={logoUrl}
              alt={shopShortName}
              className="h-10 w-10 shrink-0 rounded-xl border border-[#E5E2D9] bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-[#1C211E]">{shopShortName}</div>
              <div className="truncate text-[10.5px] font-semibold text-[#146356]">
                {isOwner ? 'Main Owner Console' : 'Staff Mode'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3-Group Navigation List */}
        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
          {groups.map((grp) => {
            const visibleItems = grp.items.filter((i) => i.visible !== false)
            if (visibleItems.length === 0) return null
            return (
              <div key={grp.title} className="space-y-1">
                <div className="px-3 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#6A736E]">
                  {grp.title}
                </div>
                {visibleItems.map((item) => {
                  const Icon = item.icon
                  const active = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id)
                        onClose()
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2 text-left transition active:scale-[0.98] ${
                        active
                          ? 'bg-[#146356] text-white shadow-sm'
                          : 'text-[#1C211E] hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            active
                              ? 'bg-white/15 text-white'
                              : 'bg-white text-[#146356] ring-1 ring-[#E5E2D9]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 truncate text-xs font-bold">
                            <span>{item.label}</span>
                            {item.pinProtected &&
                              (pinUnlocked ? (
                                <Unlock
                                  className={`h-3 w-3 ${active ? 'text-emerald-200' : 'text-emerald-600'}`}
                                />
                              ) : (
                                <Lock
                                  className={`h-3 w-3 ${active ? 'text-amber-200' : 'text-amber-600'}`}
                                />
                              ))}
                          </div>
                          {item.sub && (
                            <div
                              className={`truncate text-[10px] ${
                                active ? 'text-emerald-100' : 'text-[#6A736E]'
                              }`}
                            >
                              {item.sub}
                            </div>
                          )}
                        </div>
                      </div>
                      {item.badge && item.badge > 0 ? (
                        <span
                          className={`tabular-nums flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${
                            active
                              ? 'bg-white text-[#146356]'
                              : item.badgeTone || 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </nav>

        {/* Bottom User & Lock Controls */}
        <div className="space-y-2 border-t border-[#E5E2D9] bg-white p-3.5 pb-safe">
          {isOwner && pinUnlocked && (
            <button
              type="button"
              onClick={() => {
                onLockDashboard()
                onClose()
              }}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Owner Dashboard
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900">{userName}</div>
              <div className="truncate text-[10px] text-slate-500">{userEmail}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                onSignOut()
                onClose()
              }}
              title="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
