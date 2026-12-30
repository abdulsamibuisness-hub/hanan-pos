import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  MONEY_SOURCES,
  MONEY_SOURCE_LABEL,
  STAFF_ROLES,
  getStaffKhataBalance,
} from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type {
  AttendanceRecord,
  MoneySource,
  StaffKhataEntry,
  StaffKhataTxType,
  StaffMember,
  StaffRole,
} from '../types'

interface StaffKhataTabProps {
  roster: StaffMember[]
  entries: StaffKhataEntry[]
  attendanceRecords?: AttendanceRecord[]
  isOwner: boolean
  lockedStaffName?: string // When staff views own khata
  initialStaffId?: string | null
  actorName: string
  onAddEntry: (entry: StaffKhataEntry) => void
  onSaveStaffMember?: (staff: StaffMember) => void
  onUpdateStaffSalary?: (staff: StaffMember, monthlySalary: number) => void
  onDeleteStaffMember?: (staff: StaffMember) => void
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey
  const d = new Date(Date.UTC(y, m - 1, 1))
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d)
}

const DEBIT_TYPES: { id: StaffKhataTxType; label: string }[] = [
  { id: 'daily_commission_taken', label: 'Daily Commission Taken' },
  { id: 'target_bonus_taken', label: 'Target Bonus Taken' },
  { id: 'advance', label: 'Advance / Peshgi' },
  { id: 'salary_payment', label: 'Salary Payment' },
  { id: 'other_debit', label: 'Other' },
]

const CREDIT_TYPES: { id: StaffKhataTxType; label: string }[] = [
  { id: 'commission', label: 'Profit Commission' },
  { id: 'target_bonus', label: '150k Target Bonus' },
  { id: 'salary_credit', label: 'Monthly Salary / Tankhwah' },
  { id: 'other_credit', label: 'Other Bonus / Credit' },
]

const TYPE_LABEL: Record<StaffKhataTxType, string> = {
  commission: 'Commission Earned',
  target_bonus: 'Target Bonus Earned',
  salary_credit: 'Salary Credited',
  other_credit: 'Credit',
  daily_commission_taken: 'Commission Taken',
  target_bonus_taken: 'Target Bonus Taken',
  advance: 'Advance / Peshgi',
  salary_payment: 'Salary Paid',
  other_debit: 'Paid / Debit',
}

export function StaffKhataTab({
  roster,
  entries,
  attendanceRecords = [],
  isOwner,
  lockedStaffName,
  initialStaffId,
  actorName,
  onAddEntry,
  onSaveStaffMember,
  onUpdateStaffSalary,
  onDeleteStaffMember,
}: StaffKhataTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const currentMonthKey = todayKey.slice(0, 7)

  const [khataView, setKhataView] = useState<'khata' | 'directory'>('khata')
  const [showLeft, setShowLeft] = useState(false)
  const leftCount = useMemo(() => roster.filter((s) => s.active === false).length, [roster])
  const visibleRoster = useMemo(() => {
    if (!isOwner) {
      const match = (lockedStaffName || '').trim().toLowerCase()
      return roster.filter((s) => s.name.trim().toLowerCase() === match)
    }
    return showLeft ? roster : roster.filter((s) => s.active !== false)
  }, [roster, isOwner, lockedStaffName, showLeft])
  const activeOnlyStats = useMemo(() => {
    const active = roster.filter((s) => s.active !== false)
    let totalSalary = 0
    let totalDena = 0
    let totalAdvance = 0
    for (const s of active) {
      if (s.monthlySalary && s.monthlySalary > 0) totalSalary += s.monthlySalary
      const bal = getStaffKhataBalance(entries, s.id).balance
      if (bal >= 0) totalDena += bal
      else totalAdvance += Math.abs(bal)
    }
    return {
      count: active.length,
      totalSalary,
      totalDena,
      totalAdvance,
      netBaqi: totalDena - totalAdvance,
    }
  }, [roster, entries])
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    initialStaffId || visibleRoster[0]?.id || '',
  )
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey)
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'salary' | 'comm' | 'debit'>('all')
  const [salaryModalOpen, setSalaryModalOpen] = useState(false)
  const [salaryDraft, setSalaryDraft] = useState('')
  const [removeTarget, setRemoveTarget] = useState<StaffMember | null>(null)
  const [staffModalOpen, setStaffModalOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null)
  const [formName, setFormName] = useState('')
  const [formRole, setFormRole] = useState<StaffRole>('Helper / Chhota Larka')
  const [formPhone, setFormPhone] = useState('')
  const [formAddress, setFormAddress] = useState('')
  const [formSalary, setFormSalary] = useState('')

  const openAddStaffModal = () => {
    setEditingStaff(null)
    setFormName('')
    setFormRole('Helper / Chhota Larka')
    setFormPhone('')
    setFormAddress('')
    setFormSalary('')
    setStaffModalOpen(true)
  }

  const openEditStaffModal = (staff: StaffMember) => {
    setEditingStaff(staff)
    setFormName(staff.name)
    setFormRole(staff.role)
    setFormPhone(staff.phone || '')
    setFormAddress(staff.address || '')
    setFormSalary(staff.monthlySalary && staff.monthlySalary > 0 ? String(staff.monthlySalary) : '')
    setStaffModalOpen(true)
  }

  const handleSaveStaffForm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSaveStaffMember || !formName.trim()) return
    const salaryNum = formSalary.trim() ? Math.max(0, Math.round(sanitizeNumberInput(formSalary))) : 0
    const nextStaff: StaffMember = editingStaff
      ? {
          ...editingStaff,
          name: formName.trim(),
          role: formRole,
          phone: formPhone.trim() || undefined,
          address: formAddress.trim() || undefined,
          monthlySalary: salaryNum > 0 ? salaryNum : undefined,
        }
      : {
          id: generateId('stf'),
          name: formName.trim(),
          role: formRole,
          active: true,
          phone: formPhone.trim() || undefined,
          address: formAddress.trim() || undefined,
          monthlySalary: salaryNum > 0 ? salaryNum : undefined,
          createdAt: Date.now(),
        }
    onSaveStaffMember(nextStaff)
    if (!editingStaff) {
      setSelectedStaffId(nextStaff.id)
    }
    setStaffModalOpen(false)
    setEditingStaff(null)
  }

  useEffect(() => {
    if (initialStaffId) setSelectedStaffId(initialStaffId)
  }, [initialStaffId])
  const [modalOpen, setModalOpen] = useState<'debit' | 'credit' | null>(null)
  const [txType, setTxType] = useState<StaffKhataTxType>('advance')
  const [amount, setAmount] = useState('')
  const [source, setSource] = useState<MoneySource>('upar_galla')
  const [dateKey, setDateKey] = useState(todayKey)
  const [note, setNote] = useState('')

  const activeStaff =
    visibleRoster.find((s) => s.id === selectedStaffId) || visibleRoster[0] || null

  const ledger = useMemo(() => {
    if (!activeStaff) return []
    const base = entries
      .filter((e) => e.staffId === activeStaff.id)
      .sort((a, b) => b.createdAt - a.createdAt)
    if (ledgerFilter === 'all') return base
    if (ledgerFilter === 'salary') {
      return base.filter((e) => e.type === 'salary_credit' || e.type === 'salary_payment')
    }
    if (ledgerFilter === 'comm') {
      return base.filter(
        (e) =>
          e.type === 'commission' ||
          e.type === 'target_bonus' ||
          e.type === 'daily_commission_taken' ||
          e.type === 'target_bonus_taken',
      )
    }
    return base.filter((e) => e.direction === 'debit')
  }, [entries, activeStaff, ledgerFilter])

  const totals = useMemo(
    () => (activeStaff ? getStaffKhataBalance(entries, activeStaff.id) : { totalCredit: 0, totalDebit: 0, balance: 0 }),
    [entries, activeStaff],
  )

  const monthSalaryStats = useMemo(() => {
    if (!activeStaff) return null
    const monthlySalary = Math.max(0, Math.round(Number(activeStaff.monthlySalary) || 0))
    const perDayRate = monthlySalary > 0 ? Math.round(monthlySalary / 30) : 0

    let present = 0
    let late = 0
    let halfDay = 0
    let absent = 0
    let leave = 0
    for (const r of attendanceRecords) {
      if (r.staffId !== activeStaff.id) continue
      if (!r.dateKey || !r.dateKey.startsWith(selectedMonth)) continue
      if (r.status === 'present') present++
      else if (r.status === 'late') late++
      else if (r.status === 'half_day') halfDay++
      else if (r.status === 'absent') absent++
      else if (r.status === 'leave') leave++
    }
    const netWorkingDays = present + late + halfDay * 0.5
    const totalChuttiyan = absent + leave + halfDay * 0.5
    const earnedSalary = monthlySalary > 0 ? Math.round((monthlySalary / 30) * netWorkingDays) : 0
    const chuttiKatoti = monthlySalary > 0 ? Math.round((monthlySalary / 30) * totalChuttiyan) : 0

    let autoCreditedMonth = 0
    let manualSalaryCreditCount = 0
    let salaryPaidMonth = 0
    for (const e of entries) {
      if (e.staffId !== activeStaff.id) continue
      if (!e.dateKey || !e.dateKey.startsWith(selectedMonth)) continue
      if (e.id.startsWith('sk_auto_sal_')) autoCreditedMonth += e.amount
      else if (e.direction === 'credit' && e.type === 'salary_credit') manualSalaryCreditCount += 1
      if (e.direction === 'debit' && (e.type === 'salary_payment' || e.type === 'advance')) {
        salaryPaidMonth += e.amount
      }
    }

    return {
      monthlySalary,
      perDayRate,
      present,
      late,
      halfDay,
      absent,
      leave,
      netWorkingDays,
      totalChuttiyan,
      earnedSalary,
      chuttiKatoti,
      autoCreditedMonth,
      manualSalaryCreditCount,
      salaryPaidMonth,
    }
  }, [activeStaff, attendanceRecords, entries, selectedMonth])

  const openModal = (dir: 'debit' | 'credit') => {
    setModalOpen(dir)
    setTxType(dir === 'debit' ? 'advance' : 'salary_credit')
    setAmount('')
    setSource('upar_galla')
    setDateKey(todayKey)
    setNote('')
  }

  const handleOpenSalaryModal = () => {
    if (!activeStaff) return
    setSalaryDraft(activeStaff.monthlySalary ? String(Math.round(activeStaff.monthlySalary)) : '')
    setSalaryModalOpen(true)
  }

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeStaff || !onUpdateStaffSalary) return
    const val = Math.max(0, Math.round(sanitizeNumberInput(salaryDraft)))
    onUpdateStaffSalary(activeStaff, val)
    setSalaryModalOpen(false)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeStaff || !modalOpen) return
    const numAmt = Math.max(0, Math.round(sanitizeNumberInput(amount)))
    if (numAmt <= 0) return
    onAddEntry({
      id: generateId('skh'),
      staffId: activeStaff.id,
      staffName: activeStaff.name,
      dateKey: dateKey || todayKey,
      direction: modalOpen,
      type: txType,
      amount: numAmt,
      source: modalOpen === 'debit' ? source : undefined,
      note: note.trim() || undefined,
      handledBy: actorName || 'Owner',
      createdAt: Date.now(),
    })
    setModalOpen(null)
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            {isOwner ? 'Staff Running Khata' : 'My Running Khata'}
          </h2>
          <p className="text-xs text-slate-500">
            Auto Tankhwah (30 din hisaab) + Commission + Bonus vs Advance / Payments
          </p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap gap-2">
            {onSaveStaffMember && (
              <button
                type="button"
                onClick={openAddStaffModal}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-[#146356]/30 bg-white px-3 text-xs font-extrabold text-[#146356] hover:bg-emerald-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                + Naya Larka
              </button>
            )}
            {khataView === 'khata' && activeStaff && !activeStaff.active && onDeleteStaffMember && (
              <button
                type="button"
                onClick={() => setRemoveTarget(activeStaff)}
                className="flex h-10 items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Left Staff
              </button>
            )}
            {khataView === 'khata' && activeStaff && (
              <>
                <button
                  type="button"
                  onClick={() => openModal('credit')}
                  className="flex h-10 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Credit (Jama)
                </button>
                <button
                  type="button"
                  onClick={() => openModal('debit')}
                  className="flex h-10 items-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pay / Advance
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mode Switcher: Khata Ledger vs Full Staff List (Owner only) */}
      {isOwner && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setKhataView('khata')}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold transition ${
              khataView === 'khata'
                ? 'bg-[#146356] text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Wallet className="h-4 w-4" />
            Khata &amp; Hisaab
          </button>
          <button
            type="button"
            onClick={() => setKhataView('directory')}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold transition ${
              khataView === 'directory'
                ? 'bg-[#146356] text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="h-4 w-4" />
            All Staff List ({activeOnlyStats.count})
          </button>
        </div>
      )}

      {/* Instant Overview Summary (Total Dena Hai vs Total Advance + Optional Show Left Toggle) */}
      {isOwner && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-2 gap-2 sm:max-w-md">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                Total Dena Hai
              </div>
              <div className="text-base font-black tabular-nums text-[#006E55]">
                {formatRs(activeOnlyStats.totalDena)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-3.5 py-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800">
                Total Advance
              </div>
              <div className="text-base font-black tabular-nums text-rose-700">
                {formatRs(activeOnlyStats.totalAdvance)}
              </div>
            </div>
          </div>
          {leftCount > 0 && (
            <button
              type="button"
              onClick={() => setShowLeft((v) => !v)}
              className={`h-9 shrink-0 rounded-full border px-3 text-[11px] font-extrabold transition ${
                showLeft
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              {showLeft ? `Hide Left (${leftCount})` : `Show Left (${leftCount})`}
            </button>
          )}
        </div>
      )}

      {/* Full Staff Directory View (1-Line Table on Desktop, Compact Cards on Mobile) */}
      {isOwner && khataView === 'directory' && (
        <div className="space-y-3">
          {visibleRoster.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              Abhi koi larka add nahi hai. Upar <strong>+ Naya Larka</strong> dabayein.
            </div>
          ) : (
            <>
              {/* Desktop 1-Line-Per-Boy Table */}
              <div className="hidden overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-2xs sm:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Name &amp; Role</th>
                      <th className="px-3 py-3">Phone</th>
                      <th className="px-3 py-3">Address</th>
                      <th className="px-3 py-3 text-right">Monthly Salary</th>
                      <th className="px-3 py-3 text-right">Khata Baqi</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRoster.map((s) => {
                      const bal = getStaffKhataBalance(entries, s.id).balance
                      const hasSalary = Boolean(s.monthlySalary && s.monthlySalary > 0)
                      return (
                        <tr
                          key={s.id}
                          className={`transition hover:bg-emerald-50/40 ${!s.active ? 'bg-slate-50/80 opacity-75' : ''}`}
                        >
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900">{s.name}</span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                {s.role}
                              </span>
                              {!s.active && (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                                  Left
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-slate-700">
                            {s.phone || '—'}
                          </td>
                          <td className="max-w-[220px] truncate px-3 py-2.5 text-slate-600" title={s.address || ''}>
                            {s.address || '—'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                            {hasSalary ? (
                              <div>
                                <div className="font-extrabold text-[#146356]">{formatRs(s.monthlySalary!)}</div>
                                <div className="text-[10px] font-semibold text-slate-400">
                                  {formatRs(Math.round(s.monthlySalary! / 30))}/din
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">Optional (Not set)</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums">
                            <span className={bal >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                              {formatRs(Math.abs(bal))} {bal >= 0 ? 'Dena' : 'Adv'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {onSaveStaffMember && (
                                <button
                                  type="button"
                                  onClick={() => openEditStaffModal(s)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-extrabold text-slate-700 hover:bg-slate-50"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStaffId(s.id)
                                  setKhataView('khata')
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#146356] px-2.5 text-[11px] font-extrabold text-white"
                              >
                                Khata
                              </button>
                              {!s.active && onDeleteStaffMember && (
                                <button
                                  type="button"
                                  onClick={() => setRemoveTarget(s)}
                                  title="Remove Left Staff"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-emerald-200 bg-emerald-50/70 text-xs font-black text-slate-900">
                    <tr>
                      <td className="px-4 py-3" colSpan={3}>
                        Total Larke: <span className="text-[#006E55]">{activeOnlyStats.count} Active</span>
                        {showLeft && leftCount > 0 ? ` (+ ${leftCount} Left)` : ''}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#006E55]">
                        {formatRs(activeOnlyStats.totalSalary)}
                        <div className="text-[10px] font-bold text-slate-500">Total Salary / mo</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                        <span className={activeOnlyStats.netBaqi >= 0 ? 'text-emerald-800' : 'text-rose-700'}>
                          {formatRs(Math.abs(activeOnlyStats.netBaqi))} {activeOnlyStats.netBaqi >= 0 ? 'Dena' : 'Adv'}
                        </span>
                        <div className="text-[10px] font-bold text-slate-500">Net Khata</div>
                      </td>
                      <td className="px-4 py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Mobile Totals Bar + Compact Cards */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs sm:hidden">
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-800">Total Larke</div>
                  <div className="text-base font-black text-slate-900">{activeOnlyStats.count} Active</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-emerald-800">Total Salary / mo</div>
                  <div className="text-base font-black tabular-nums text-[#006E55]">
                    {formatRs(activeOnlyStats.totalSalary)}
                  </div>
                </div>
              </div>
              <div className="space-y-2 sm:hidden">
                {visibleRoster.map((s) => {
                  const bal = getStaffKhataBalance(entries, s.id).balance
                  const hasSalary = Boolean(s.monthlySalary && s.monthlySalary > 0)
                  return (
                    <div
                      key={s.id}
                      className={`space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 ${!s.active ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-slate-900">{s.name}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              {s.role}
                            </span>
                            {!s.active && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                                Left
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {s.phone || 'No phone'}
                            </span>
                            {s.address && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-slate-400" />
                                {s.address}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className={`text-xs font-black ${bal >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {formatRs(Math.abs(bal))}
                          </div>
                          <div className="text-[9.5px] font-bold text-slate-400">
                            {bal >= 0 ? 'Dena Hai' : 'Advance'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                        <div className="text-[11px] font-bold text-slate-600">
                          {hasSalary ? (
                            <span className="text-[#146356]">
                              {formatRs(s.monthlySalary!)} / mo ({formatRs(Math.round(s.monthlySalary! / 30))}/din)
                            </span>
                          ) : (
                            <span className="text-slate-400">Salary: Optional (Not set)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onSaveStaffMember && (
                            <button
                              type="button"
                              onClick={() => openEditStaffModal(s)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-extrabold text-slate-700"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaffId(s.id)
                              setKhataView('khata')
                            }}
                            className="inline-flex h-8 items-center rounded-lg bg-[#146356] px-2.5 text-[11px] font-extrabold text-white"
                          >
                            Khata
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Khata & Hisaab View */}
      {(!isOwner || khataView === 'khata') && (
        <>
          {/* Staff Picker Cards — Uniform Grid Size on Desktop */}
          {isOwner && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-2.5 sm:overflow-visible md:grid-cols-4 lg:grid-cols-5">
              {visibleRoster.map((s) => {
                const bal = getStaffKhataBalance(entries, s.id).balance
                const selected = activeStaff?.id === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStaffId(s.id)}
                    className={`flex min-h-[72px] w-[160px] shrink-0 flex-col justify-center rounded-2xl border px-3.5 py-2.5 text-left transition sm:w-full ${
                      selected
                        ? 'border-[#146356] bg-[#146356] text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-[#146356]/40'
                    }`}
                  >
                    <div className="truncate text-xs font-extrabold" title={s.name}>
                      {s.name}
                      {!s.active && ' (Left)'}
                    </div>
                    <div className={`truncate tabular-nums text-[10.5px] font-bold ${selected ? 'text-emerald-100' : bal >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatRs(Math.abs(bal))} {bal >= 0 ? 'Dena Hai' : 'Advance'}
                    </div>
                    <div className={`truncate text-[9.5px] font-semibold ${selected ? 'text-emerald-200' : 'text-slate-400'}`}>
                      {s.monthlySalary && s.monthlySalary > 0
                        ? `${formatRs(Math.round(s.monthlySalary / 30))}/din`
                        : 'Salary not set'}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Selected Boy Quick Contact Bar (Owner) */}
          {isOwner && activeStaff && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-extrabold text-slate-900">{activeStaff.name}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {activeStaff.role}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <Phone className="h-3 w-3 text-slate-400" />
                  {activeStaff.phone || 'Phone not added'}
                </span>
                {activeStaff.address && (
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {activeStaff.address}
                  </span>
                )}
              </div>
              {onSaveStaffMember && (
                <button
                  type="button"
                  onClick={() => openEditStaffModal(activeStaff)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-extrabold text-slate-700 hover:bg-emerald-50 hover:text-[#146356]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit Details
                </button>
              )}
            </div>
          )}

      {!activeStaff ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No staff account matched.
        </div>
      ) : (
        <>
          {/* Monthly Salary & Chutti Hisaab Card (30-Day Standard) */}
          {monthSalaryStats && (
            <div className="space-y-3 rounded-3xl border border-[#C5DDD4] bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-black text-slate-900">
                    <Calendar className="h-4 w-4 text-[#146356]" />
                    Mahine ki Tankhwah (30-Day Hisaab)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {monthSalaryStats.monthlySalary > 0
                      ? `${formatRs(monthSalaryStats.monthlySalary)} ÷ 30 din = ${formatRs(monthSalaryStats.perDayRate)} / din (Present/Late = 1 din, Half-Day = ½ din)`
                      : 'Monthly salary set karein taake har Present din khud hi Total Jama mein add ho.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[104px] text-center text-xs font-extrabold text-slate-800">
                      {formatMonthLabel(selectedMonth)}
                    </span>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  {isOwner && onUpdateStaffSalary && (
                    <button
                      type="button"
                      onClick={handleOpenSalaryModal}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-extrabold text-[#146356] hover:bg-emerald-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {monthSalaryStats.monthlySalary > 0 ? 'Edit Salary' : '+ Set Salary'}
                    </button>
                  )}
                </div>
              </div>

              {monthSalaryStats.monthlySalary > 0 && (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Monthly Salary
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-black text-slate-900">
                        {formatRs(monthSalaryStats.monthlySalary)}
                      </div>
                      <div className="text-[10px] font-bold text-[#146356]">
                        1 din = {formatRs(monthSalaryStats.perDayRate)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-2.5">
                      <div className="text-[10px] font-bold uppercase text-emerald-800">
                        Kaam ke Din
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-black text-emerald-950">
                        {monthSalaryStats.netWorkingDays.toFixed(1)} din
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-800">
                        P:{monthSalaryStats.present} • L:{monthSalaryStats.late} • ½:{monthSalaryStats.halfDay}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-2.5">
                      <div className="text-[10px] font-bold uppercase text-rose-800">
                        Chuttiyan
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-black text-rose-950">
                        {monthSalaryStats.totalChuttiyan.toFixed(1)} din
                      </div>
                      <div className="text-[10px] font-semibold text-rose-800">
                        Abs:{monthSalaryStats.absent} • Leave:{monthSalaryStats.leave} • Katoti: {formatRs(monthSalaryStats.chuttiKatoti)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#146356]/30 bg-[#E6F4F1] p-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#146356]">
                        Tankhwah (Earned)
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-black text-[#0E4A40]">
                        {formatRs(monthSalaryStats.earnedSalary)}
                      </div>
                      <div className="text-[10px] font-semibold text-[#2C423B]">
                        Auto Jama: {formatRs(monthSalaryStats.autoCreditedMonth)}
                      </div>
                    </div>
                  </div>
                  {monthSalaryStats.manualSalaryCreditCount > 0 && monthSalaryStats.autoCreditedMonth > 0 && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        Is mahine mein {monthSalaryStats.manualSalaryCreditCount} manual Salary Credit bhi hai — double na ho jaye, neeche list check kar lein.
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Balance KPI Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Total Jama / Earned</div>
              <div className="tabular-nums mt-1 text-base font-extrabold text-emerald-950">
                {formatRs(totals.totalCredit)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Total Paid / Taken</div>
              <div className="tabular-nums mt-1 text-base font-extrabold text-rose-950">
                {formatRs(totals.totalDebit)}
              </div>
            </div>
            <div
              className={`rounded-2xl border p-3 ${
                totals.balance >= 0
                  ? 'border-[#146356]/30 bg-[#E6F4F1] text-[#0E4A40]'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase">
                <Wallet className="h-3 w-3" />
                {totals.balance >= 0 ? 'Staff ko Dena Hai' : 'Zyada Advance'}
              </div>
              <div className="tabular-nums mt-1 text-base font-extrabold">
                {formatRs(Math.abs(totals.balance))}
              </div>
            </div>
          </div>

          {/* Ledger Filter Chips */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'salary', label: 'Salary / Tankhwah' },
                { id: 'comm', label: 'Commission / Bonus' },
                { id: 'debit', label: 'Paid / Advance' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLedgerFilter(f.id)}
                className={`h-8 shrink-0 rounded-full px-3 text-[11px] font-extrabold transition ${
                  ledgerFilter === f.id
                    ? 'bg-[#146356] text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Ledger List */}
          <div className="space-y-2">
            {ledger.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No transactions in {activeStaff.name}&apos;s khata for this filter.
              </div>
            ) : (
              ledger.map((tx) => {
                const isCredit = tx.direction === 'credit'
                const isAutoSalary = tx.id.startsWith('sk_auto_sal_')
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isCredit ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-slate-900">
                          <span>{isAutoSalary ? 'Daily Salary' : TYPE_LABEL[tx.type] || tx.type}</span>
                          {tx.id.startsWith('sk_auto_') && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                              <Sparkles className="h-2.5 w-2.5" />
                              {isAutoSalary ? 'Auto • Salary' : 'Auto'}
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {tx.dateKey}
                          {tx.source ? ` • ${MONEY_SOURCE_LABEL[tx.source]}` : ''}
                          {tx.note ? ` • ${tx.note}` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`tabular-nums shrink-0 text-sm font-extrabold ${
                        isCredit ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatRs(tx.amount)}
                    </div>
                  </div>
                )
              })
            )}
            {ledger.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C5DDD4] bg-[#E6F4F1] px-4 py-3 text-xs font-extrabold text-[#0E4A40]">
                <span className="tabular-nums">
                  Total Jama: {formatRs(totals.totalCredit)} − Diya: {formatRs(totals.totalDebit)}
                </span>
                <span className="tabular-nums text-sm font-black">
                  {totals.balance >= 0
                    ? `Baqi Dena Hai: ${formatRs(totals.balance)}`
                    : `Zyada Advance: ${formatRs(Math.abs(totals.balance))}`}
                </span>
              </div>
            )}
          </div>
        </>
      )}
        </>
      )}

      {/* Add Debit / Credit Modal */}
      {modalOpen && activeStaff && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setModalOpen(null)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {modalOpen === 'debit' ? 'Pay / Advance' : 'Credit (Jama)'} — {activeStaff.name}
              </h3>
              <button type="button" onClick={() => setModalOpen(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Type</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as StaffKhataTxType)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              >
                {(modalOpen === 'debit' ? DEBIT_TYPES : CREDIT_TYPES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Amount (Rs.) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Date</label>
                <input
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                />
              </div>
            </div>
            {modalOpen === 'debit' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Payment Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as MoneySource)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
                >
                  {MONEY_SOURCES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Note (optional)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Save Entry
            </button>
          </form>
        </div>
      )}

      {/* Set / Edit Monthly Salary Modal (Owner only) */}
      {salaryModalOpen && activeStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setSalaryModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSalary}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Monthly Salary — {activeStaff.name}
                </h3>
                <p className="text-[11px] text-slate-500">30 din ke hisaab se roz ki tankhwah auto Jama hogi</p>
              </div>
              <button
                type="button"
                onClick={() => setSalaryModalOpen(false)}
                className="text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Mahine ki Salary (Rs.)
              </label>
              <input
                type="number"
                min="0"
                autoFocus
                value={salaryDraft}
                onChange={(e) => setSalaryDraft(e.target.value)}
                placeholder="e.g., 25000"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-base font-extrabold text-slate-900"
              />
              {(() => {
                const n = Math.max(0, Math.round(sanitizeNumberInput(salaryDraft)))
                if (n <= 0) {
                  return (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      0 ya khali rakhne par auto daily salary band rahegi.
                    </p>
                  )
                }
                const perDay = Math.round(n / 30)
                const halfDay = Math.round((n / 30) * 0.5)
                return (
                  <div className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                    1 Din (Present/Late): <strong>+{formatRs(perDay)}</strong> • Half-Day: <strong>+{formatRs(halfDay)}</strong>
                  </div>
                )
              })()}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSalaryModalOpen(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Save Salary
              </button>
            </div>
          </form>
        </div>
      )}

      {removeTarget && onDeleteStaffMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setRemoveTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Remove {removeTarget.name}?
            </h3>
            <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-900">
              Ye left larka staff list se permanently remove ho jayega. Purana khata / bill history mehfooz rahegi.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = removeTarget
                  setRemoveTarget(null)
                  onDeleteStaffMember(target)
                }}
                className="h-11 flex-1 rounded-xl bg-rose-600 text-xs font-extrabold text-white"
              >
                Haan, Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Full Staff Details Modal (Owner only) */}
      {staffModalOpen && onSaveStaffMember && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
          onClick={() => setStaffModalOpen(false)}
        >
          <form
            onSubmit={handleSaveStaffForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {editingStaff ? `Edit Staff — ${editingStaff.name}` : '+ Naya Larka Add Karein'}
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Puri detail &amp; optional monthly salary (auto 30-din hisaab)
                </p>
              </div>
              <button type="button" onClick={() => setStaffModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Name *</label>
              <input
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Bilal Ahmed"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Role</label>
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as StaffRole)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Phone Number</label>
                <input
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="03xx..."
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Monthly Salary (Rs.)</label>
                <input
                  type="number"
                  min={0}
                  value={formSalary}
                  onChange={(e) => setFormSalary(e.target.value)}
                  placeholder="Optional"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                />
              </div>
            </div>
            {(() => {
              const n = Math.max(0, Math.round(sanitizeNumberInput(formSalary)))
              if (n <= 0) return null
              return (
                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] font-bold text-emerald-900">
                  1 Din (Present/Late): <strong>+{formatRs(Math.round(n / 30))}</strong> • Half-Day: <strong>+{formatRs(Math.round((n / 30) * 0.5))}</strong>
                </div>
              )
            })()}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Address (Optional)</label>
              <input
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Ghar ka pata / mohalla / shehar..."
                maxLength={300}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-[#146356] text-xs font-extrabold text-white"
              >
                {editingStaff ? 'Save Changes' : 'Save Staff Member'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
