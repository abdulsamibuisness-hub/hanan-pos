import {
  AlertTriangle,
  Archive,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileBarChart2,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { STAFF_ROLES, getStaffKhataBalance } from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, startOfPktDay } from '../lib/format'
import { calcProfitCommission, calcTargetBonus } from '../lib/modulesStore'
import type {
  AttendanceRecord,
  AttendanceStatus,
  Receipt,
  StaffKhataEntry,
  StaffMember,
  StaffRole,
} from '../types'

interface StaffAttendanceTabProps {
  roster: StaffMember[]
  records: AttendanceRecord[]
  lateAfterTime: string // HH:mm e.g. '10:30'
  actorName: string
  isOwner?: boolean
  receipts?: Receipt[]
  staffKhataEntries?: StaffKhataEntry[]
  onChangeLateAfterTime: (time: string) => void
  onSaveStaffMember: (member: StaffMember) => void
  onMarkAttendance: (record: AttendanceRecord) => void
  onDeleteAttendance?: (recordId: string) => void
  onOpenStaffKhata?: (staffId: string) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

function getCurrentPktTimeHHMM(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date())
    const h = parts.find((p) => p.type === 'hour')?.value || '10'
    const m = parts.find((p) => p.type === 'minute')?.value || '00'
    return `${h}:${m}`
  } catch {
    return '10:00'
  }
}

function isOffHoursPkt(hhmm: string): boolean {
  const [h, m] = hhmm.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return false
  const mins = h * 60 + m
  // Before 7:00 AM or after 10:30 PM PKT (e.g., 1:00 AM from home!)
  return mins < 7 * 60 || mins > 22 * 60 + 30
}

function isTimeAfter(hhmm: string, cutoff: string): boolean {
  const [ah, am] = hhmm.split(':').map(Number)
  const [ch, cm] = cutoff.split(':').map(Number)
  if (!Number.isFinite(ah) || !Number.isFinite(am) || !Number.isFinite(ch) || !Number.isFinite(cm)) {
    return false
  }
  return ah * 60 + am > ch * 60 + cm
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays))
  return dt.toISOString().slice(0, 10)
}

const STATUS_BADGE: Record<AttendanceStatus, { label: string; emoji: string; cls: string; btnActive: string }> = {
  present: {
    label: 'Present',
    emoji: '✓',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    btnActive: 'bg-emerald-600 text-white shadow-sm',
  },
  late: {
    label: 'Late',
    emoji: '⏰',
    cls: 'bg-amber-100 text-amber-900 border-amber-200',
    btnActive: 'bg-amber-500 text-white shadow-sm',
  },
  half_day: {
    label: 'Half-Day',
    emoji: '½',
    cls: 'bg-sky-100 text-sky-900 border-sky-200',
    btnActive: 'bg-sky-600 text-white shadow-sm',
  },
  absent: {
    label: 'Absent',
    emoji: '✕',
    cls: 'bg-rose-100 text-rose-800 border-rose-200',
    btnActive: 'bg-rose-600 text-white shadow-sm',
  },
  leave: {
    label: 'Leave',
    emoji: '☾',
    cls: 'bg-violet-100 text-violet-800 border-violet-200',
    btnActive: 'bg-violet-600 text-white shadow-sm',
  },
}

export function StaffAttendanceTab({
  roster,
  records,
  lateAfterTime,
  actorName,
  isOwner = true,
  receipts = [],
  staffKhataEntries = [],
  onChangeLateAfterTime,
  onSaveStaffMember,
  onMarkAttendance,
  onDeleteAttendance,
  onOpenStaffKhata,
  onToast,
}: StaffAttendanceTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const nowPkt = getCurrentPktTimeHHMM()
  const offHoursNow = isOffHoursPkt(nowPkt)

  const [view, setView] = useState<'daily' | 'report' | 'archive'>('daily')
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [addOpen, setAddOpen] = useState(false)
  const [halfDayModal, setHalfDayModal] = useState<{ staff: StaffMember; record?: AttendanceRecord } | null>(null)
  const [nightConfirm, setNightConfirm] = useState<{
    staff: StaffMember
    status: AttendanceStatus
    reason: string
    arrivalTime: string
  } | null>(null)

  // Report filters & selected single boy + "Checked" review badges
  const [reportFrom, setReportFrom] = useState(() => getPktDateKey(startOfPktDay(Date.now()) - 29 * 86_400_000))
  const [reportTo, setReportTo] = useState(todayKey)
  const [selectedReportStaffId, setSelectedReportStaffId] = useState<string>('all')
  const [checkedStaffIds, setCheckedStaffIds] = useState<Set<string>>(() => new Set())

  // Add Staff Form
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<StaffRole>('Salesman')
  const [newPhone, setNewPhone] = useState('')
  const [newSalary, setNewSalary] = useState('')

  // Half-Day Departure Modal state
  const [depTime, setDepTime] = useState('15:30')
  const [depNote, setDepNote] = useState('')

  const activeStaff = useMemo(() => roster.filter((s) => s.active !== false), [roster])
  const leftStaff = useMemo(() => roster.filter((s) => s.active === false), [roster])

  const recordMap = useMemo(() => {
    const m = new Map<string, AttendanceRecord>()
    for (const r of records) m.set(`${r.staffId}_${r.dateKey}`, r)
    return m
  }, [records])

  const absentStreakByStaff = useMemo(() => {
    const out = new Map<string, number>()
    if (!isOwner) return out
    const dayMs = 86_400_000
    const todayStart = startOfPktDay(Date.now())
    for (const s of activeStaff) {
      let streak = 0
      for (let i = 0; i < 15; i++) {
        const key = getPktDateKey(todayStart - i * dayMs)
        const rec = recordMap.get(`${s.id}_${key}`)
        if (rec?.status === 'absent') streak += 1
        else break
      }
      if (streak >= 5) out.set(s.id, streak)
    }
    return out
  }, [activeStaff, recordMap, isOwner])

  const commitMark = (staff: StaffMember, status: AttendanceStatus, arrivalOverride?: string) => {
    const nowTime = arrivalOverride ?? getCurrentPktTimeHHMM()
    if (status === 'half_day') {
      const existing = recordMap.get(`${staff.id}_${selectedDate}`)
      setDepTime(existing?.departureTime || '15:30')
      setDepNote(existing?.note || '')
      setHalfDayModal({ staff, record: existing })
      return
    }
    const resolvedStatus: AttendanceStatus =
      status === 'present' && isTimeAfter(nowTime, lateAfterTime) ? 'late' : status
    const rec: AttendanceRecord = {
      id: `${staff.id}_${selectedDate}`,
      staffId: staff.id,
      staffName: staff.name,
      dateKey: selectedDate,
      status: resolvedStatus,
      arrivalTime: resolvedStatus === 'present' || resolvedStatus === 'late' ? nowTime : undefined,
      markedBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
      updatedAt: Date.now(),
    }
    onMarkAttendance(rec)
    onToast(
      resolvedStatus === 'late'
        ? `${staff.name} marked Late (${nowTime})`
        : `${staff.name} marked ${STATUS_BADGE[resolvedStatus].label}!`,
      'success',
    )
  }

  const handleQuickMark = (staff: StaffMember, status: AttendanceStatus, arrivalOverride?: string) => {
    const nowTime = arrivalOverride ?? getCurrentPktTimeHHMM()
    const isArrivalMark = status === 'present' || status === 'late' || status === 'half_day'
    // Friendly safety check for accidental 1 AM / off-hours marks or future dates
    if (arrivalOverride === undefined && isArrivalMark) {
      if (selectedDate > todayKey) {
        setNightConfirm({
          staff,
          status,
          reason: `Ye future date (${selectedDate}) hai — kya waqai lagani hai?`,
          arrivalTime: nowTime,
        })
        return
      }
      if (selectedDate === todayKey && isOffHoursPkt(nowTime)) {
        setNightConfirm({
          staff,
          status,
          reason: `Abhi raat / off-time (${nowTime} PKT) hai — kahin galti se haazri to nahi dab gayi?`,
          arrivalTime: nowTime,
        })
        return
      }
    }
    commitMark(staff, status, arrivalOverride)
  }

  const handleClearMark = (staff: StaffMember) => {
    const recId = `${staff.id}_${selectedDate}`
    if (!recordMap.has(recId)) return
    onDeleteAttendance?.(recId)
    onToast(`${staff.name} ki haazri hata di (Not Marked).`, 'info')
  }

  const handleSaveHalfDay = (e: React.FormEvent) => {
    e.preventDefault()
    if (!halfDayModal) return
    const { staff, record } = halfDayModal
    const rec: AttendanceRecord = {
      id: `${staff.id}_${selectedDate}`,
      staffId: staff.id,
      staffName: staff.name,
      dateKey: selectedDate,
      status: 'half_day',
      arrivalTime: record?.arrivalTime || getCurrentPktTimeHHMM(),
      departureTime: depTime || '15:30',
      note: depNote.trim() || undefined,
      markedBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
      updatedAt: Date.now(),
    }
    onMarkAttendance(rec)
    setHalfDayModal(null)
    onToast(`${staff.name} marked Half-Day (out ${rec.departureTime})`, 'success')
  }

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const member: StaffMember = {
      id: generateId('stf'),
      name: newName.trim(),
      role: newRole,
      active: true,
      phone: newPhone.trim() || undefined,
      monthlySalary: newSalary.trim() ? Math.max(0, Math.round(Number(newSalary) || 0)) : undefined,
      createdAt: Date.now(),
    }
    onSaveStaffMember(member)
    setNewName('')
    setNewPhone('')
    setNewSalary('')
    setNewRole('Salesman')
    setAddOpen(false)
    onToast(`Added ${member.name} (${member.role})`, 'success')
  }

  const handleArchiveToggle = (staff: StaffMember, active: boolean) => {
    onSaveStaffMember({
      ...staff,
      active,
      leftAt: active ? null : Date.now(),
    })
    onToast(
      active
        ? `${staff.name} Re-Activated / Rejoined!`
        : `${staff.name} moved to Left / Purana Staff (history safe).`,
      'info',
    )
  }

  // Range Report calculations
  const reportRows = useMemo(() => {
    return roster.map((s) => {
      const logs = records
        .filter((r) => r.staffId === s.id && r.dateKey >= reportFrom && r.dateKey <= reportTo)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      let present = 0
      let late = 0
      let halfDay = 0
      let absent = 0
      let leave = 0
      for (const l of logs) {
        if (l.status === 'present') present++
        else if (l.status === 'late') late++
        else if (l.status === 'half_day') halfDay++
        else if (l.status === 'absent') absent++
        else if (l.status === 'leave') leave++
      }
      const netWorkingDays = present + late + halfDay * 0.5
      return { staff: s, present, late, halfDay, absent, leave, netWorkingDays, logs }
    })
  }, [roster, records, reportFrom, reportTo])

  // Daily Commission & Target Bonus per date for selected boy (Owner-only!)
  const selectedBoyReport = useMemo(() => {
    if (selectedReportStaffId === 'all') return null
    const row = reportRows.find((r) => r.staff.id === selectedReportStaffId)
    if (!row) return null

    const dailyFin = new Map<string, { sales: number; profit: number; bills: number }>()
    if (isOwner && receipts.length > 0) {
      const nameLow = row.staff.name.trim().toLowerCase()
      for (const r of receipts) {
        if (r.deletedAt) continue
        if (r.status === 'Pending Approval' || r.status === 'Rejected') continue
        if ((r.salesman || '').trim().toLowerCase() !== nameLow) continue
        const dk = getPktDateKey(r.clearedAt || r.createdAt)
        if (dk < reportFrom || dk > reportTo) continue
        const isCleared = (r.remainingBalance ?? 0) <= 0
        const cur = dailyFin.get(dk) || { sales: 0, profit: 0, bills: 0 }
        cur.sales += Math.max(0, r.total || 0)
        cur.bills += 1
        if (isCleared) cur.profit += Math.round(r.profit || 0)
        dailyFin.set(dk, cur)
      }
    }

    const attByDate = new Map(row.logs.map((l) => [l.dateKey, l]))
    const allDates = Array.from(new Set([...attByDate.keys(), ...dailyFin.keys()])).sort((a, b) =>
      b.localeCompare(a),
    )

    let totalComm = 0
    let totalBonus = 0
    const days = allDates.map((dk) => {
      const fin = dailyFin.get(dk)
      const comm = fin ? calcProfitCommission(fin.profit) : 0
      const bonus = fin ? calcTargetBonus(fin.sales).bonus : 0
      totalComm += comm
      totalBonus += bonus
      return {
        dateKey: dk,
        att: attByDate.get(dk) || null,
        sales: fin?.sales || 0,
        bills: fin?.bills || 0,
        comm,
        bonus,
      }
    })

    const khata = isOwner ? getStaffKhataBalance(staffKhataEntries, row.staff.id) : null
    return { row, days, totalComm, totalBonus, khata }
  }, [selectedReportStaffId, reportRows, isOwner, receipts, reportFrom, reportTo, staffKhataEntries])

  const dailySummary = useMemo(() => {
    let p = 0, l = 0, h = 0, a = 0, lv = 0, unmarked = 0
    for (const s of activeStaff) {
      const st = recordMap.get(`${s.id}_${selectedDate}`)?.status
      if (st === 'present') p++
      else if (st === 'late') l++
      else if (st === 'half_day') h++
      else if (st === 'absent') a++
      else if (st === 'leave') lv++
      else unmarked++
    }
    const marked = activeStaff.length - unmarked
    const pct = activeStaff.length > 0 ? Math.round((marked / activeStaff.length) * 100) : 0
    return { p, l, h, a, lv, unmarked, marked, pct }
  }, [activeStaff, recordMap, selectedDate])

  const toggleCheckedBoy = (staffId: string) => {
    setCheckedStaffIds((prev) => {
      const next = new Set(prev)
      if (next.has(staffId)) next.delete(staffId)
      else next.add(staffId)
      return next
    })
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Fun, Crisp Morning / Night Header Banner */}
      <div
        className={`rounded-3xl border p-4 shadow-2xs ${
          offHoursNow
            ? 'border-indigo-200 bg-gradient-to-r from-indigo-900 via-slate-900 to-slate-800 text-white'
            : 'border-[#B8D2C8] bg-gradient-to-r from-[#146356] via-[#1B7B6B] to-[#0F4E44] text-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {offHoursNow ? (
                <Moon className="h-5 w-5 text-amber-300" />
              ) : (
                <Sun className="h-5 w-5 text-amber-300" />
              )}
              <h2 className="text-lg font-extrabold tracking-tight">
                {isOwner ? 'Staff & Haazri' : 'Subah ki Haazri'}
              </h2>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                {nowPkt} PKT
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/80">
              {offHoursNow
                ? 'Raat / Off-time hai — galti se Present lag jaye to "Undo" button daba kar hata dein!'
                : `${dailySummary.marked}/${activeStaff.length} staff ki haazri lag chuki hai (${dailySummary.pct}%)`}
            </p>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl bg-white px-4 text-xs font-extrabold text-[#146356] shadow-sm active:scale-95"
            >
              <UserPlus className="h-4 w-4" />
              Add Staff
            </button>
          )}
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/20">
          <div
            style={{ width: `${dailySummary.pct}%` }}
            className="h-full rounded-full bg-amber-300 transition-all duration-300"
          />
        </div>
      </div>

      {/* Mode Tabs */}
      <div className={`grid gap-2 ${isOwner ? 'grid-cols-3' : 'grid-cols-1'}`}>
        {[
          { id: 'daily', label: 'Daily Haazri', icon: Calendar, show: true },
          { id: 'report', label: 'Date Report', icon: FileBarChart2, show: isOwner },
          { id: 'archive', label: `Left Staff (${leftStaff.length})`, icon: Archive, show: isOwner },
        ]
          .filter((t) => t.show)
          .map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id as 'daily' | 'report' | 'archive')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold transition ${
                view === id
                  ? 'bg-[#146356] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
      </div>

      {view === 'daily' && (
        <div className="space-y-3">
          {/* Date Stepper & Late Cutoff Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                aria-label="Previous day"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-extrabold"
              />
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                aria-label="Next day"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className="h-9 rounded-xl bg-emerald-50 px-2.5 text-[11px] font-extrabold text-[#146356]"
                >
                  Today
                </button>
              )}
            </div>
            {isOwner && (
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                <label className="text-xs font-bold text-slate-600">Late After:</label>
                <input
                  type="time"
                  value={lateAfterTime}
                  onChange={(e) => onChangeLateAfterTime(e.target.value)}
                  className="h-9 rounded-xl border border-amber-200 bg-amber-50 px-2 text-xs font-bold text-amber-900"
                />
              </div>
            )}
          </div>

          {/* 5-Box Live Counter Strip */}
          <div className="grid grid-cols-5 gap-1.5 text-center sm:gap-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-900">
              <div className="text-[9.5px] font-bold uppercase">Present</div>
              <div className="tabular-nums text-lg font-black">{dailySummary.p}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-amber-900">
              <div className="text-[9.5px] font-bold uppercase">Late</div>
              <div className="tabular-nums text-lg font-black">{dailySummary.l}</div>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-2 text-sky-900">
              <div className="text-[9.5px] font-bold uppercase">Half</div>
              <div className="tabular-nums text-lg font-black">{dailySummary.h}</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-900">
              <div className="text-[9.5px] font-bold uppercase">Absent</div>
              <div className="tabular-nums text-lg font-black">{dailySummary.a}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-2 text-slate-700">
              <div className="text-[9.5px] font-bold uppercase">Baqi</div>
              <div className="tabular-nums text-lg font-black">{dailySummary.unmarked}</div>
            </div>
          </div>

          {/* Gentle Absent Streak Banner (Owner only) */}
          {isOwner && absentStreakByStaff.size > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <div className="flex items-center gap-1.5 font-extrabold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Continuous Absence Notice
              </div>
              <div className="mt-1 space-y-1">
                {Array.from(absentStreakByStaff.entries()).map(([sid, streak]) => {
                  const m = activeStaff.find((s) => s.id === sid)
                  if (!m) return null
                  return (
                    <div key={sid} className="flex items-center justify-between gap-2">
                      <span>
                        <strong>{m.name}</strong> has been absent for <strong>{streak} days</strong> straight
                      </span>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle(m, false)}
                        className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[10.5px] font-bold text-white"
                      >
                        Mark Left
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Staff Cards */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {activeStaff.map((s) => {
              const rec = recordMap.get(`${s.id}_${selectedDate}`)
              const badge = rec ? STATUS_BADGE[rec.status] : null
              return (
                <div
                  key={s.id}
                  className={`rounded-2xl border bg-white p-3.5 shadow-2xs transition ${
                    rec ? 'border-emerald-200/90' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E2EFEA] text-xs font-black text-[#146356]">
                          {s.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">{s.name}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {s.role}
                        </span>
                        {badge ? (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${badge.cls}`}>
                            {badge.emoji} {badge.label}
                          </span>
                        ) : (
                          <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                            Not Marked
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        {rec?.arrivalTime && (
                          <span className="flex items-center gap-1 font-semibold text-slate-700">
                            In:
                            <input
                              type="time"
                              value={rec.arrivalTime}
                              onChange={(e) => commitMark(s, 'present', e.target.value)}
                              className="rounded border border-slate-200 px-1 py-0.5 text-[11px] font-bold"
                            />
                          </span>
                        )}
                        {rec?.departureTime && (
                          <span className="font-bold text-sky-700">Out: {rec.departureTime}</span>
                        )}
                        {rec?.markedBy && (
                          <span className="text-[10px] text-slate-400">by {rec.markedBy}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {rec && onDeleteAttendance && (
                        <button
                          type="button"
                          onClick={() => handleClearMark(s)}
                          title="Galti se lagi? Hata dein (Undo)"
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 text-[10px] font-extrabold text-rose-700 active:scale-95"
                        >
                          <Trash2 className="h-3 w-3" />
                          Undo
                        </button>
                      )}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle(s, false)}
                          className="h-7 rounded-lg border border-slate-200 px-2 text-[10px] font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          Left
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Big Thumb-Friendly 1-Tap Haazri Buttons */}
                  <div className="mt-3 grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { st: 'present', label: 'Present' },
                        { st: 'late', label: 'Late' },
                        { st: 'half_day', label: 'Half' },
                        { st: 'absent', label: 'Absent' },
                        { st: 'leave', label: 'Leave' },
                      ] as const
                    ).map(({ st, label }) => {
                      const active = rec?.status === st
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleQuickMark(s, st)}
                          className={`flex h-10 items-center justify-center gap-0.5 rounded-xl text-[10.5px] font-extrabold transition active:scale-95 ${
                            active
                              ? STATUS_BADGE[st].btnActive
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {view === 'report' && isOwner && (
        <div className="space-y-3">
          {/* Range Picker + Select Boy Chips */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-bold text-slate-600">From:</label>
              <input
                type="date"
                value={reportFrom}
                onChange={(e) => setReportFrom(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
              />
              <label className="text-xs font-bold text-slate-600">To:</label>
              <input
                type="date"
                value={reportTo}
                onChange={(e) => setReportTo(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
              />
            </div>

            {/* Boy Selector Chips with Checkmark Review Tracking */}
            <div>
              <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Larka Select Karein (All Days Report + Commission + Khata)
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedReportStaffId('all')}
                  className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-extrabold transition ${
                    selectedReportStaffId === 'all'
                      ? 'bg-[#146356] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  All Staff ({roster.length})
                </button>
                {roster.map((s) => {
                  const selected = selectedReportStaffId === s.id
                  const isChecked = checkedStaffIds.has(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedReportStaffId(s.id)}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition ${
                        selected
                          ? 'bg-[#146356] text-white shadow-sm'
                          : isChecked
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {isChecked && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {s.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Focused Single-Boy Report Panel (Haazri + Commission + Khata!) */}
          {selectedBoyReport ? (
            <div className="space-y-3 rounded-3xl border border-[#C5DDD4] bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900">
                      {selectedBoyReport.row.staff.name}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {selectedBoyReport.row.staff.role}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {reportFrom} → {reportTo}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCheckedBoy(selectedBoyReport.row.staff.id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition ${
                      checkedStaffIds.has(selectedBoyReport.row.staff.id)
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkedStaffIds.has(selectedBoyReport.row.staff.id)
                      ? 'Check Ho Gaya'
                      : 'Check Mark Lagao'}
                  </button>
                  {onOpenStaffKhata && (
                    <button
                      type="button"
                      onClick={() => onOpenStaffKhata(selectedBoyReport.row.staff.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open Khata
                    </button>
                  )}
                </div>
              </div>

              {/* Haazri KPI Row */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <div className="rounded-xl bg-emerald-50 p-2 text-center">
                  <div className="text-[10px] font-bold text-emerald-800">Present</div>
                  <div className="tabular-nums text-base font-black text-emerald-950">{selectedBoyReport.row.present}</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2 text-center">
                  <div className="text-[10px] font-bold text-amber-800">Late</div>
                  <div className="tabular-nums text-base font-black text-amber-950">{selectedBoyReport.row.late}</div>
                </div>
                <div className="rounded-xl bg-sky-50 p-2 text-center">
                  <div className="text-[10px] font-bold text-sky-800">Half-Day</div>
                  <div className="tabular-nums text-base font-black text-sky-950">{selectedBoyReport.row.halfDay}</div>
                </div>
                <div className="rounded-xl bg-rose-50 p-2 text-center">
                  <div className="text-[10px] font-bold text-rose-800">Absent</div>
                  <div className="tabular-nums text-base font-black text-rose-950">{selectedBoyReport.row.absent}</div>
                </div>
                <div className="rounded-xl bg-violet-50 p-2 text-center">
                  <div className="text-[10px] font-bold text-violet-800">Leave</div>
                  <div className="tabular-nums text-base font-black text-violet-950">{selectedBoyReport.row.leave}</div>
                </div>
                <div className="rounded-xl bg-[#E2EFEA] p-2 text-center">
                  <div className="text-[10px] font-bold text-[#146356]">Net Days</div>
                  <div className="tabular-nums text-base font-black text-[#0E4A40]">
                    {selectedBoyReport.row.netWorkingDays.toFixed(1)}
                  </div>
                </div>
              </div>

              {/* Commission + Target Bonus + Running Khata Balance Box */}
              {selectedBoyReport.khata && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-800">
                      Commission (Selected Days)
                    </div>
                    <div className="tabular-nums mt-0.5 text-lg font-black text-emerald-950">
                      {formatRs(selectedBoyReport.totalComm)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-amber-800">
                      150k Target Bonus (Days)
                    </div>
                    <div className="tabular-nums mt-0.5 text-lg font-black text-amber-950">
                      {formatRs(selectedBoyReport.totalBonus)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#146356]/30 bg-[#E6F4F1] p-3">
                    <div className="text-[10px] font-bold uppercase text-[#146356]">
                      {selectedBoyReport.khata.balance >= 0 ? 'Khata Baqi (Dena Hai)' : 'Zyada Advance'}
                    </div>
                    <div className="tabular-nums mt-0.5 text-lg font-black text-[#0E4A40]">
                      {formatRs(Math.abs(selectedBoyReport.khata.balance))}
                    </div>
                    <div className="text-[10px] font-semibold text-[#2C423B]">
                      Jama: {formatRs(selectedBoyReport.khata.totalCredit)} • Diya: {formatRs(selectedBoyReport.khata.totalDebit)}
                    </div>
                  </div>
                </div>
              )}

              {/* Day-by-Day Combined Log */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-2 py-2">Haazri</th>
                      <th className="px-2 py-2 text-right">Sale</th>
                      <th className="px-2 py-2 text-right">Commission</th>
                      <th className="px-3 py-2 text-right">Bonus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedBoyReport.days.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                          Is date range mein koi record nahi hai.
                        </td>
                      </tr>
                    ) : (
                      selectedBoyReport.days.map((d) => (
                        <tr key={d.dateKey}>
                          <td className="px-3 py-2 font-bold text-slate-900">{d.dateKey}</td>
                          <td className="px-2 py-2">
                            {d.att ? (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${STATUS_BADGE[d.att.status].cls}`}>
                                  {STATUS_BADGE[d.att.status].label}
                                </span>
                                {d.att.arrivalTime && (
                                  <span className="text-[10px] text-slate-500">{d.att.arrivalTime}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                          <td className="tabular-nums px-2 py-2 text-right font-semibold text-slate-700">
                            {d.sales > 0 ? formatRs(d.sales) : '—'}
                          </td>
                          <td className="tabular-nums px-2 py-2 text-right font-extrabold text-emerald-700">
                            {d.comm > 0 ? `+${formatRs(d.comm)}` : '—'}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-extrabold text-amber-700">
                            {d.bonus > 0 ? `+${formatRs(d.bonus)}` : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Staff</th>
                      <th className="px-2 py-2.5 text-center">Present</th>
                      <th className="px-2 py-2.5 text-center">Late</th>
                      <th className="px-2 py-2.5 text-center">Half-Day</th>
                      <th className="px-2 py-2.5 text-center">Absent / Leave</th>
                      <th className="px-2 py-2.5 text-right">Net Days</th>
                      <th className="px-3.5 py-2.5 text-right">Khata Baqi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportRows.map((row) => {
                      const bal = getStaffKhataBalance(staffKhataEntries, row.staff.id).balance
                      const isChecked = checkedStaffIds.has(row.staff.id)
                      return (
                        <tr
                          key={row.staff.id}
                          onClick={() => setSelectedReportStaffId(row.staff.id)}
                          className="cursor-pointer hover:bg-emerald-50/50"
                        >
                          <td className="px-3.5 py-2.5">
                            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                              {isChecked && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                              {row.staff.name}
                              {!row.staff.active && (
                                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600">
                                  Left
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500">{row.staff.role}</div>
                          </td>
                          <td className="tabular-nums px-2 py-2.5 text-center font-bold text-emerald-700">{row.present}</td>
                          <td className="tabular-nums px-2 py-2.5 text-center font-bold text-amber-700">{row.late}</td>
                          <td className="tabular-nums px-2 py-2.5 text-center font-bold text-sky-700">{row.halfDay}</td>
                          <td className="tabular-nums px-2 py-2.5 text-center font-bold text-rose-700">
                            {row.absent} / {row.leave}
                          </td>
                          <td className="tabular-nums px-2 py-2.5 text-right text-sm font-extrabold text-[#146356]">
                            {row.netWorkingDays.toFixed(1)}
                          </td>
                          <td className={`tabular-nums px-3.5 py-2.5 text-right text-xs font-extrabold ${bal >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {formatRs(Math.abs(bal))} {bal >= 0 ? 'Dena' : 'Adv'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500">
                Kisi bhi larke ke naam par tap karein — uske saare dinon ki Haazri, Commission, Target Bonus, aur Khata Baqi ek hi screen par khul jayega.
              </p>
            </>
          )}
        </div>
      )}

      {view === 'archive' && isOwner && (
        <div className="space-y-2.5">
          {leftStaff.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No Left / Purana Staff archived yet.
            </div>
          ) : (
            leftStaff.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="text-sm font-extrabold text-slate-900">{s.name}</div>
                  <div className="text-xs text-slate-500">
                    {s.role}
                    {s.leftAt ? ` • Left ${getPktDateKey(s.leftAt)}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleArchiveToggle(s, true)}
                  className="flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Re-Activate / Rejoin
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Off-Hours / Late Night Accidental Present Safety Confirm */}
      {nightConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setNightConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                <Moon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Pakka Haazri Lagani Hai?
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  {nightConfirm.staff.name} → {STATUS_BADGE[nightConfirm.status].label}
                </p>
              </div>
            </div>
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-950">
              {nightConfirm.reason}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNightConfirm(null)}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
              >
                Nahi, Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = nightConfirm
                  setNightConfirm(null)
                  commitMark(n.staff, n.status, n.arrivalTime)
                }}
                className="h-11 flex-1 rounded-xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Haan, Lagao
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal (Owner only) */}
      {addOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddStaff}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">+ Add Staff Member</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Name *</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Bilal Ahmed"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StaffRole)}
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
                <label className="mb-1 block text-xs font-bold text-slate-600">Phone</label>
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="03xx..."
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Monthly Salary (Rs.)</label>
                <input
                  type="number"
                  value={newSalary}
                  onChange={(e) => setNewSalary(e.target.value)}
                  placeholder="Optional"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Save Staff Member
            </button>
          </form>
        </div>
      )}

      {/* Half-Day Departure Modal */}
      {halfDayModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setHalfDayModal(null)}
        >
          <form
            onSubmit={handleSaveHalfDay}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Half-Day — {halfDayModal.staff.name}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Departure Time *</label>
              <input
                type="time"
                required
                value={depTime}
                onChange={(e) => setDepTime(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Note (optional)</label>
              <input
                value={depNote}
                onChange={(e) => setDepNote(e.target.value)}
                placeholder="e.g., Personal work"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHalfDayModal(null)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-sky-600 text-xs font-extrabold text-white"
              >
                Save Half-Day
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
