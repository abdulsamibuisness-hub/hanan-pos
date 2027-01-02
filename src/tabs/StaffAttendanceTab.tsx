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
  Eye,
  EyeOff,
  FileBarChart2,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CurrencyInput } from '../components/CurrencyInput'
import { STAFF_ROLES, getStaffKhataBalance } from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, startOfPktDay } from '../lib/format'
import { calcProfitCommission, calcTargetBonus } from '../lib/modulesStore'
import { hashOwnerPin, sha256Hex } from '../lib/ownerAuth'
import type {
  AttendanceConfig,
  AttendanceRecord,
  AttendanceStatus,
  MoneySource,
  Receipt,
  StaffKhataEntry,
  StaffMember,
  StaffRole,
} from '../types'

interface StaffAttendanceTabProps {
  roster: StaffMember[]
  records: AttendanceRecord[]
  lateAfterTime: string // HH:mm e.g. '10:30'
  attendanceConfig?: AttendanceConfig | null
  actorName: string
  isOwner?: boolean
  receipts?: Receipt[]
  staffKhataEntries?: StaffKhataEntry[]
  onChangeLateAfterTime: (time: string) => void
  onSaveAttendanceConfig?: (cfg: AttendanceConfig) => void | Promise<void>
  onVerifyOwnerPin?: (pin: string) => Promise<boolean>
  onSaveStaffMember: (member: StaffMember) => void
  onDeleteStaffMember?: (member: StaffMember) => void
  onAddStaffDeduction?: (entry: StaffKhataEntry) => void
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
    let h = parts.find((p) => p.type === 'hour')?.value || '10'
    if (h === '24') h = '00'
    const m = parts.find((p) => p.type === 'minute')?.value || '00'
    return `${h}:${m}`
  } catch {
    return '10:00'
  }
}

function formatTime12h(hhmm?: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm || ''
  const [rawH, rawM] = hhmm.split(':').map(Number)
  if (!Number.isFinite(rawH) || !Number.isFinite(rawM)) return hhmm
  const period = rawH >= 12 ? 'PM' : 'AM'
  const h12 = rawH % 12 === 0 ? 12 : rawH % 12
  return `${h12}:${String(rawM).padStart(2, '0')} ${period}`
}

function parseHHMMTo12h(hhmm: string): { hour: number; minute: number; period: 'AM' | 'PM' } {
  const [rawH, rawM] = (hhmm || '10:00').split(':').map(Number)
  const h = Number.isFinite(rawH) ? Math.min(23, Math.max(0, rawH)) : 10
  const m = Number.isFinite(rawM) ? Math.min(59, Math.max(0, rawM)) : 0
  return {
    hour: h % 12 === 0 ? 12 : h % 12,
    minute: m,
    period: h >= 12 ? 'PM' : 'AM',
  }
}

function compose12hToHHMM(hour: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour % 12
  if (period === 'PM') h24 += 12
  return `${String(h24).padStart(2, '0')}:${String(Math.min(59, Math.max(0, minute))).padStart(2, '0')}`
}

function Time12hPicker({
  value,
  onChange,
  compact = false,
  autoFocusHour = false,
  className = '',
}: {
  value: string
  onChange: (hhmm: string) => void
  compact?: boolean
  autoFocusHour?: boolean
  className?: string
}) {
  const { hour, minute, period } = parseHHMMTo12h(value)
  const [hourDraft, setHourDraft] = useState(String(hour))
  const [minDraft, setMinDraft] = useState(String(minute).padStart(2, '0'))
  const focusedRef = useRef<'hour' | 'min' | null>(null)
  const hourRef = useRef<HTMLInputElement | null>(null)
  const minRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (focusedRef.current !== 'hour') setHourDraft(String(hour))
    if (focusedRef.current !== 'min') setMinDraft(String(minute).padStart(2, '0'))
  }, [hour, minute])

  useEffect(() => {
    if (!autoFocusHour) return
    const t = window.setTimeout(() => {
      hourRef.current?.focus()
      hourRef.current?.select()
    }, 40)
    return () => window.clearTimeout(t)
  }, [autoFocusHour])

  const inputCls = compact
    ? 'h-8 w-10 rounded-lg border border-slate-200 bg-white px-1 text-center text-xs font-extrabold tabular-nums text-slate-900 focus:border-[#146356] focus:outline-none focus:ring-2 focus:ring-[#146356]/20'
    : 'h-11 w-14 rounded-xl border border-slate-200 bg-slate-50 px-2 text-center text-base font-extrabold tabular-nums text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#146356]/20'

  const handleHourChange = (raw: string) => {
    // Support typing or pasting "9:05" or "10:30" directly
    if (raw.includes(':')) {
      const [hPart, mPart] = raw.split(':')
      const hDigits = (hPart || '').replace(/\D/g, '').slice(0, 2)
      const mDigits = (mPart || '').replace(/\D/g, '').slice(0, 2)
      const nextH = hDigits ? Math.min(12, Math.max(1, Number(hDigits))) : hour
      const nextM = mDigits ? Math.min(59, Math.max(0, Number(mDigits))) : minute
      setHourDraft(String(nextH))
      if (mDigits) setMinDraft(mDigits.length === 2 ? String(nextM).padStart(2, '0') : mDigits)
      onChange(compose12hToHHMM(nextH, nextM, period))
      minRef.current?.focus()
      minRef.current?.select()
      return
    }
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    setHourDraft(digits)
    if (!digits) return
    const num = Number(digits)
    if (num >= 1 && num <= 12) {
      onChange(compose12hToHHMM(num, minute, period))
    } else if (digits.length === 2 && num > 12) {
      setHourDraft('12')
      onChange(compose12hToHHMM(12, minute, period))
    }
    if (digits.length === 2 && num > 0) {
      minRef.current?.focus()
      minRef.current?.select()
    }
  }

  const handleHourBlur = () => {
    focusedRef.current = null
    const digits = hourDraft.replace(/\D/g, '')
    const num = Number(digits)
    const finalH = digits && num >= 1 ? Math.min(12, num) : hour
    setHourDraft(String(finalH))
    onChange(compose12hToHHMM(finalH, minute, period))
  }

  const handleMinChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    setMinDraft(digits)
    if (!digits) return
    const num = Number(digits)
    const clamped = Math.min(59, Math.max(0, num))
    if (digits.length === 2 && num > 59) {
      setMinDraft('59')
    }
    onChange(compose12hToHHMM(hour, clamped, period))
  }

  const handleMinBlur = () => {
    focusedRef.current = null
    const digits = minDraft.replace(/\D/g, '')
    const finalM = digits ? Math.min(59, Math.max(0, Number(digits))) : minute
    setMinDraft(String(finalM).padStart(2, '0'))
    onChange(compose12hToHHMM(hour, finalM, period))
  }

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <input
        ref={hourRef}
        type="text"
        inputMode="numeric"
        aria-label="Hour"
        placeholder="HH"
        value={hourDraft}
        onFocus={(e) => {
          focusedRef.current = 'hour'
          e.currentTarget.select()
        }}
        onChange={(e) => handleHourChange(e.target.value)}
        onBlur={handleHourBlur}
        onKeyDown={(e) => {
          if (e.key === ':' || e.key === '.') {
            e.preventDefault()
            minRef.current?.focus()
            minRef.current?.select()
          }
        }}
        className={inputCls}
      />
      <span className="font-black text-slate-400">:</span>
      <input
        ref={minRef}
        type="text"
        inputMode="numeric"
        aria-label="Minute"
        placeholder="MM"
        value={minDraft}
        onFocus={(e) => {
          focusedRef.current = 'min'
          e.currentTarget.select()
        }}
        onChange={(e) => handleMinChange(e.target.value)}
        onBlur={handleMinBlur}
        onKeyDown={(e) => {
          if (e.key === 'Backspace' && minDraft === '') {
            e.preventDefault()
            hourRef.current?.focus()
            hourRef.current?.select()
          }
        }}
        className={inputCls}
      />
      <div
        className={`inline-flex overflow-hidden border border-slate-200 bg-slate-100 p-0.5 ${
          compact ? 'rounded-lg' : 'rounded-xl'
        }`}
      >
        {(['AM', 'PM'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(compose12hToHHMM(hour, minute, p))}
            className={`font-extrabold transition ${
              compact ? 'h-7 rounded-md px-2 text-[10.5px]' : 'h-9 rounded-lg px-3 text-xs'
            } ${period === p ? 'bg-[#146356] text-white shadow-2xs' : 'text-slate-600'}`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  )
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

function formatDateDMY(dateKey: string): string {
  const parts = dateKey.split('-')
  if (parts.length !== 3) return dateKey
  return `${parts[2]}/${parts[1]}/${parts[0]}`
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
  attendanceConfig,
  actorName,
  isOwner = true,
  receipts = [],
  staffKhataEntries = [],
  onChangeLateAfterTime,
  onSaveAttendanceConfig,
  onVerifyOwnerPin,
  onSaveStaffMember,
  onDeleteStaffMember,
  onAddStaffDeduction,
  onMarkAttendance,
  onDeleteAttendance,
  onOpenStaffKhata,
  onToast,
}: StaffAttendanceTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const nowPkt = getCurrentPktTimeHHMM()
  const nowPkt12 = formatTime12h(nowPkt)
  const offHoursNow = isOffHoursPkt(nowPkt)

  const pinEnabled = Boolean(attendanceConfig?.pinEnabled)
  const hasHaazriPin = Boolean(attendanceConfig?.pinHash && attendanceConfig?.pinSalt)

  const [view, setView] = useState<'daily' | 'report' | 'archive'>('daily')
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [dailyFilter, setDailyFilter] = useState<'all' | AttendanceStatus | 'unmarked'>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const holdTimerRef = useRef<number | null>(null)
  const holdStartRef = useRef<{ staffId: string; x: number; y: number } | null>(null)
  const draggingIdRef = useRef<string | null>(null)
  const dragOrderRef = useRef<string[] | null>(null)
  const dragPointerOriginRef = useRef<{ x: number; y: number } | null>(null)
  const lastSwapTimeRef = useRef(0)
  const [removeTarget, setRemoveTarget] = useState<StaffMember | null>(null)
  const [leftConfirmStaff, setLeftConfirmStaff] = useState<StaffMember | null>(null)
  const [leftConfirmChecked, setLeftConfirmChecked] = useState(false)
  const [deductionOpen, setDeductionOpen] = useState(false)
  const [dedStaffId, setDedStaffId] = useState('')
  const [dedAmount, setDedAmount] = useState('')
  const [dedNote, setDedNote] = useState('')
  const [dedType, setDedType] = useState<'advance' | 'other_debit'>('other_debit')
  const [dedSource, setDedSource] = useState<MoneySource | ''>('upar_galla')
  const [halfDayModal, setHalfDayModal] = useState<{ staff: StaffMember; record?: AttendanceRecord } | null>(null)
  const [leaveModal, setLeaveModal] = useState<{
    staff: StaffMember
    record?: AttendanceRecord
    note: string
  } | null>(null)
  const [arrivalEditModal, setArrivalEditModal] = useState<{
    staff: StaffMember
    record: AttendanceRecord | null
    time: string
    fine: string
    note: string
    mode?: 'mark_present' | 'mark_late' | 'edit_arrival'
  } | null>(null)
  const [nightConfirm, setNightConfirm] = useState<{
    staff: StaffMember
    status: AttendanceStatus
    reason: string
    arrivalTime: string
  } | null>(null)

  // PIN Unlock prompt (triggered whenever editing/undoing an already-marked entry while lock is ON)
  const [pinPrompt, setPinPrompt] = useState<{
    title: string
    subtitle: string
    onUnlocked: () => void
  } | null>(null)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const [pinChecking, setPinChecking] = useState(false)

  // Owner Haazri PIN Setup modal
  const [pinSetupOpen, setPinSetupOpen] = useState(false)
  const [setupPinEnabled, setSetupPinEnabled] = useState(true)
  const [setupPinValue, setSetupPinValue] = useState('')
  const [showSetupPin, setShowSetupPin] = useState(false)
  const [savingPinSetup, setSavingPinSetup] = useState(false)

  // Report filters & selected single boy + "Checked" review badges
  const [reportFrom, setReportFrom] = useState(() => getPktDateKey(startOfPktDay(Date.now()) - 29 * 86_400_000))
  const [reportTo, setReportTo] = useState(todayKey)
  const [selectedReportStaffId, setSelectedReportStaffId] = useState<string>('all')
  const [checkedStaffIds, setCheckedStaffIds] = useState<Set<string>>(() => new Set())

  // Add Staff Form
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<StaffRole>('Helper / Chhota Larka')
  const [newPhone, setNewPhone] = useState('')
  const [newAddress, setNewAddress] = useState('')
  const [newSalary, setNewSalary] = useState('')

  // Haazri-only boys are STRICTLY locked to Today (PKT) — never past or future dates!
  const activeDate = isOwner ? selectedDate : todayKey

  // Half-Day Departure Modal state
  const [depTime, setDepTime] = useState('15:30')
  const [depNote, setDepNote] = useState('')

  const activeStaff = useMemo(() => {
    const list = roster.filter((s) => s.active !== false)
    const order = attendanceConfig?.staffOrder
    if (!order || order.length === 0) return list
    const pos = new Map<string, number>()
    order.forEach((id, i) => pos.set(id, i))
    return [...list].sort((a, b) => {
      const pa = pos.has(a.id) ? (pos.get(a.id) as number) : Number.MAX_SAFE_INTEGER
      const pb = pos.has(b.id) ? (pos.get(b.id) as number) : Number.MAX_SAFE_INTEGER
      if (pa !== pb) return pa - pb
      return 0
    })
  }, [roster, attendanceConfig?.staffOrder])

  const canDragReorder =
    isOwner && Boolean(onSaveAttendanceConfig) && dailyFilter === 'all' && activeStaff.length > 1

  const saveStaffOrderRef = useRef<(nextIds: string[]) => void>(() => {})
  saveStaffOrderRef.current = (nextIds: string[]) => {
    if (!isOwner || !onSaveAttendanceConfig) return
    const prevIds = activeStaff.map((s) => s.id)
    const changed =
      nextIds.length === prevIds.length && nextIds.some((id, idx) => id !== prevIds[idx])
    if (!changed) return
    void Promise.resolve(
      onSaveAttendanceConfig({
        lateAfterTime: lateAfterTime || '10:30',
        pinEnabled: attendanceConfig?.pinEnabled ?? false,
        pinSalt: attendanceConfig?.pinSalt,
        pinHash: attendanceConfig?.pinHash,
        staffOrder: nextIds,
        updatedAt: Date.now(),
      }),
    )
      .then(() => {
        onToast('Staff order save ho gaya!', 'success')
      })
      .catch((err) => {
        onToast(`Order save error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
      })
  }

  const activeStaffIdsRef = useRef<string[]>([])
  activeStaffIdsRef.current = activeStaff.map((s) => s.id)

  useEffect(() => {
    const clearHold = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current)
        holdTimerRef.current = null
      }
      holdStartRef.current = null
    }

    const handlePointerMove = (e: PointerEvent) => {
      // Cancel long-press if user starts scrolling before hold completes
      if (!draggingIdRef.current) {
        const start = holdStartRef.current
        if (!start) return
        const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y)
        if (dist > 10) clearHold()
        return
      }
      const origin = dragPointerOriginRef.current
      if (origin) {
        setDragOffset({ x: e.clientX - origin.x, y: e.clientY - origin.y })
      }
      // Gentle auto-scroll near top / bottom viewport edges
      if (e.clientY < 84) window.scrollBy(0, -10)
      else if (e.clientY > window.innerHeight - 92) window.scrollBy(0, 10)

      const now = Date.now()
      if (now - lastSwapTimeRef.current < 85) return
      const curId = draggingIdRef.current
      const curOrder = dragOrderRef.current
      if (!curId || !curOrder) return

      let targetId: string | null = null
      for (const [id, el] of cardRefs.current.entries()) {
        if (id === curId) continue
        const r = el.getBoundingClientRect()
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          targetId = id
          break
        }
      }
      if (!targetId) return
      const fromIdx = curOrder.indexOf(curId)
      const toIdx = curOrder.indexOf(targetId)
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return
      const next = [...curOrder]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      dragOrderRef.current = next
      lastSwapTimeRef.current = now
      setDragOrder(next)
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (draggingIdRef.current) {
        e.preventDefault()
      }
    }

    const finishDrag = () => {
      clearHold()
      if (!draggingIdRef.current) return
      const finalOrder = dragOrderRef.current
      draggingIdRef.current = null
      dragOrderRef.current = null
      dragPointerOriginRef.current = null
      setDraggingId(null)
      setDragOrder(null)
      setDragOrigin(null)
      setDragOffset({ x: 0, y: 0 })
      if (finalOrder && finalOrder.length > 0) {
        saveStaffOrderRef.current(finalOrder)
      }
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', finishDrag)
    window.addEventListener('pointercancel', finishDrag)
    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    return () => {
      clearHold()
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', finishDrag)
      window.removeEventListener('pointercancel', finishDrag)
      window.removeEventListener('touchmove', handleTouchMove)
    }
  }, [])

  const handleCardPointerDown = (staffId: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDragReorder) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as HTMLElement | null
    if (target?.closest('button, input, select, textarea, a')) return

    const startX = e.clientX
    const startY = e.clientY
    holdStartRef.current = { staffId, x: startX, y: startY }
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current)
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null
      const el = cardRefs.current.get(staffId)
      if (!el) return
      const rect = el.getBoundingClientRect()
      const initialOrder = activeStaffIdsRef.current
      draggingIdRef.current = staffId
      dragOrderRef.current = initialOrder
      dragPointerOriginRef.current = { x: startX, y: startY }
      setDraggingId(staffId)
      setDragOrder(initialOrder)
      setDragOrigin({ x: rect.left, y: rect.top, w: rect.width, h: rect.height })
      setDragOffset({ x: 0, y: 0 })
      try {
        navigator.vibrate?.(30)
      } catch {
        // vibration unsupported
      }
    }, 360)
  }
  const leftStaff = useMemo(() => roster.filter((s) => s.active === false), [roster])
  const [showLeftInReport, setShowLeftInReport] = useState(false)
  const reportRoster = useMemo(
    () => (showLeftInReport ? roster : activeStaff),
    [showLeftInReport, roster, activeStaff],
  )

  const recordMap = useMemo(() => {
    const m = new Map<string, AttendanceRecord>()
    for (const r of records) m.set(`${r.staffId}_${r.dateKey}`, r)
    return m
  }, [records])

  const filteredActiveStaff = useMemo(() => {
    if (dailyFilter === 'all') {
      if (!dragOrder || dragOrder.length === 0) return activeStaff
      const byId = new Map(activeStaff.map((s) => [s.id, s]))
      const ordered: StaffMember[] = []
      for (const id of dragOrder) {
        const m = byId.get(id)
        if (m) ordered.push(m)
      }
      for (const s of activeStaff) {
        if (!dragOrder.includes(s.id)) ordered.push(s)
      }
      return ordered
    }
    return activeStaff.filter((s) => {
      const rec = recordMap.get(`${s.id}_${activeDate}`)
      if (dailyFilter === 'unmarked') return !rec
      if (dailyFilter === 'present') {
        return rec?.status === 'present' || rec?.status === 'late'
      }
      return rec?.status === dailyFilter
    })
  }, [activeStaff, dailyFilter, dragOrder, recordMap, activeDate])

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

  const requirePinIfMarked = (
    staff: StaffMember,
    actionLabel: string,
    run: () => void,
    forceLock?: boolean,
  ) => {
    const existing = recordMap.get(`${staff.id}_${activeDate}`)
    const shouldLock = forceLock ?? (Boolean(existing) && pinEnabled)
    if (!shouldLock) {
      run()
      return
    }
    if (!hasHaazriPin && !isOwner) {
      onToast('Haazri lock hai — Owner ne abhi Haazri PIN set nahi kiya.', 'error')
      return
    }
    setPinInput('')
    setPinError('')
    setPinPrompt({
      title: 'Haazri PIN Darj Karein',
      subtitle: `${staff.name} — ${actionLabel}`,
      onUnlocked: run,
    })
  }

  const handleVerifyPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pinPrompt) return
    const clean = pinInput.trim()
    if (!/^\d{4}$/.test(clean)) {
      setPinError('4 digits ka PIN darj karein.')
      return
    }
    setPinChecking(true)
    setPinError('')
    try {
      let ok = false
      if (attendanceConfig?.pinSalt && attendanceConfig?.pinHash) {
        const candidate = await sha256Hex(`${attendanceConfig.pinSalt}:${clean}`)
        if (candidate === attendanceConfig.pinHash) ok = true
      }
      if (!ok && isOwner && onVerifyOwnerPin) {
        ok = await onVerifyOwnerPin(clean)
      }
      if (!ok) {
        setPinError('Ghalat PIN! Dobara try karein.')
        setPinInput('')
        return
      }
      const nextAction = pinPrompt.onUnlocked
      setPinPrompt(null)
      setPinInput('')
      setPinError('')
      nextAction()
    } finally {
      setPinChecking(false)
    }
  }

  const openPinSetupModal = () => {
    setSetupPinEnabled(attendanceConfig ? attendanceConfig.pinEnabled : true)
    setSetupPinValue('')
    setShowSetupPin(false)
    setPinSetupOpen(true)
  }

  const handleSavePinSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSaveAttendanceConfig) return
    const trimmed = setupPinValue.trim()
    if (trimmed && !/^\d{4}$/.test(trimmed)) {
      onToast('PIN bilkul 4 digits ka hona chahiye (e.g. 2580).', 'error')
      return
    }
    if (setupPinEnabled && !trimmed && !hasHaazriPin) {
      onToast('Pehle 4-digit Haazri PIN likhein.', 'error')
      return
    }
    setSavingPinSetup(true)
    try {
      let pinSalt = attendanceConfig?.pinSalt
      let pinHash = attendanceConfig?.pinHash
      if (trimmed) {
        const hashed = await hashOwnerPin(trimmed)
        pinSalt = hashed.pinSalt
        pinHash = hashed.pinHash
      }
      await onSaveAttendanceConfig({
        lateAfterTime: lateAfterTime || '10:30',
        pinEnabled: setupPinEnabled,
        pinSalt,
        pinHash,
        staffOrder: attendanceConfig?.staffOrder,
        updatedAt: Date.now(),
      })
      setPinSetupOpen(false)
      setSetupPinValue('')
      onToast(
        setupPinEnabled
          ? trimmed
            ? `Haazri PIN (${trimmed}) save ho gaya aur lock ON hai!`
            : 'Haazri PIN lock ON hai!'
          : 'Haazri PIN lock OFF kar diya gaya.',
        'success',
      )
    } catch (err) {
      onToast(`PIN save error: ${err instanceof Error ? err.message : 'Check connection'}`, 'error')
    } finally {
      setSavingPinSetup(false)
    }
  }

  const commitMark = (
    staff: StaffMember,
    status: AttendanceStatus,
    arrivalOverride?: string,
    lateFineOverride?: number,
    noteOverride?: string,
  ) => {
    const nowTime = arrivalOverride ?? getCurrentPktTimeHHMM()
    if (status === 'half_day') {
      const existing = recordMap.get(`${staff.id}_${activeDate}`)
      setDepTime(existing?.departureTime || '15:30')
      setDepNote(existing?.note || '')
      setHalfDayModal({ staff, record: existing })
      return
    }
    const existing = recordMap.get(`${staff.id}_${activeDate}`)
    const resolvedStatus: AttendanceStatus =
      status === 'late' || (status === 'present' && isTimeAfter(nowTime, lateAfterTime))
        ? 'late'
        : status
    const rawFine =
      resolvedStatus === 'late'
        ? lateFineOverride !== undefined
          ? lateFineOverride
          : existing?.lateFine || 0
        : 0
    const safeFine =
      Number.isFinite(rawFine) && rawFine > 0 ? Math.min(50000, Math.round(rawFine)) : 0
    const cleanNote =
      noteOverride !== undefined
        ? noteOverride.trim().slice(0, 500) || undefined
        : resolvedStatus === 'late'
          ? existing?.note || undefined
          : undefined
    const rec: AttendanceRecord = {
      id: `${staff.id}_${activeDate}`,
      staffId: staff.id,
      staffName: staff.name,
      dateKey: activeDate,
      status: resolvedStatus,
      arrivalTime:
        resolvedStatus === 'present' || resolvedStatus === 'late'
          ? arrivalOverride ?? existing?.arrivalTime ?? nowTime
          : undefined,
      lateFine: resolvedStatus === 'late' && safeFine > 0 ? safeFine : undefined,
      note: cleanNote,
      markedBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
      updatedAt: Date.now(),
    }
    onMarkAttendance(rec)
    onToast(
      resolvedStatus === 'late'
        ? `${staff.name} marked Late (${formatTime12h(rec.arrivalTime || nowTime)})${safeFine > 0 ? ` • Fine ${formatRs(safeFine)}` : ''}`
        : `${staff.name} marked ${STATUS_BADGE[resolvedStatus].label}${rec.arrivalTime ? ` (${formatTime12h(rec.arrivalTime)})` : ''}!`,
      'success',
    )
  }

  const handleQuickMark = (staff: StaffMember, status: AttendanceStatus, arrivalOverride?: string) => {
    const existing = recordMap.get(`${staff.id}_${activeDate}`)
    // Tapping the same non-half-day/non-late/non-leave active status again is a harmless no-op
    if (
      arrivalOverride === undefined &&
      existing &&
      existing.status === status &&
      status !== 'half_day' &&
      status !== 'late' &&
      status !== 'leave'
    ) {
      return
    }

    const execute = () => {
      const nowTime = arrivalOverride ?? getCurrentPktTimeHHMM()
      // Ask optional Leave reason when tapping Leave
      if (arrivalOverride === undefined && status === 'leave') {
        setLeaveModal({
          staff,
          record: existing,
          note: existing?.status === 'leave' ? existing.note || '' : '',
        })
        return
      }
      // Always ask arrival time when tapping Present or Late (Late also asks optional Fine Rs. + Note)
      if (arrivalOverride === undefined && (status === 'present' || status === 'late')) {
        setArrivalEditModal({
          staff,
          record: existing || null,
          time: existing?.arrivalTime || nowTime,
          fine: existing?.lateFine && existing.lateFine > 0 ? String(existing.lateFine) : '',
          note: existing?.note || '',
          mode: status === 'late' ? 'mark_late' : 'mark_present',
        })
        return
      }
      const isArrivalMark = status === 'present' || status === 'late' || status === 'half_day'
      // Friendly safety check for accidental 1 AM / off-hours marks or future dates
      if (arrivalOverride === undefined && isArrivalMark) {
        if (selectedDate > todayKey) {
          setNightConfirm({
            staff,
            status,
            reason: `Ye future date (${formatDateDMY(selectedDate)}) hai — kya waqai lagani hai?`,
            arrivalTime: nowTime,
          })
          return
        }
        if (selectedDate === todayKey && isOffHoursPkt(nowTime)) {
          setNightConfirm({
            staff,
            status,
            reason: `Abhi raat / off-time (${formatTime12h(nowTime)} PKT) hai — kahin galti se haazri to nahi dab gayi?`,
            arrivalTime: nowTime,
          })
          return
        }
      }
      commitMark(staff, status, arrivalOverride)
    }

    if (existing) {
      requirePinIfMarked(
        staff,
        `${STATUS_BADGE[existing.status].label} → ${STATUS_BADGE[status].label}`,
        execute,
      )
      return
    }
    execute()
  }

  const handleOpenArrivalEdit = (staff: StaffMember, rec: AttendanceRecord) => {
    const open = () =>
      setArrivalEditModal({
        staff,
        record: rec,
        time: rec.arrivalTime || getCurrentPktTimeHHMM(),
        fine: rec.lateFine && rec.lateFine > 0 ? String(rec.lateFine) : '',
        note: rec.note || '',
        mode: 'edit_arrival',
      })
    requirePinIfMarked(staff, 'In Time tabdeel karein', open)
  }

  const handleSaveArrivalEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!arrivalEditModal) return
    const { staff, record, time, fine, note, mode } = arrivalEditModal
    const fineLockedForStaff = !isOwner && Boolean(record?.lateFine && record.lateFine > 0)
    const parsedFine = Number(String(fine || '').replace(/,/g, ''))
    const safeFine = fineLockedForStaff
      ? record?.lateFine || 0
      : Number.isFinite(parsedFine) && parsedFine > 0
        ? Math.min(50000, Math.round(parsedFine))
        : 0
    const cleanNote = note.trim().slice(0, 500)
    if (mode === 'edit_arrival' && record?.status === 'half_day') {
      const updated: AttendanceRecord = {
        ...record,
        arrivalTime: time,
        markedBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
        updatedAt: Date.now(),
      }
      onMarkAttendance(updated)
      onToast(`${staff.name} In time updated (${formatTime12h(time)})`, 'success')
    } else if (mode === 'mark_late') {
      commitMark(staff, 'late', time, safeFine, cleanNote)
    } else {
      commitMark(staff, 'present', time, safeFine, cleanNote)
    }
    setArrivalEditModal(null)
  }

  const handleClearMark = (staff: StaffMember) => {
    const recId = `${staff.id}_${activeDate}`
    if (!recordMap.has(recId)) return
    requirePinIfMarked(staff, 'Haazri Undo / Hatayein', () => {
      onDeleteAttendance?.(recId)
      onToast(`${staff.name} ki haazri hata di (Not Marked).`, 'info')
    })
  }

  const handleSaveHalfDay = (e: React.FormEvent) => {
    e.preventDefault()
    if (!halfDayModal) return
    const { staff, record } = halfDayModal
    const rec: AttendanceRecord = {
      id: `${staff.id}_${activeDate}`,
      staffId: staff.id,
      staffName: staff.name,
      dateKey: activeDate,
      status: 'half_day',
      arrivalTime: record?.arrivalTime || getCurrentPktTimeHHMM(),
      departureTime: depTime || '15:30',
      note: depNote.trim() || undefined,
      markedBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
      updatedAt: Date.now(),
    }
    onMarkAttendance(rec)
    setHalfDayModal(null)
    onToast(`${staff.name} marked Half-Day (out ${formatTime12h(rec.departureTime)})`, 'success')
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
      address: newAddress.trim() || undefined,
      monthlySalary:
        isOwner && newSalary.trim()
          ? Math.max(0, Math.round(Number(newSalary) || 0))
          : undefined,
      createdAt: Date.now(),
    }
    onSaveStaffMember(member)
    setNewName('')
    setNewPhone('')
    setNewAddress('')
    setNewSalary('')
    setNewRole('Helper / Chhota Larka')
    setAddOpen(false)
    onToast(`Added ${member.name} (${member.role})`, 'success')
  }

  const requestMarkLeft = (staff: StaffMember) => {
    setLeftConfirmChecked(false)
    setLeftConfirmStaff(staff)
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
    return reportRoster.map((s) => {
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
  }, [reportRoster, records, reportFrom, reportTo])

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
    let p = 0, l = 0, h = 0, a = 0, lv = 0, unmarked = 0, lateFines = 0
    for (const s of activeStaff) {
      const rec = recordMap.get(`${s.id}_${activeDate}`)
      const st = rec?.status
      if (st === 'present') p++
      else if (st === 'late') {
        l++
        if (rec?.lateFine && rec.lateFine > 0) lateFines += rec.lateFine
      } else if (st === 'half_day') h++
      else if (st === 'absent') a++
      else if (st === 'leave') lv++
      else unmarked++
    }
    const arrived = p + l
    const marked = activeStaff.length - unmarked
    const pct = activeStaff.length > 0 ? Math.round((marked / activeStaff.length) * 100) : 0
    return { p, l, arrived, h, a, lv, unmarked, marked, pct, lateFines }
  }, [activeStaff, recordMap, activeDate])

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
            <div className="flex flex-wrap items-center gap-2">
              {offHoursNow ? (
                <Moon className="h-5 w-5 text-amber-300" />
              ) : (
                <Sun className="h-5 w-5 text-amber-300" />
              )}
              <h2 className="text-lg font-extrabold tracking-tight">
                {isOwner ? 'Staff & Haazri' : 'Subah ki Haazri'}
              </h2>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                {nowPkt12} PKT
              </span>
              {pinEnabled && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-100 ring-1 ring-white/25">
                  <Lock className="h-2.5 w-2.5" />
                  PIN Lock ON
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-white/80">
              {offHoursNow
                ? 'Raat / Off-time hai — galti se Present lag jaye to "Undo" button daba kar hata dein!'
                : `${dailySummary.marked}/${activeStaff.length} staff ki haazri lag chuki hai (${dailySummary.pct}%)`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && onSaveAttendanceConfig && (
              <button
                type="button"
                onClick={openPinSetupModal}
                className={`flex h-10 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold shadow-sm active:scale-95 ${
                  pinEnabled && hasHaazriPin
                    ? 'bg-emerald-950/35 text-white ring-1 ring-white/30 hover:bg-emerald-950/50'
                    : 'bg-amber-300 text-slate-900 hover:bg-amber-200'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {pinEnabled && hasHaazriPin ? 'Haazri PIN: ON' : 'Set Haazri PIN'}
              </button>
            )}
            {onAddStaffDeduction && (
              <button
                type="button"
                onClick={() => {
                  setDedStaffId('')
                  setDedAmount('')
                  setDedNote('')
                  setDedType('other_debit')
                  setDedSource('upar_galla')
                  setDeductionOpen(true)
                }}
                className="flex h-10 items-center gap-1.5 rounded-2xl bg-amber-300 px-3.5 text-xs font-extrabold text-slate-900 shadow-sm hover:bg-amber-200 active:scale-95"
              >
                <Wallet className="h-4 w-4" />
                Rs. Kharcha
              </button>
            )}
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl bg-white px-4 text-xs font-extrabold text-[#146356] shadow-sm active:scale-95"
            >
              <UserPlus className="h-4 w-4" />
              {isOwner ? 'Add Staff' : '+ Naya Larka'}
            </button>
          </div>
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
            {isOwner ? (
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
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-[#146356]">
                <Lock className="h-3.5 w-3.5" />
                Aaj (Today): {formatDateDMY(todayKey)}
              </div>
            )}
            {isOwner ? (
              <div className="flex flex-wrap items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                <span className="text-xs font-bold text-slate-600">Late After:</span>
                <Time12hPicker
                  compact
                  value={lateAfterTime}
                  onChange={onChangeLateAfterTime}
                />
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-900 ring-1 ring-amber-200">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                Late After: {formatTime12h(lateAfterTime)}
              </div>
            )}
          </div>

          {/* 5-Box Clickable Live Counter Filter Strip */}
          <div className="space-y-2">
            <div className="grid grid-cols-5 gap-1.5 text-center sm:gap-2">
              {(
                [
                  {
                    id: 'present',
                    label: 'Present',
                    count: dailySummary.arrived,
                    sub: undefined,
                    cls: 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
                    activeCls: 'ring-2 ring-emerald-600 ring-offset-1 border-emerald-500 bg-emerald-100',
                  },
                  {
                    id: 'late',
                    label: 'Late',
                    count: dailySummary.l,
                    sub:
                      dailySummary.lateFines > 0
                        ? `Fine ${formatRs(dailySummary.lateFines)}`
                        : undefined,
                    cls: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100',
                    activeCls: 'ring-2 ring-amber-500 ring-offset-1 border-amber-500 bg-amber-100',
                  },
                  {
                    id: 'half_day',
                    label: 'Half',
                    count: dailySummary.h,
                    sub: undefined,
                    cls: 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100',
                    activeCls: 'ring-2 ring-sky-600 ring-offset-1 border-sky-500 bg-sky-100',
                  },
                  {
                    id: 'absent',
                    label: 'Absent',
                    count: dailySummary.a,
                    sub: undefined,
                    cls: 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100',
                    activeCls: 'ring-2 ring-rose-600 ring-offset-1 border-rose-500 bg-rose-100',
                  },
                  {
                    id: 'unmarked',
                    label: 'Baqi',
                    count: dailySummary.unmarked,
                    sub: undefined,
                    cls: 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200',
                    activeCls: 'ring-2 ring-slate-600 ring-offset-1 border-slate-500 bg-slate-200',
                  },
                ] as const
              ).map((card) => {
                const active = dailyFilter === card.id
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() =>
                      setDailyFilter((prev) => (prev === card.id ? 'all' : card.id))
                    }
                    className={`rounded-xl border p-2 text-center transition active:scale-95 ${card.cls} ${
                      active ? card.activeCls : ''
                    }`}
                  >
                    <div className="text-[9.5px] font-bold uppercase">{card.label}</div>
                    <div className="tabular-nums text-lg font-black leading-tight">{card.count}</div>
                    {card.sub && (
                      <div className="mt-0.5 truncate text-[8.5px] font-extrabold opacity-80">
                        {card.sub}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {(dailyFilter !== 'all' || dailySummary.lv > 0) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDailyFilter('all')}
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    dailyFilter === 'all'
                      ? 'bg-[#146356] text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  All Staff ({activeStaff.length})
                </button>
                {dailySummary.lv > 0 && (
                  <button
                    type="button"
                    onClick={() => setDailyFilter((prev) => (prev === 'leave' ? 'all' : 'leave'))}
                    className={`rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                      dailyFilter === 'leave'
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-violet-200 bg-violet-50 text-violet-900'
                    }`}
                  >
                    Leave ({dailySummary.lv})
                  </button>
                )}
                {dailyFilter !== 'all' && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    Showing:{' '}
                    <strong className="text-slate-800">
                      {dailyFilter === 'present'
                        ? 'Aaj Aa Gaye (Present + Late)'
                        : dailyFilter === 'unmarked'
                          ? 'Baqi (Not Marked)'
                          : STATUS_BADGE[dailyFilter].label}
                    </strong>{' '}
                    ({filteredActiveStaff.length}) — click again for All
                  </span>
                )}
              </div>
            )}

            {/* Super Easy-to-Read Quick List when a filter box is active */}
            {dailyFilter !== 'all' && filteredActiveStaff.length > 0 && (
              <div
                className={`rounded-2xl border p-3 ${
                  dailyFilter === 'present'
                    ? 'border-emerald-200 bg-emerald-50/80'
                    : dailyFilter === 'late'
                      ? 'border-amber-200 bg-amber-50/80'
                      : dailyFilter === 'absent'
                        ? 'border-rose-200 bg-rose-50/80'
                        : dailyFilter === 'half_day'
                          ? 'border-sky-200 bg-sky-50/80'
                          : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    {dailyFilter === 'present'
                      ? `✅ Aaj Aa Gaye — ${filteredActiveStaff.length} larke`
                      : dailyFilter === 'late'
                        ? `⏰ Aaj Late Aaye — ${filteredActiveStaff.length} larke`
                        : dailyFilter === 'half_day'
                          ? `🌓 Half-Day — ${filteredActiveStaff.length} larke`
                          : dailyFilter === 'absent'
                            ? `❌ Absent — ${filteredActiveStaff.length} larke`
                            : dailyFilter === 'leave'
                              ? `🏖 Leave — ${filteredActiveStaff.length} larke`
                              : `⏳ Haazri Baqi — ${filteredActiveStaff.length} larke`}
                  </span>
                  {dailyFilter === 'present' && dailySummary.l > 0 && (
                    <span className="text-[10.5px] font-bold text-emerald-900">
                      On-time: {dailySummary.p} • Late: {dailySummary.l}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {filteredActiveStaff.map((s, idx) => {
                    const rec = recordMap.get(`${s.id}_${activeDate}`)
                    const isLate = rec?.status === 'late'
                    return (
                      <span
                        key={s.id}
                        className={`inline-flex items-center gap-1 rounded-xl border bg-white px-2.5 py-1 text-[11.5px] font-extrabold shadow-2xs ${
                          isLate
                            ? 'border-amber-300 text-amber-950'
                            : dailyFilter === 'absent'
                              ? 'border-rose-200 text-rose-900'
                              : 'border-emerald-200 text-slate-900'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-slate-400">{idx + 1}.</span>
                        <span>{s.name}</span>
                        {rec?.arrivalTime && (
                          <span className="font-mono text-[10px] font-bold text-slate-500">
                            {formatTime12h(rec.arrivalTime)}
                          </span>
                        )}
                        {isLate && (
                          <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-black text-amber-900">
                            LATE
                          </span>
                        )}
                        {isLate && rec?.lateFine && rec.lateFine > 0 ? (
                          <span className="rounded bg-rose-100 px-1 py-0.5 text-[9px] font-black text-rose-800">
                            -{formatRs(rec.lateFine)}
                          </span>
                        ) : null}
                        {rec?.note && (
                          <span className="max-w-[140px] truncate text-[10px] font-semibold text-slate-500">
                            • {rec.note}
                          </span>
                        )}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {canDragReorder && (
            <p className="px-1 text-[10.5px] font-semibold text-slate-400">
              {draggingId
                ? 'Upar ya neeche drag karein aur chhor dein...'
                : 'Tip: Kisi bhi staff card ko zor se daba kar (hold) upar neeche arrange karein.'}
            </p>
          )}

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
                        onClick={() => requestMarkLeft(m)}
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
          {filteredActiveStaff.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="text-sm font-extrabold text-slate-700">
                Is filter mein aaj koi staff nahi hai
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {dailyFilter === 'unmarked'
                  ? 'Sab staff ki haazri lag chuki hai!'
                  : `${dailyFilter === 'all' ? '' : STATUS_BADGE[dailyFilter].label} list khali hai.`}
              </p>
              <button
                type="button"
                onClick={() => setDailyFilter('all')}
                className="mt-3 h-9 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white"
              >
                Show All Staff ({activeStaff.length})
              </button>
            </div>
          ) : (
            <>
              <div
                className={`grid grid-cols-1 gap-2.5 md:grid-cols-2 ${draggingId ? 'select-none' : ''}`}
              >
                {filteredActiveStaff.map((s) => {
                  const rec = recordMap.get(`${s.id}_${activeDate}`)
                  const badge = rec ? STATUS_BADGE[rec.status] : null
                  const locked = Boolean(rec) && pinEnabled
                  const isDragged = draggingId === s.id
                  return (
                    <div
                      key={s.id}
                      ref={(el) => {
                        if (el) cardRefs.current.set(s.id, el)
                        else cardRefs.current.delete(s.id)
                      }}
                      onPointerDown={(e) => handleCardPointerDown(s.id, e)}
                      onContextMenu={(e) => {
                        if (canDragReorder && !(e.target as HTMLElement | null)?.closest('button')) {
                          e.preventDefault()
                        }
                      }}
                      style={isDragged ? { touchAction: 'none' } : undefined}
                      className={`rounded-2xl border p-3.5 transition-all duration-150 ${
                        isDragged
                          ? 'border-2 border-dashed border-[#146356] bg-emerald-50/60 opacity-45'
                          : rec
                            ? 'border-emerald-200/90 bg-white shadow-2xs'
                            : 'border-slate-200 bg-white shadow-2xs'
                      } ${canDragReorder ? 'cursor-grab active:cursor-grabbing' : ''}`}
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
                            {isOwner && s.monthlySalary && s.monthlySalary > 0 ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-[#146356] ring-1 ring-emerald-200">
                                {formatRs(Math.round(s.monthlySalary / 30))}/din
                              </span>
                            ) : null}
                            {badge ? (
                              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${badge.cls}`}>
                                {badge.emoji} {badge.label}
                                {locked && <Lock className="h-2.5 w-2.5 opacity-70" />}
                              </span>
                            ) : (
                              <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                                Not Marked
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            {rec?.arrivalTime && (
                              <button
                                type="button"
                                onClick={() => handleOpenArrivalEdit(s, rec)}
                                title={locked ? 'In Time change (PIN zaroori)' : 'In Time / Fine change karein'}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-extrabold text-slate-800 hover:bg-slate-100"
                              >
                                <Clock className="h-3 w-3 text-[#146356]" />
                                In: {formatTime12h(rec.arrivalTime)}
                              </button>
                            )}
                            {rec?.status === 'late' && rec?.lateFine && rec.lateFine > 0 ? (
                              <span className="rounded-lg bg-rose-50 px-2 py-0.5 font-extrabold text-rose-800 ring-1 ring-rose-200">
                                Fine: {formatRs(rec.lateFine)}
                              </span>
                            ) : null}
                            {rec?.departureTime && (
                              <span className="rounded-lg bg-sky-50 px-2 py-0.5 font-extrabold text-sky-800 ring-1 ring-sky-200">
                                Out: {formatTime12h(rec.departureTime)}
                              </span>
                            )}
                            {rec?.markedBy && (
                              <span className="text-[10px] text-slate-400">by {rec.markedBy}</span>
                            )}
                          </div>
                          {rec?.note && (
                            <p className="mt-1.5 rounded-lg border border-amber-200/70 bg-amber-50/70 px-2 py-1 text-[11px] font-semibold text-amber-950">
                              <span className="font-extrabold">Wajah:</span> {rec.note}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {rec && onDeleteAttendance && (
                            <button
                              type="button"
                              onClick={() => handleClearMark(s)}
                              title={locked ? 'PIN laga kar Undo karein' : 'Galti se lagi? Hata dein (Undo)'}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 text-[10px] font-extrabold text-rose-700 active:scale-95"
                            >
                              {locked ? <Lock className="h-2.5 w-2.5" /> : <Trash2 className="h-3 w-3" />}
                              Undo
                            </button>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => requestMarkLeft(s)}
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

              {/* Floating Lifted Card Overlay during Long-Press Drag */}
              {draggingId && dragOrigin && (() => {
                const dragged = activeStaff.find((x) => x.id === draggingId)
                if (!dragged) return null
                const rec = recordMap.get(`${dragged.id}_${activeDate}`)
                const badge = rec ? STATUS_BADGE[rec.status] : null
                return (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'fixed',
                      left: dragOrigin.x + dragOffset.x,
                      top: dragOrigin.y + dragOffset.y,
                      width: dragOrigin.w,
                      zIndex: 80,
                      pointerEvents: 'none',
                      transform: 'scale(1.035)',
                    }}
                    className="rounded-2xl border-2 border-[#146356] bg-white p-3.5 shadow-2xl ring-4 ring-[#146356]/15"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#146356] text-xs font-black text-white">
                          {dragged.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate text-sm font-extrabold text-slate-900">
                          {dragged.name}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {dragged.role}
                        </span>
                      </div>
                      {badge && (
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${badge.cls}`}>
                          {badge.emoji} {badge.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-[10.5px] font-extrabold text-[#146356]">
                      ↕ Drag karke apni jagah par chhor dein
                    </div>
                  </div>
                )
              })()}
            </>
          )}
        </div>
      )}

      {view === 'report' && isOwner && (
        <div className="space-y-3">
          {/* Range Picker with Arrows on Both Sides + 1-Day Stepper + Select Boy Chips */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="mr-0.5 text-xs font-bold text-slate-600">From:</span>
                <button
                  type="button"
                  aria-label="From previous day"
                  onClick={() => setReportFrom((d) => shiftDateKey(d, -1))}
                  className="flex h-9 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => {
                    const v = e.target.value
                    setReportFrom(v)
                    if (v > reportTo) setReportTo(v)
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
                />
                <button
                  type="button"
                  aria-label="From next day"
                  onClick={() => {
                    const next = shiftDateKey(reportFrom, 1)
                    setReportFrom(next)
                    if (next > reportTo) setReportTo(next)
                  }}
                  className="flex h-9 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <span className="mr-0.5 text-xs font-bold text-slate-600">To:</span>
                <button
                  type="button"
                  aria-label="To previous day"
                  onClick={() => {
                    const prev = shiftDateKey(reportTo, -1)
                    setReportTo(prev)
                    if (prev < reportFrom) setReportFrom(prev)
                  }}
                  className="flex h-9 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  type="date"
                  value={reportTo}
                  onChange={(e) => {
                    const v = e.target.value
                    setReportTo(v)
                    if (v < reportFrom) setReportFrom(v)
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
                />
                <button
                  type="button"
                  aria-label="To next day"
                  onClick={() => setReportTo((d) => shiftDateKey(d, 1))}
                  className="flex h-9 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {reportFrom === reportTo && (
                  <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-1.5 py-1 ring-1 ring-emerald-200">
                    <button
                      type="button"
                      title="Pichla din"
                      onClick={() => {
                        const prev = shiftDateKey(reportFrom, -1)
                        setReportFrom(prev)
                        setReportTo(prev)
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#146356] shadow-2xs"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="px-1 text-[11px] font-extrabold text-[#146356]">
                      1 Day: {formatDateDMY(reportFrom)}
                    </span>
                    <button
                      type="button"
                      title="Agla din"
                      onClick={() => {
                        const next = shiftDateKey(reportFrom, 1)
                        setReportFrom(next)
                        setReportTo(next)
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#146356] shadow-2xs"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
                {(() => {
                  const isTodayActive = reportFrom === todayKey && reportTo === todayKey
                  const sevenFrom = getPktDateKey(startOfPktDay(Date.now()) - 6 * 86_400_000)
                  const thirtyFrom = getPktDateKey(startOfPktDay(Date.now()) - 29 * 86_400_000)
                  const isSevenActive = reportFrom === sevenFrom && reportTo === todayKey
                  const isThirtyActive = reportFrom === thirtyFrom && reportTo === todayKey
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReportFrom(todayKey)
                          setReportTo(todayKey)
                        }}
                        className={`h-9 rounded-xl px-2.5 text-[11px] font-extrabold transition ${
                          isTodayActive
                            ? 'bg-[#146356] text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Today (1 Day)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReportFrom(sevenFrom)
                          setReportTo(todayKey)
                        }}
                        className={`h-9 rounded-xl px-2.5 text-[11px] font-extrabold transition ${
                          isSevenActive
                            ? 'bg-[#146356] text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        7 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReportFrom(thirtyFrom)
                          setReportTo(todayKey)
                        }}
                        className={`h-9 rounded-xl px-2.5 text-[11px] font-extrabold transition ${
                          isThirtyActive
                            ? 'bg-[#146356] text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        30 Days
                      </button>
                    </>
                  )
                })()}
              </div>
            </div>

            {/* Boy Selector Chips with Checkmark Review Tracking */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  Larka Select Karein (All Days Report + Commission + Khata)
                </span>
                {leftStaff.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeftInReport((v) => {
                        const next = !v
                        if (
                          !next &&
                          selectedReportStaffId !== 'all' &&
                          leftStaff.some((ls) => ls.id === selectedReportStaffId)
                        ) {
                          setSelectedReportStaffId('all')
                        }
                        return next
                      })
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold transition ${
                      showLeftInReport
                        ? 'bg-slate-700 text-white'
                        : 'border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {showLeftInReport ? `Hide Left (${leftStaff.length})` : `Show Left (${leftStaff.length})`}
                  </button>
                )}
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => setSelectedReportStaffId('all')}
                  className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-extrabold transition ${
                    selectedReportStaffId === 'all'
                      ? 'bg-[#146356] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  All Staff ({reportRoster.length})
                </button>
                {reportRoster.map((s) => {
                  const selected = selectedReportStaffId === s.id
                  const isChecked = checkedStaffIds.has(s.id)
                  const isLeft = s.active === false
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedReportStaffId(s.id)}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition ${
                        selected
                          ? isLeft
                            ? 'bg-slate-700 text-white shadow-sm'
                            : 'bg-[#146356] text-white shadow-sm'
                          : isLeft
                            ? 'border border-slate-300 bg-slate-100 text-slate-500'
                            : isChecked
                              ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                              : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {isChecked && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {s.name}
                      {isLeft && (
                        <span className="rounded bg-black/15 px-1 py-0.2 text-[9px] font-bold uppercase">
                          Left
                        </span>
                      )}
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
                    {selectedBoyReport.row.staff.active === false && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                        Left
                      </span>
                    )}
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
                                  <span className="text-[10px] font-semibold text-slate-600">
                                    In {formatTime12h(d.att.arrivalTime)}
                                  </span>
                                )}
                                {d.att.departureTime && (
                                  <span className="text-[10px] font-semibold text-sky-700">
                                    • Out {formatTime12h(d.att.departureTime)}
                                  </span>
                                )}
                                {d.att.status === 'late' && d.att.lateFine && d.att.lateFine > 0 ? (
                                  <span className="rounded bg-rose-50 px-1 py-0.5 text-[9.5px] font-extrabold text-rose-800">
                                    Fine {formatRs(d.att.lateFine)}
                                  </span>
                                ) : null}
                                {d.att.note && (
                                  <span className="truncate text-[10px] font-semibold text-amber-900">
                                    • {d.att.note}
                                  </span>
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
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(s, true)}
                    className="flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Rejoin
                  </button>
                  {onDeleteStaffMember && (
                    <button
                      type="button"
                      onClick={() => setRemoveTarget(s)}
                      className="flex h-9 items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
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

      {/* Add Staff Modal (Owner & Mark Haazri Only) */}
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
              <h3 className="text-base font-extrabold text-slate-900">
                {isOwner ? '+ Add Staff Member' : '+ Naya Larka Add Karein'}
              </h3>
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
            <div className={`grid gap-2.5 ${isOwner ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Phone</label>
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="03xx..."
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              {isOwner && (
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
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Address (Optional)</label>
              <input
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Ghar ka pata / mohalla / shehar..."
                maxLength={300}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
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

      {/* Leave Reason Modal */}
      {leaveModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setLeaveModal(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const target = leaveModal
              setLeaveModal(null)
              commitMark(target.staff, 'leave', undefined, 0, target.note.trim().slice(0, 500))
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Leave — {leaveModal.staff.name}
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Chhutti ki wajah likhein ({formatDateDMY(activeDate)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModal(null)}
                className="text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Leave ki Wajah / Reason (Optional)
              </label>
              <input
                type="text"
                autoFocus
                maxLength={500}
                value={leaveModal.note}
                onChange={(e) =>
                  setLeaveModal((prev) => (prev ? { ...prev, note: e.target.value } : null))
                }
                placeholder="e.g., Bimaar, Ghar ka kaam, Shadi..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['Bimaar', 'Ghar ka kaam', 'Shadi / Family', 'Emergency'].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() =>
                      setLeaveModal((prev) => (prev ? { ...prev, note: reason } : null))
                    }
                    className={`rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                      leaveModal.note === reason
                        ? 'bg-violet-600 text-white'
                        : 'border border-violet-200 bg-violet-50 text-violet-900 hover:bg-violet-100'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLeaveModal(null)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-violet-600 text-xs font-extrabold text-white hover:bg-violet-700"
              >
                Save Leave
              </button>
            </div>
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
              <label className="mb-1.5 block text-xs font-bold text-slate-600">
                Departure Time * ({formatTime12h(depTime)})
              </label>
              <Time12hPicker value={depTime} onChange={setDepTime} autoFocusHour />
              <p className="mt-1 text-[10.5px] font-medium text-slate-400">
                Seedha type karein (e.g. 3 : 30)
              </p>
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

      {/* 12-Hour AM/PM Arrival / Late & Optional Fine Modal */}
      {arrivalEditModal && (() => {
        const isMarkMode = arrivalEditModal.mode === 'mark_present'
        const isMarkLateMode = arrivalEditModal.mode === 'mark_late'
        const keepHalfDay =
          !isMarkMode && !isMarkLateMode && arrivalEditModal.record?.status === 'half_day'
        const willBeLate =
          !keepHalfDay && (isMarkLateMode || isTimeAfter(arrivalEditModal.time, lateAfterTime))
        const fineLockedForStaff =
          !isOwner && Boolean(arrivalEditModal.record?.lateFine && arrivalEditModal.record.lateFine > 0)
        const parsedFine = Number(String(arrivalEditModal.fine || '').replace(/,/g, ''))
        const safeFinePreview =
          Number.isFinite(parsedFine) && parsedFine > 0 ? Math.min(50000, Math.round(parsedFine)) : 0
        const isFutureDate = selectedDate > todayKey
        const isOffHour = selectedDate === todayKey && isOffHoursPkt(getCurrentPktTimeHHMM())
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
            onClick={() => setArrivalEditModal(null)}
          >
            <form
              onSubmit={handleSaveArrivalEdit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {isMarkLateMode
                      ? `Late — ${arrivalEditModal.staff.name}`
                      : isMarkMode
                        ? `Kis time aaya? — ${arrivalEditModal.staff.name}`
                        : `In Time — ${arrivalEditModal.staff.name}`}
                  </h3>
                  {(isMarkMode || isMarkLateMode) && (
                    <p className="text-[11px] font-medium text-slate-500">
                      {isMarkLateMode
                        ? `Arrival time aur optional fine darj karein (${formatDateDMY(activeDate)})`
                        : `Actual aane ka time select karein (${formatDateDMY(activeDate)})`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setArrivalEditModal(null)}
                  className="text-slate-400"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {(isFutureDate || ((isMarkMode || isMarkLateMode) && isOffHour)) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900">
                  {isFutureDate
                    ? `Ye future date (${formatDateDMY(selectedDate)}) hai — confirm kar ke hi save karein.`
                    : `Abhi raat / off-time (${formatTime12h(getCurrentPktTimeHHMM())} PKT) hai — galti se to nahi daba?`}
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600">
                  Arrival Time ({formatTime12h(arrivalEditModal.time)})
                </label>
                <Time12hPicker
                  value={arrivalEditModal.time}
                  autoFocusHour
                  onChange={(t) =>
                    setArrivalEditModal((prev) => (prev ? { ...prev, time: t } : null))
                  }
                />
                <p className="mt-1 text-[10.5px] font-medium text-slate-400">
                  Seedha type karein (e.g. 9 : 05) • 2 digit se auto-next
                </p>
              </div>
              {!keepHalfDay && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[11.5px] font-extrabold ${
                    willBeLate
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <span>{willBeLate ? '⏰ Late mark hoga' : '✅ Present mark hoga'}</span>
                  <span className="text-[10.5px] font-bold opacity-80">
                    Cutoff: {formatTime12h(lateAfterTime)}
                  </span>
                </div>
              )}

              {/* Optional Late Fine (deducted from Staff Khata / Salary, never from galla cash) */}
              {willBeLate && (
                <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-rose-950">
                      Koi Fine Hai? (Optional)
                    </label>
                    <span className="text-[10px] font-bold text-rose-700">
                      Salary se katega
                    </span>
                  </div>
                  <CurrencyInput
                    value={arrivalEditModal.fine}
                    disabled={fineLockedForStaff}
                    placeholder="0 (No Fine)"
                    ariaLabel="Late fine amount in PKR"
                    onValueChange={(num) =>
                      setArrivalEditModal((prev) =>
                        prev ? { ...prev, fine: num > 0 ? String(Math.min(50000, Math.round(num))) : '' } : null,
                      )
                    }
                    className="h-10 rounded-xl border border-rose-200 bg-white px-3"
                    inputClassName="text-sm font-extrabold text-slate-900"
                  />
                  {fineLockedForStaff ? (
                    <p className="text-[10.5px] font-bold text-rose-700">
                      Saved fine change/remove sirf Owner kar sakta hai.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 100, 200, 300, 500].map((amt) => {
                        const active = safeFinePreview === amt
                        return (
                          <button
                            key={amt}
                            type="button"
                            onClick={() =>
                              setArrivalEditModal((prev) =>
                                prev ? { ...prev, fine: amt > 0 ? String(amt) : '' } : null,
                              )
                            }
                            className={`rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                              active
                                ? 'bg-rose-600 text-white'
                                : 'border border-rose-200 bg-white text-rose-900 hover:bg-rose-100'
                            }`}
                          >
                            {amt === 0 ? 'No Fine' : `Rs. ${amt}`}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {willBeLate && (
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">
                    Late ki Wajah / Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={arrivalEditModal.note}
                    onChange={(e) =>
                      setArrivalEditModal((prev) =>
                        prev ? { ...prev, note: e.target.value } : null,
                      )
                    }
                    placeholder="e.g., Traffic, Bike puncture, Ghar ka kaam..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#146356] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#146356]/20"
                  />
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setArrivalEditModal(null)}
                  className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`h-11 flex-1 rounded-xl text-xs font-extrabold text-white ${
                    willBeLate ? 'bg-amber-600' : 'bg-[#146356]'
                  }`}
                >
                  {isMarkLateMode || (isMarkMode && willBeLate)
                    ? safeFinePreview > 0
                      ? `Save Late (-${formatRs(safeFinePreview)})`
                      : 'Save Late'
                    : isMarkMode
                      ? 'Save Present'
                      : 'Save Time'}
                </button>
              </div>
            </form>
          </div>
        )
      })()}

      {/* Haazri PIN Unlock Modal (Required before editing/undoing a marked row) */}
      {pinPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={() => setPinPrompt(null)}
        >
          <form
            onSubmit={handleVerifyPinSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                <Lock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900">{pinPrompt.title}</h3>
                <p className="truncate text-[11px] font-semibold text-slate-500">
                  {pinPrompt.subtitle}
                </p>
              </div>
            </div>
            <div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                  setPinError('')
                }}
                placeholder="••••"
                className="h-12 w-full rounded-2xl border border-slate-300 bg-slate-50 text-center text-2xl font-black tracking-[0.5em] text-slate-900 outline-none focus:border-[#146356] focus:ring-2 focus:ring-[#146356]/20"
              />
              {pinError && (
                <p className="mt-1.5 text-center text-[11px] font-bold text-rose-600">{pinError}</p>
              )}
              {isOwner && (
                <p className="mt-1.5 text-center text-[10px] text-slate-400">
                  Haazri PIN ya Owner 4-digit PIN dono chalenge.
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinPrompt(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pinChecking}
                className="h-10 flex-1 rounded-xl bg-[#146356] text-xs font-extrabold text-white disabled:opacity-60"
              >
                {pinChecking ? 'Check...' : 'Unlock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Owner Haazri PIN Setup Modal */}
      {pinSetupOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setPinSetupOpen(false)}
        >
          <form
            onSubmit={handleSavePinSetup}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3.5 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
                  <KeyRound className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Haazri Edit PIN</h3>
                  <p className="text-[10.5px] text-slate-500">
                    Sirf lag chuki haazri edit/undo karne ka PIN
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinSetupOpen(false)}
                className="text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  Lock Marked Haazri (PIN Zaroori)
                </div>
                <div className="text-[10.5px] text-slate-500">
                  Ek dafa lag jaye to Undo / Change pe PIN maangega
                </div>
              </div>
              <input
                type="checkbox"
                checked={setupPinEnabled}
                onChange={(e) => setSetupPinEnabled(e.target.checked)}
                className="h-5 w-5 accent-[#146356]"
              />
            </label>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                {hasHaazriPin ? 'Naya 4-digit PIN (khali chhorein to purana rahega)' : '4-digit Haazri PIN set karein *'}
              </label>
              <div className="relative">
                <input
                  type={showSetupPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={setupPinValue}
                  onChange={(e) => setSetupPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={hasHaazriPin ? '•••• (Already Set)' : 'e.g. 2580'}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 pr-10 text-base font-black tracking-[0.25em] text-slate-900 outline-none focus:border-[#146356]"
                />
                <button
                  type="button"
                  onClick={() => setShowSetupPin((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showSetupPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 rounded-xl bg-emerald-50 p-2 text-[10.5px] font-semibold text-emerald-900">
                Ye PIN aap haazri lagane wale bande ko de sakte hain — is se bills, cash, items ya owner settings bilkul nahi khultin.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinSetupOpen(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPinSetup}
                className="h-11 flex-1 rounded-xl bg-[#146356] text-xs font-extrabold text-white disabled:opacity-60"
              >
                {savingPinSetup ? 'Saving...' : 'Save PIN Settings'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Single Top-Level Rs. Kharcha / Advance Deduction Modal (Owner & Mark Haazri Only) */}
      {deductionOpen && onAddStaffDeduction && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
          onClick={() => setDeductionOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const targetStaff = activeStaff.find((s) => s.id === dedStaffId)
              if (!targetStaff) {
                onToast('Pehle larka select karein.', 'error')
                return
              }
              const numAmt = Math.round(Number(dedAmount.replace(/,/g, '')) || 0)
              if (numAmt <= 0 || numAmt > 50000) {
                onToast('1 se 50,000 Rs. ke darmiyan amount darj karein.', 'error')
                return
              }
              const entry: StaffKhataEntry = {
                id: generateId('skh'),
                staffId: targetStaff.id,
                staffName: targetStaff.name,
                dateKey: activeDate,
                direction: 'debit',
                type: dedType,
                amount: numAmt,
                source: dedSource || undefined,
                note: dedNote.trim() || (dedType === 'advance' ? 'Advance / Peshgi' : 'Kharcha'),
                handledBy: actorName || (isOwner ? 'Owner' : 'Haazri Boy'),
                createdAt: Date.now(),
              }
              onAddStaffDeduction(entry)
              onToast(
                `${targetStaff.name}: ${formatRs(numAmt)} (${entry.note}) salary khata mein minus ho gaye!`,
                'success',
              )
              setDeductionOpen(false)
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Rs. Kharcha / Advance
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Ye rakam chune hue larke ki tankhwah (khata) mein se minus ho jayegi ({selectedDate})
                </p>
              </div>
              <button type="button" onClick={() => setDeductionOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Kis Larke ko Diye? *
              </label>
              <select
                required
                value={dedStaffId}
                onChange={(e) => setDedStaffId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-extrabold text-slate-900"
              >
                <option value="">-- Larka Select Karein --</option>
                {activeStaff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Kitne Paise Diye (Rs.) *
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={50000}
                required
                autoFocus
                value={dedAmount}
                onChange={(e) => setDedAmount(e.target.value)}
                placeholder="e.g., 100"
                className="h-12 w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 text-base font-extrabold tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Kis cheez ke liye? (Quick Select)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { label: 'Khana / Roti', type: 'other_debit' },
                    { label: 'Chai', type: 'other_debit' },
                    { label: 'Peshgi / Advance', type: 'advance' },
                    { label: 'Kiraya / Fare', type: 'other_debit' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setDedNote(chip.label)
                      setDedType(chip.type)
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                      dedNote === chip.label
                        ? 'bg-amber-600 text-white'
                        : 'border border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <input
                value={dedNote}
                onChange={(e) => setDedNote(e.target.value)}
                placeholder="e.g., Dophar ka khana, nashta, waghaira..."
                className="mt-2 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Paise Kahan Se Diye?
              </label>
              <select
                value={dedSource}
                onChange={(e) => setDedSource(e.target.value as MoneySource | '')}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
              >
                <option value="upar_galla">Upar Galla (Counter Cash)</option>
                <option value="neeche_daraz">Neeche Daraz (Safe)</option>
                <option value="">Sirf Khata mein minus (Galla nahi)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeductionOpen(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-amber-600 text-xs font-extrabold text-white"
              >
                Save &amp; Minus Salary
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Accidental-Tap-Proof Mark Left Confirmation Modal (Owner only) */}
      {leftConfirmStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => {
            setLeftConfirmStaff(null)
            setLeftConfirmChecked(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {leftConfirmStaff.name} ko Left mark karein?
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Ghalti se Left to nahi dab gaya? Confirm karne par ye staff Haazri aur POS list se hat kar Left Staff mein chala jayega (history safe rahegi).
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-950">
              <input
                type="checkbox"
                checked={leftConfirmChecked}
                onChange={(e) => setLeftConfirmChecked(e.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              <span>Haan, mujhe yaqeen hai ye staff kaam chhor gaya hai</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLeftConfirmStaff(null)
                  setLeftConfirmChecked(false)
                }}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!leftConfirmChecked}
                onClick={() => {
                  const target = leftConfirmStaff
                  setLeftConfirmStaff(null)
                  setLeftConfirmChecked(false)
                  handleArchiveToggle(target, false)
                }}
                className="h-11 flex-1 rounded-xl bg-rose-600 text-xs font-extrabold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Left Mark Karein
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Permanent Remove Left Staff Modal (Owner only) */}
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
              Ye left larka staff list se permanently remove ho jayega. Purani haazri / bill history safe rahegi.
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
    </div>
  )
}
