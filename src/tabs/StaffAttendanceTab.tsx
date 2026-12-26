import {
  AlertTriangle,
  Archive,
  Calendar,
  Check,
  Clock,
  FileBarChart2,
  RotateCcw,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { generateId, getPktDateKey, startOfPktDay } from '../lib/format'
import { STAFF_ROLES } from '../lib/financeHelpers'
import type { AttendanceRecord, AttendanceStatus, StaffMember, StaffRole } from '../types'

interface StaffAttendanceTabProps {
  roster: StaffMember[]
  records: AttendanceRecord[]
  lateAfterTime: string // HH:mm e.g. '10:30'
  actorName: string
  onChangeLateAfterTime: (time: string) => void
  onSaveStaffMember: (member: StaffMember) => void
  onMarkAttendance: (record: AttendanceRecord) => void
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

function isTimeAfter(hhmm: string, cutoff: string): boolean {
  const [ah, am] = hhmm.split(':').map(Number)
  const [ch, cm] = cutoff.split(':').map(Number)
  if (!Number.isFinite(ah) || !Number.isFinite(am) || !Number.isFinite(ch) || !Number.isFinite(cm)) {
    return false
  }
  return ah * 60 + am > ch * 60 + cm
}

const STATUS_BADGE: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: { label: 'Present', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  late: { label: 'Late', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  half_day: { label: 'Half-Day', cls: 'bg-sky-100 text-sky-900 border-sky-200' },
  absent: { label: 'Absent', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  leave: { label: 'Leave', cls: 'bg-violet-100 text-violet-800 border-violet-200' },
}

export function StaffAttendanceTab({
  roster,
  records,
  lateAfterTime,
  actorName,
  onChangeLateAfterTime,
  onSaveStaffMember,
  onMarkAttendance,
  onToast,
}: StaffAttendanceTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [view, setView] = useState<'daily' | 'report' | 'archive'>('daily')
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [addOpen, setAddOpen] = useState(false)
  const [halfDayModal, setHalfDayModal] = useState<{ staff: StaffMember; record?: AttendanceRecord } | null>(null)
  const [detailStaff, setDetailStaff] = useState<StaffMember | null>(null)

  // Report date range (default last 30 days)
  const [reportFrom, setReportFrom] = useState(() => getPktDateKey(startOfPktDay(Date.now()) - 29 * 86_400_000))
  const [reportTo, setReportTo] = useState(todayKey)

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

  // Continuous absent days check (gentle suggestion after 5+ continuous absent days)
  const absentStreakByStaff = useMemo(() => {
    const out = new Map<string, number>()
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
  }, [activeStaff, recordMap])

  const handleQuickMark = (staff: StaffMember, status: AttendanceStatus, arrivalOverride?: string) => {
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
      markedBy: actorName || 'Owner',
      updatedAt: Date.now(),
    }
    onMarkAttendance(rec)
    onToast(
      resolvedStatus === 'late'
        ? `${staff.name} marked Late (${nowTime} > ${lateAfterTime})`
        : `${staff.name} marked ${STATUS_BADGE[resolvedStatus].label}`,
      'success',
    )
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
      markedBy: actorName || 'Owner',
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

  const dailySummary = useMemo(() => {
    let p = 0, l = 0, h = 0, a = 0
    for (const s of activeStaff) {
      const st = recordMap.get(`${s.id}_${selectedDate}`)?.status
      if (st === 'present') p++
      else if (st === 'late') l++
      else if (st === 'half_day') h++
      else if (st === 'absent') a++
    }
    return { p, l, h, a }
  }, [activeStaff, recordMap, selectedDate])

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Staff &amp; Haazri (Attendance)
          </h2>
          <p className="text-xs text-slate-500">
            Arrival-only check-in • Half-day departure • Zero delete archive ({activeStaff.length} active)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="flex h-10 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#0F4E44]"
        >
          <UserPlus className="h-4 w-4" />
          Add Staff
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'daily', label: 'Daily Haazri', icon: Calendar },
          { id: 'report', label: 'Date Report', icon: FileBarChart2 },
          { id: 'archive', label: `Left Staff (${leftStaff.length})`, icon: Archive },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id as 'daily' | 'report' | 'archive')}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold transition ${
              view === id
                ? 'bg-[#146356] text-white'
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
          {/* Date & Late Cutoff Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600">Date:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
              />
            </div>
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
          </div>

          {/* Quick Counts */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-900">
              <div className="text-[10px] font-bold uppercase">Present</div>
              <div className="tabular-nums text-lg font-extrabold">{dailySummary.p}</div>
            </div>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-900">
              <div className="text-[10px] font-bold uppercase">Late</div>
              <div className="tabular-nums text-lg font-extrabold">{dailySummary.l}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-2 text-sky-900">
              <div className="text-[10px] font-bold uppercase">Half-Day</div>
              <div className="tabular-nums text-lg font-extrabold">{dailySummary.h}</div>
            </div>
            <div className="rounded-xl bg-rose-50 p-2 text-rose-900">
              <div className="text-[10px] font-bold uppercase">Absent</div>
              <div className="tabular-nums text-lg font-extrabold">{dailySummary.a}</div>
            </div>
          </div>

          {/* Gentle Absent Streak Banner */}
          {absentStreakByStaff.size > 0 && (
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
                        <strong>{m.name}</strong> has been absent for <strong>{streak} days</strong> straight — consider marking as Left/Inactive?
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
          <div className="space-y-2.5">
            {activeStaff.map((s) => {
              const rec = recordMap.get(`${s.id}_${selectedDate}`)
              const badge = rec ? STATUS_BADGE[rec.status] : null
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">{s.name}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {s.role}
                        </span>
                        {badge && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        {rec?.arrivalTime && (
                          <span className="flex items-center gap-1 font-semibold text-slate-700">
                            In:
                            <input
                              type="time"
                              value={rec.arrivalTime}
                              onChange={(e) => handleQuickMark(s, 'present', e.target.value)}
                              className="rounded border border-slate-200 px-1 py-0.5 text-[11px] font-bold"
                            />
                          </span>
                        )}
                        {rec?.departureTime && (
                          <span className="font-bold text-sky-700">Out: {rec.departureTime}</span>
                        )}
                        {rec?.note && <span className="italic">“{rec.note}”</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleArchiveToggle(s, false)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Mark Left
                    </button>
                  </div>

                  {/* 1-Click Haazri Action Row */}
                  <div className="mt-3 grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { st: 'present', label: 'Present' },
                        { st: 'late', label: 'Late' },
                        { st: 'half_day', label: 'Half-Day' },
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
                          className={`flex h-9 items-center justify-center gap-0.5 rounded-xl text-[10.5px] font-bold transition active:scale-95 ${
                            active
                              ? 'bg-[#146356] text-white shadow-sm'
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

      {view === 'report' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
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

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] uppercase text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">Staff</th>
                  <th className="px-2 py-2.5 text-center">Present</th>
                  <th className="px-2 py-2.5 text-center">Late</th>
                  <th className="px-2 py-2.5 text-center">Half-Day</th>
                  <th className="px-2 py-2.5 text-center">Absent / Leave</th>
                  <th className="px-3.5 py-2.5 text-right">Net Working Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportRows.map((row) => (
                  <tr
                    key={row.staff.id}
                    onClick={() => setDetailStaff(row.staff)}
                    className="cursor-pointer hover:bg-emerald-50/50"
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="font-extrabold text-slate-900">
                        {row.staff.name}
                        {!row.staff.active && (
                          <span className="ml-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600">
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
                    <td className="tabular-nums px-3.5 py-2.5 text-right text-sm font-extrabold text-[#146356]">
                      {row.netWorkingDays.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">
            Net Working Days = Present + Late + (0.5 × Half-Day). Click any row for date-by-date log.
          </p>
        </div>
      )}

      {view === 'archive' && (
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

      {/* Add Staff Modal */}
      {addOpen && (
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
              <p className="mt-1 text-[10.5px] text-slate-500">
                Only active <strong>Salesman</strong> appear in POS billing dropdowns &amp; commissions.
              </p>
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

      {/* Date-by-date log modal */}
      {detailStaff && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setDetailStaff(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">{detailStaff.name}</h3>
                <p className="text-[11px] text-slate-500">
                  {reportFrom} → {reportTo}
                </p>
              </div>
              <button type="button" onClick={() => setDetailStaff(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {(reportRows.find((r) => r.staff.id === detailStaff.id)?.logs || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No attendance logged in this range.</p>
              ) : (
                (reportRows.find((r) => r.staff.id === detailStaff.id)?.logs || []).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{l.dateKey}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {l.arrivalTime ? `In: ${l.arrivalTime}` : ''}
                        {l.departureTime ? ` • Out: ${l.departureTime}` : ''}
                        {l.note ? ` • ${l.note}` : ''}
                      </div>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[l.status].cls}`}>
                      {STATUS_BADGE[l.status].label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
