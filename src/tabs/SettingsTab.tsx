import type { User } from 'firebase/auth'
import {
  Check,
  Download,
  FileSpreadsheet,
  FolderCheck,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Monitor,
  Palette,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Save,
  Smartphone,
  Store,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { CloudSyncCard } from '../components/CloudSyncCard'
import { OwnersSetupCard } from '../components/OwnersSetupCard'
import { readFileAsDataUrl } from '../lib/dithering'
import { formatDateTime } from '../lib/format'
import type { FolderLinkStatus } from '../lib/pcFolderBackup'
import { DEFAULT_SETTINGS, DEFAULT_URDU_POLICY } from '../lib/seedData'
import { APP_THEMES, applyTheme, loadSavedTheme, type AppThemeId } from '../lib/theme'
import type {
  AccessRequest,
  CloudRole,
  DitherMode,
  OwnerAccount,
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
  staffInvites: StaffInvite[]
  accessRequests?: AccessRequest[]
  canEditSettings?: boolean
  isStaff?: boolean
  ownersConfig?: OwnerAccount[]
  onSaveOwners?: (owners: OwnerAccount[]) => void
  needsExternalBrowser: boolean
  isSyncingSeed: boolean
  // Hybrid PC Folder Auto-Save (File System Access API)
  folderStatus?: FolderLinkStatus
  folderName?: string | null
  lastAutoSaveAt?: number | null
  isAutoSavingFolder?: boolean
  onBrowsePcFolder?: () => void
  onReconnectPcFolder?: () => void
  onSavePcFolderNow?: () => void
  onDisconnectPcFolder?: () => void
  // Installable PWA
  canInstallPwa?: boolean
  isPwaInstalled?: boolean
  onInstallPwa?: () => void
  onSignIn: () => void
  onSignOut: () => void
  onSyncSeedToCloud: () => void
  onOpenAccessRequests?: () => void
  onExportBackupJson?: () => void
  onExportBackupExcel?: () => void
  onAddStaffInvite: (email: string, salesmanName: string, permissions: StaffPermissions) => void
  onCreateStaffCredentials?: (
    identifier: string,
    password: string,
    salesmanName: string,
    permissions: StaffPermissions,
  ) => Promise<{ ok: boolean; errorMessage?: string }>
  onToggleStaffInvite: (invite: StaffInvite, active: boolean) => void
  onUpdateStaffPermissions: (invite: StaffInvite, permissions: StaffPermissions) => void
  onDeleteStaffInvite: (email: string) => void
  onUpdateSettings: (patch: Partial<ShopSettings>) => void
  onTestPrint: () => void
  onTestComputerPrint: () => void
  onOpenGoLiveReset?: () => void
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
  staffInvites,
  accessRequests = [],
  canEditSettings = true,
  isStaff = false,
  ownersConfig = [],
  onSaveOwners,
  needsExternalBrowser,
  isSyncingSeed,
  folderStatus = 'unsupported',
  folderName = null,
  lastAutoSaveAt = null,
  isAutoSavingFolder = false,
  onBrowsePcFolder,
  onReconnectPcFolder,
  onSavePcFolderNow,
  onDisconnectPcFolder,
  canInstallPwa = false,
  isPwaInstalled = false,
  onInstallPwa,
  onSignIn,
  onSignOut,
  onSyncSeedToCloud,
  onOpenAccessRequests,
  onExportBackupJson,
  onExportBackupExcel,
  onAddStaffInvite,
  onCreateStaffCredentials,
  onToggleStaffInvite,
  onUpdateStaffPermissions,
  onDeleteStaffInvite,
  onUpdateSettings,
  onTestPrint,
  onTestComputerPrint,
  onOpenGoLiveReset,
  onToast,
}: SettingsTabProps) {
  const [newStaff, setNewStaff] = useState('')
  const [activeTheme, setActiveTheme] = useState<AppThemeId>(() => loadSavedTheme())
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
        accessRequests={accessRequests}
        needsExternalBrowser={needsExternalBrowser}
        isSyncingSeed={isSyncingSeed}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
        onSyncSeedToCloud={onSyncSeedToCloud}
        onOpenAccessRequests={onOpenAccessRequests}
        onAddStaffInvite={onAddStaffInvite}
        onCreateStaffCredentials={onCreateStaffCredentials}
        onToggleStaffInvite={onToggleStaffInvite}
        onUpdateStaffPermissions={onUpdateStaffPermissions}
        onDeleteStaffInvite={onDeleteStaffInvite}
      />

      {/* 0a. App Theme (Local per device — Owner & Staff dono change kar sakte hain) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
            <Palette className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">App Theme (Rang / Dark Mode)</h3>
            <p className="text-[11px] text-slate-500">
              Is phone / PC ke liye pasandeeda theme chunein — thermal receipt hamesha saaf white paper par black ink hi print hogi
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {APP_THEMES.map((t) => {
            const selected = activeTheme === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTheme(t.id)
                  applyTheme(t.id)
                  onToast(`Theme: ${t.label}`, 'success')
                }}
                aria-pressed={selected}
                className={`relative rounded-2xl border p-3 text-left transition ${
                  selected
                    ? 'border-[#146356] bg-[#E2EFEA]/70 ring-2 ring-[#146356]/25'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className="flex h-8 w-12 items-center justify-center overflow-hidden rounded-lg border border-black/10 p-1"
                    style={{ backgroundColor: t.bgSwatch }}
                  >
                    <span
                      className="flex h-full w-full items-center justify-end rounded border border-black/10 px-1"
                      style={{ backgroundColor: t.cardSwatch }}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: t.accentSwatch }}
                      />
                    </span>
                  </span>
                  {selected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#146356] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="text-xs font-extrabold text-slate-900">{t.label}</div>
                <div className="mt-0.5 text-[10.5px] text-slate-500">{t.subtitle}</div>
              </button>
            )
          })}
        </div>
      </section>

      {!canEditSettings && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <Lock className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold">Settings Locked by Owner</div>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-amber-900/85">
              Dukan ka naam, logo, size, font, address, paper aur printer ki settings sirf Owner
              change kar sakta hai. Aapke phone par Owner ki exact settings sync hain taake har bill
              ek jaisa print ho.
            </p>
          </div>
        </div>
      )}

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

      {/* 1. Shop Details */}
      <fieldset
        disabled={!canEditSettings}
        className={`space-y-4 border-0 p-0 ${!canEditSettings ? 'opacity-75' : ''}`}
      >
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Store className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Shop Details</h3>
            <p className="text-[11px] text-slate-500">Printed on every thermal receipt header & footer</p>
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
                Address <span className="font-normal text-slate-400">(Enter = new line)</span>
              </label>
              <textarea
                id="shop-address"
                rows={2}
                value={settings.address}
                onChange={(e) => onUpdateSettings({ address: e.target.value })}
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-snug text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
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
                className="text-[11px] font-semibold text-teal-700 hover:underline"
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
              <h3 className="text-sm font-bold text-slate-900">Logo & Monochrome Dithering</h3>
              <p className="text-[11px] text-slate-500">1-bit thermal bitmap preview for crisp ESC/POS printing</p>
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
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white transition hover:bg-slate-800 active:scale-[0.98]"
            >
              <Upload className="h-4 w-4" />
              Upload Shop Logo
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  originalLogoUrl: DEFAULT_SETTINGS.originalLogoUrl,
                  ditherThreshold: DEFAULT_SETTINGS.ditherThreshold,
                  ditherMode: DEFAULT_SETTINGS.ditherMode,
                })
              }
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Default
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Dither Algorithm
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {DITHER_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => onUpdateSettings({ ditherMode: m.value })}
                    className={`h-9 rounded-lg px-2 text-[10.5px] font-bold transition ${
                      settings.ditherMode === m.value
                        ? 'bg-teal-700 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {m.label.split('-')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <span>Ink Darkness</span>
                <span className="tabular-nums text-slate-900">{settings.ditherThreshold}</span>
              </div>
              <input
                type="range"
                min={60}
                max={220}
                step={5}
                value={settings.ditherThreshold}
                onChange={(e) => onUpdateSettings({ ditherThreshold: Number(e.target.value) })}
                aria-label="Monochrome dithering threshold"
                className="h-9 w-full accent-teal-700"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <span>Receipt Logo Size</span>
              <span className="tabular-nums text-slate-900">{settings.logoSizePx || 290} px</span>
            </div>
            <input
              type="range"
              min={80}
              max={340}
              step={5}
              value={settings.logoSizePx || 290}
              onChange={(e) => onUpdateSettings({ logoSizePx: Number(e.target.value) })}
              aria-label="Receipt logo size in pixels"
              className="h-8 w-full accent-teal-700"
            />
          </div>
        </div>
      </section>

      {/* 3. Thermal Paper Layout */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Ruler className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Thermal Paper Layout</h3>
            <p className="text-[11px] text-slate-500">Adjust roll width & side margins (default 72 mm)</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {PAPER_WIDTHS.map((pw) => {
            const active = settings.paper.widthMm === pw.value
            return (
              <button
                key={pw.value}
                type="button"
                onClick={() =>
                  onUpdateSettings({ paper: { ...settings.paper, widthMm: pw.value } })
                }
                className={`flex flex-col items-center justify-center rounded-2xl border py-3 transition active:scale-[0.98] ${
                  active
                    ? 'border-teal-700 bg-teal-50 text-teal-900 ring-1 ring-teal-700/20'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span className="text-sm font-extrabold">{pw.label}</span>
                <span className="text-[10.5px] text-slate-500">{pw.cols}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Left / Right Paper Margin</span>
            <span className="tabular-nums font-bold text-slate-900">
              {settings.paper.marginMm} mm
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={settings.paper.marginMm}
            onChange={(e) =>
              onUpdateSettings({
                paper: { ...settings.paper, marginMm: Number(e.target.value) },
              })
            }
            aria-label="Paper horizontal margin in millimeters"
            className="h-8 w-full accent-teal-700"
          />
        </div>
      </section>
      </fieldset>

      {/* 4. LAN Thermal Printer (ESC/POS) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Printer className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">LAN Thermal Printer (ESC/POS)</h3>
              <p className="text-[11px] text-slate-500">
                Raw TCP socket endpoint for Android Capacitor APK
              </p>
            </div>
          </div>
        </div>

        {/* Live Printer Availability Status Banner */}
        <div
          className={`mb-4 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
            printerStatus.state === 'online'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : printerStatus.state === 'offline'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : printerStatus.state === 'checking'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                printerStatus.state === 'online'
                  ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)]'
                  : printerStatus.state === 'offline'
                    ? 'bg-rose-500'
                    : printerStatus.state === 'checking'
                      ? 'animate-pulse bg-amber-500'
                      : 'bg-slate-400'
              }`}
            />
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight">
                {printerStatus.state === 'online'
                  ? `Printer Online${printerStatus.latencyMs ? ` • ${printerStatus.latencyMs}ms` : ''}`
                  : printerStatus.state === 'offline'
                    ? 'Printer Offline / Not Reachable'
                    : printerStatus.state === 'checking'
                      ? 'Checking printer connection…'
                      : 'Live LAN Check (Android APK)'}
              </div>
              <div className="truncate text-[10.5px] opacity-80">
                {printerStatus.state === 'online'
                  ? `${settings.printer.ip}:${settings.printer.port} is connected & ready`
                  : printerStatus.error || 'Ensure phone & printer share the same Wi-Fi'}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={printerStatus.state === 'checking'}
            onClick={onCheckPrinterStatus}
            className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-current/20 bg-white/80 px-2.5 text-[11px] font-bold transition hover:bg-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3 w-3 ${printerStatus.state === 'checking' ? 'animate-spin' : ''}`}
            />
            Check
          </button>
        </div>

        <fieldset
          disabled={!canEditSettings}
          className={`border-0 p-0 ${!canEditSettings ? 'opacity-75' : ''}`}
        >
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <div>
            <label htmlFor="printer-ip" className="mb-1 block text-xs font-semibold text-slate-600">
              Printer IP Address
            </label>
            <input
              id="printer-ip"
              type="text"
              inputMode="decimal"
              value={settings.printer.ip}
              onChange={(e) =>
                onUpdateSettings({ printer: { ...settings.printer, ip: e.target.value } })
              }
              placeholder="192.168.0.102"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
          <div>
            <label htmlFor="printer-port" className="mb-1 block text-xs font-semibold text-slate-600">
              Port
            </label>
            <input
              id="printer-port"
              type="number"
              inputMode="numeric"
              value={settings.printer.port}
              onChange={(e) =>
                onUpdateSettings({
                  printer: {
                    ...settings.printer,
                    port: parseInt(e.target.value, 10) || 9100,
                  },
                })
              }
              placeholder="9100"
              className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </div>

        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <div className="text-xs font-bold text-slate-900">Auto-Cut Paper</div>
              <div className="text-[10.5px] text-slate-500">Send GS V 66 after receipt</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.printer.autoCut}
              onClick={() =>
                onUpdateSettings({
                  printer: { ...settings.printer, autoCut: !settings.printer.autoCut },
                })
              }
              className={`relative h-7 w-12 rounded-full transition ${
                settings.printer.autoCut ? 'bg-teal-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.printer.autoCut ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <div className="text-xs font-bold text-slate-900">Open Cash Drawer</div>
              <div className="text-[10.5px] text-slate-500">Send ESC p kick pulse</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.printer.openDrawer}
              onClick={() =>
                onUpdateSettings({
                  printer: { ...settings.printer, openDrawer: !settings.printer.openDrawer },
                })
              }
              className={`relative h-7 w-12 rounded-full transition ${
                settings.printer.openDrawer ? 'bg-teal-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.printer.openDrawer ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </label>
        </div>
        </fieldset>

        {!isStaff && (
          <button
            type="button"
            onClick={onTestPrint}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98]"
          >
            <Printer className="h-4 w-4" />
            Test Print ({settings.printer.ip}:{settings.printer.port})
          </button>
        )}
      </section>

      {/* 5. Computer / USB Printer (Owner only — blocked for staff) */}
      {!isStaff && (
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Monitor className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Computer / USB Thermal Printer
            </h3>
            <p className="text-[11px] text-slate-500">
              Computer ke Chrome/Edge browser se direct USB ya Wi-Fi printer par print nikalein
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-[11.5px] leading-relaxed text-slate-600">
          <div className="font-bold text-slate-800">1-Time Setup (Windows Chrome):</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>Apna thermal printer USB/LAN se PC mein install karein ({settings.paper.widthMm}mm roll).</li>
            <li>
              Print dialog mein <strong>Margins: None</strong>, <strong>Headers &amp; footers: OFF</strong>, aur{' '}
              <strong>Background graphics: ON</strong> rakhein.
            </li>
            <li>
              <strong>Instant 1-click print (bina dialog):</strong> Chrome shortcut Target mein{' '}
              <code className="rounded bg-white px-1 py-0.5 text-[10.5px] font-bold text-slate-900 ring-1 ring-slate-200">
                --kiosk-printing
              </code>{' '}
              add kar dein.
            </li>
          </ul>
        </div>
        <button
          type="button"
          onClick={onTestComputerPrint}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-xs font-bold text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-[0.98]"
        >
          <Printer className="h-4 w-4" />
          Test Print (Computer Printer)
        </button>
      </section>
      )}

      {/* 5b. Installable App (PWA — Windows PC & Mobile) */}
      <section className="rounded-3xl border border-[#C5DDD4] bg-[#E2EFEA]/65 p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#146356] text-white">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Install App (PC / Mobile)</h3>
              <p className="text-[11px] text-[#2C423B]">
                {isPwaInstalled
                  ? 'Installed as standalone app — launches full-screen from Desktop/Home Screen!'
                  : 'Install Hanan POS directly to your Windows Desktop or Android Home Screen.'}
              </p>
            </div>
          </div>
          {!isPwaInstalled && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" />
              {canInstallPwa ? 'Install App Now' : 'How to Install'}
            </button>
          )}
        </div>
      </section>

      {/* 5c. Hybrid Storage & PC Folder Silent Auto-Save (NO browser downloads!) */}
      {!isStaff && (
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            {folderStatus === 'connected' ? (
              <FolderCheck className="h-4.5 w-4.5" />
            ) : (
              <FolderOpen className="h-4.5 w-4.5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Hybrid Storage &amp; PC Backup</h3>
            <p className="text-[11px] text-slate-500">
              Silent auto-save directly to your chosen PC folder (<code>hanan_live_data.json</code> &amp;{' '}
              <code>daily_backups/YYYY-MM-DD.json</code>) — NO download popups!
            </p>
          </div>
        </div>

        {/* Status Box */}
        <div
          className={`rounded-2xl border px-3.5 py-3 text-xs ${
            folderStatus === 'connected'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : folderStatus === 'needs-permission'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-extrabold">
                {folderStatus === 'connected'
                  ? `Selected: ${folderName || 'PC Folder'} (Auto-Save ON)`
                  : folderStatus === 'needs-permission'
                    ? `Selected: ${folderName || 'PC Folder'} (Needs Reconnect)`
                    : folderStatus === 'unsupported'
                      ? 'PC Folder Auto-Save requires Chrome/Edge on Windows PC'
                      : 'No PC backup folder selected yet'}
              </div>
              <div className="mt-0.5 text-[10.5px] opacity-80">
                {folderStatus === 'connected'
                  ? isAutoSavingFolder
                    ? 'Writing live snapshot silently...'
                    : lastAutoSaveAt
                      ? `Last silent save: ${formatDateTime(lastAutoSaveAt).full}`
                      : 'Every bill, item, stock, khata & complaint edit saves automatically.'
                  : folderStatus === 'needs-permission'
                    ? 'Click "Reconnect Folder" once after reopening Chrome to resume silent saves.'
                    : 'Choose a local folder like D:\\Hanan_POS_Data — Excel export stays strictly manual.'}
              </div>
            </div>
          </div>
        </div>

        {/* Folder Action Buttons */}
        {folderStatus !== 'unsupported' && (
          <div className="flex flex-wrap gap-2">
            {folderStatus === 'needs-permission' && onReconnectPcFolder && (
              <button
                type="button"
                onClick={onReconnectPcFolder}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-extrabold text-white transition hover:bg-amber-700 active:scale-[0.98]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reconnect Folder
              </button>
            )}
            {onBrowsePcFolder && (
              <button
                type="button"
                onClick={onBrowsePcFolder}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white transition hover:bg-[#0F4E44] active:scale-[0.98]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {folderName ? 'Change PC Folder' : 'Browse / Select PC Folder'}
              </button>
            )}
            {folderStatus === 'connected' && onSavePcFolderNow && (
              <button
                type="button"
                onClick={onSavePcFolderNow}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <Save className="h-3.5 w-3.5" />
                Save Now
              </button>
            )}
            {(folderStatus === 'connected' || folderStatus === 'needs-permission') &&
              onDisconnectPcFolder && (
                <button
                  type="button"
                  onClick={onDisconnectPcFolder}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Disconnect
                </button>
              )}
          </div>
        )}
      </section>
      )}

      {/* 5c. 3 Equal Main Owners & Counter PIN Switch (Owner Only) */}
      {!isStaff && onSaveOwners && (
        <OwnersSetupCard
          owners={ownersConfig}
          ownerWhatsApp={settings.ownerWhatsApp}
          onSaveOwners={onSaveOwners}
          onUpdateWhatsApp={(num) => onUpdateSettings({ ownerWhatsApp: num })}
          onToast={onToast}
        />
      )}

      {/* 5d. Owner PIN Lock & Manual 1-Click Export */}
      {!isStaff && (
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
            <KeyRound className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Owner PIN &amp; Manual Exports</h3>
            <p className="text-[11px] text-slate-500">
              Lock Dashboard/Profit views &amp; trigger manual Excel CSV / JSON downloads
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="owner-pin-input" className="mb-1 block text-xs font-semibold text-slate-600">
            Dashboard / Profit PIN (4–6 digits)
          </label>
          <input
            id="owner-pin-input"
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={settings.ownerPin || '1234'}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 6)
              onUpdateSettings({ ownerPin: cleaned || '1234' })
            }}
            placeholder="1234"
            className="h-11 w-40 rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {onExportBackupJson && (
            <button
              type="button"
              onClick={onExportBackupJson}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 text-xs font-bold text-white transition hover:bg-slate-800 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Manual JSON Backup
            </button>
          )}
          {onExportBackupExcel && (
            <button
              type="button"
              onClick={onExportBackupExcel}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#146356] px-4 text-xs font-bold text-white transition hover:bg-[#0F4E44] active:scale-[0.98]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel (CSV)
            </button>
          )}
        </div>
      </section>
      )}

      {/* 6. Staff Management — Owner only (completely hidden from staff accounts) */}
      {!isStaff && (
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Users className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Staff / Salesmen</h3>
            <p className="text-[11px] text-slate-500">Shown in the Register salesman selector</p>
          </div>
        </div>

        <form onSubmit={handleAddStaff} className="flex gap-2">
          <input
            type="text"
            value={newStaff}
            onChange={(e) => setNewStaff(e.target.value)}
            placeholder="Add salesman name..."
            aria-label="New salesman name"
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
          <button
            type="submit"
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white transition hover:bg-teal-800 active:scale-[0.98]"
          >
            <UserPlus className="h-4 w-4" />
            Add
          </button>
        </form>

        <ul className="mt-3.5 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/50">
          {settings.salesmen.map((name) => {
            const isDefault = settings.defaultSalesman === name
            return (
              <li
                key={name}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ defaultSalesman: name })}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="truncate text-sm font-semibold text-slate-900">{name}</span>
                  {isDefault && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      <Check className="h-2.5 w-2.5" />
                      Default
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`"${name}" ko Salesmen list se hatayein?`)) {
                      handleRemoveStaff(name)
                    }
                  }}
                  aria-label={`Remove ${name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
      )}

      {/* 7. Quiet Locked Go-Live Reset (Collapsed by default, Owner only) */}
      {!isStaff && onOpenGoLiveReset && (
      <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-500 hover:text-slate-700"
        >
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            Advanced (Go-Live / Clear Demo Data)
          </span>
          <span className="text-[11px] font-semibold">
            {advancedOpen ? 'Hide ▲' : 'Show ▼'}
          </span>
        </button>
        {advancedOpen && (
          <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
            <p className="text-[11.5px] leading-relaxed text-slate-600">
              Demo testing khatam hone ke baad ek dafa purani <strong>receipts, bills, staff khata, haazri, galla, aur test entries</strong> clear karne ke liye.
              <br />
              <strong>Safe rahega:</strong> Shop Settings, Logo, Receipt Design, Printer IP, Saari Items, Scrap Categories/Rates, aur Saare Larke (Staff).
            </p>
            <button
              type="button"
              onClick={onOpenGoLiveReset}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 active:scale-[0.98]"
            >
              <Lock className="h-3.5 w-3.5" />
              Open Locked Go-Live Reset (PIN + RESET Required)…
            </button>
          </div>
        )}
      </section>
      )}
    </div>
  )
}
