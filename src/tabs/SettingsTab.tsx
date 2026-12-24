import type { User } from 'firebase/auth'
import {
  Check,
  Image as ImageIcon,
  Lock,
  Monitor,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Store,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { CloudSyncCard } from '../components/CloudSyncCard'
import { readFileAsDataUrl } from '../lib/dithering'
import { DEFAULT_SETTINGS, DEFAULT_URDU_POLICY } from '../lib/seedData'
import type {
  CloudRole,
  DitherMode,
  PaperWidthMm,
  PrinterStatus,
  ShopSettings,
  StaffInvite,
  StaffPermissions,
} from '../types'

interface SettingsTabProps {
  settings: ShopSettings
  isDithering: boolean
  printerStatus: PrinterStatus
  onCheckPrinterStatus: () => void
  user: User | null
  cloudRole: CloudRole
  assignedSalesman?: string
  canEditSettings?: boolean
  staffInvites: StaffInvite[]
  needsExternalBrowser: boolean
  isSyncingSeed: boolean
  onSignIn: () => void
  onSignOut: () => void
  onSyncSeedToCloud: () => void
  onAddStaffInvite: (email: string, salesmanName: string, permissions: StaffPermissions) => void
  onToggleStaffInvite: (invite: StaffInvite, active: boolean) => void
  onUpdateStaffPermissions: (invite: StaffInvite, permissions: StaffPermissions) => void
  onDeleteStaffInvite: (email: string) => void
  onUpdateSettings: (patch: Partial<ShopSettings>) => void
  onTestPrint: () => void
  onTestComputerPrint: () => void
  onToast: (text: string, tone?: 'success' | 'info' | 'error') => void
}

const PAPER_WIDTHS: { value: PaperWidthMm; label: string; cols: string }[] = [
  { value: 58, label: '58 mm', cols: '32 cols' },
  { value: 72, label: '72 mm', cols: '42 cols' },
  { value: 80, label: '80 mm', cols: '48 cols' },
]

const DITHER_MODES: { value: DitherMode; label: string }[] = [
  { value: 'floyd-steinberg', label: 'Floyd-Steinberg' },
  { value: 'atkinson', label: 'Atkinson' },
  { value: 'threshold', label: 'Threshold' },
]

export function SettingsTab({
  settings,
  isDithering,
  printerStatus,
  onCheckPrinterStatus,
  user,
  cloudRole,
  assignedSalesman,
  canEditSettings = true,
  staffInvites,
  needsExternalBrowser,
  isSyncingSeed,
  onSignIn,
  onSignOut,
  onSyncSeedToCloud,
  onAddStaffInvite,
  onToggleStaffInvite,
  onUpdateStaffPermissions,
  onDeleteStaffInvite,
  onUpdateSettings,
  onTestPrint,
  onTestComputerPrint,
  onToast,
}: SettingsTabProps) {
  const [newStaff, setNewStaff] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEditSettings) return
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readFileAsDataUrl(file)
      onUpdateSettings({ originalLogoUrl: dataUrl, showLogoOnReceipt: true })
      onToast('Logo uploaded and dithered for thermal printing.', 'success')
    } catch {
      onToast('Could not read that image file.', 'error')
    } finally {
      e.target.value = ''
    }
  }

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault()
    if (cloudRole === 'staff') return
    const name = newStaff.trim()
    if (!name) return
    if (settings.salesmen.some((s) => s.toLowerCase() === name.toLowerCase())) {
      onToast('Salesman already exists.', 'info')
      return
    }
    onUpdateSettings({ salesmen: [...settings.salesmen, name] })
    setNewStaff('')
    onToast(`Added ${name} to staff list.`, 'success')
  }

  const handleRemoveStaff = (name: string) => {
    if (cloudRole === 'staff') return
    if (settings.salesmen.length <= 1) {
      onToast('Keep at least one salesman in the list.', 'info')
      return
    }
    const next = settings.salesmen.filter((s) => s !== name)
    onUpdateSettings({
      salesmen: next,
      defaultSalesman: settings.defaultSalesman === name ? next[0] : settings.defaultSalesman,
    })
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Shop, Staff &amp; Printer Settings
        </h2>
        <p className="text-xs text-slate-500">
          Changes save offline &amp; sync across connected shop mobiles
        </p>
      </div>

      {/* 0. Cloud Sync & Staff Mobiles */}
      <CloudSyncCard
        user={user}
        cloudRole={cloudRole}
        assignedSalesman={assignedSalesman}
        salesmen={settings.salesmen}
        staffInvites={staffInvites}
        needsExternalBrowser={needsExternalBrowser}
        isSyncingSeed={isSyncingSeed}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
        onSyncSeedToCloud={onSyncSeedToCloud}
        onAddStaffInvite={onAddStaffInvite}
        onToggleStaffInvite={onToggleStaffInvite}
        onUpdateStaffPermissions={onUpdateStaffPermissions}
        onDeleteStaffInvite={onDeleteStaffInvite}
      />

      {/* 0b. Owner Approval Print Mode */}
      {cloudRole === 'owner' && (
        <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-2xs">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Bill Approval Mode (Before Print)
            </h3>
            <p className="text-[11px] text-slate-500">
              Staff jab mobile se bill bhejenge to pehle aapke computer/app par approval aayega.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ approvalPrintTarget: 'owner-computer' })}
              className={`rounded-2xl border p-3 text-left transition ${
                settings.approvalPrintTarget !== 'staff-phone'
                  ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700/20'
                  : 'border-slate-200 bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-extrabold text-slate-900">Owner Computer</div>
              <div className="mt-0.5 text-[10.5px] text-slate-500">
                Approve dabate hi is computer se bill niklega
              </div>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ approvalPrintTarget: 'staff-phone' })}
              className={`rounded-2xl border p-3 text-left transition ${
                settings.approvalPrintTarget === 'staff-phone'
                  ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700/20'
                  : 'border-slate-200 bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-extrabold text-slate-900">Staff Phone (LAN)</div>
              <div className="mt-0.5 text-[10.5px] text-slate-500">
                Approve hote hi staff phone se LAN print hoga
              </div>
            </button>
          </div>
        </section>
      )}

      {/* Lock Banner when Staff does not have Edit Settings permission */}
      {!canEditSettings && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <Lock className="h-4.5 w-4.5 shrink-0 text-amber-700" />
          <div className="text-xs font-semibold leading-relaxed">
            Shop details, logo aur printer settings Owner ne lock ki hui hain aur automatically
            Owner ke phone se sync hoti hain.
          </div>
        </div>
      )}

      <fieldset disabled={!canEditSettings} className="space-y-4 disabled:opacity-75">
        {/* 1. Shop Details */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Store className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Shop Details</h3>
              <p className="text-[11px] text-slate-500">
                Printed on every thermal receipt header &amp; footer
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="shop-name" className="mb-1 block text-xs font-semibold text-slate-600">
                  Full Shop Name
                </label>
                <input
                  id="shop-name"
                  type="text"
                  value={settings.shopName}
                  onChange={(e) => onUpdateSettings({ shopName: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
              <div>
                <label htmlFor="shop-short" className="mb-1 block text-xs font-semibold text-slate-600">
                  Short Header Name
                </label>
                <input
                  id="shop-short"
                  type="text"
                  value={settings.shortName}
                  onChange={(e) => onUpdateSettings({ shortName: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="shop-address" className="mb-1 block text-xs font-semibold text-slate-600">
                  Address
                </label>
                <input
                  id="shop-address"
                  type="text"
                  value={settings.address}
                  onChange={(e) => onUpdateSettings({ address: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
              <div>
                <label htmlFor="shop-phone" className="mb-1 block text-xs font-semibold text-slate-600">
                  Phone Number
                </label>
                <input
                  id="shop-phone"
                  type="tel"
                  value={settings.phone}
                  onChange={(e) => onUpdateSettings({ phone: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="urdu-policy" className="text-xs font-semibold text-slate-600">
                  Urdu Return / Exchange Policy Footer (RTL)
                </label>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ urduPolicy: DEFAULT_URDU_POLICY })}
                  className="text-[11px] font-semibold text-teal-700 hover:underline disabled:opacity-50"
                >
                  Restore default Urdu
                </button>
              </div>
              <textarea
                id="urdu-policy"
                dir="rtl"
                lang="ur"
                rows={3}
                value={settings.urduPolicy}
                onChange={(e) => onUpdateSettings({ urduPolicy: e.target.value })}
                className="font-urdu w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>
        </section>

        {/* 2. Logo & 1-Bit Monochrome Dithering */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <ImageIcon className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Logo &amp; Monochrome Dithering</h3>
                <p className="text-[11px] text-slate-500">
                  1-bit thermal bitmap preview for crisp ESC/POS printing
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={settings.showLogoOnReceipt}
                onChange={(e) => onUpdateSettings({ showLogoOnReceipt: e.target.checked })}
                className="h-4 w-4 rounded accent-teal-700"
              />
              Show
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <span className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Original
              </span>
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-slate-200">
                <img
                  src={settings.originalLogoUrl}
                  alt="Original shop logo"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="flex flex-col items-center rounded-2xl border border-slate-900/15 bg-white p-3 ring-1 ring-slate-200">
              <span className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-900">
                1-Bit Thermal {isDithering ? '…' : ''}
              </span>
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-dashed ring-slate-300">
                {settings.ditheredLogoUrl ? (
                  <img
                    src={settings.ditheredLogoUrl}
                    alt="1-bit monochrome dithered shop logo"
                    className="thermal-dither h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Processing...</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                Upload Shop Logo
              </button>
              <button
                type="
