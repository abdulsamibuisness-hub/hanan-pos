import { Coffee, Minus, Plus, Printer, RotateCcw, Trash2, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  QUICK_SLIP_ITEMS,
  getQuickSlipMeta,
  getTodayDateKey,
  type ChaiSlipRecord,
  type QuickSlipItemType,
} from '../../lib/chaiSlip'
import type { ShopSettings } from '../../types'

interface ChaiSlipModalProps {
  open: boolean
  slips: ChaiSlipRecord[]
  settings: ShopSettings
  defaultSalesman?: string
  isStaff?: boolean
  onClose: () => void
  onPrintChaiSlip: (
    cups: number,
    note: string,
    slipNode: HTMLElement | null,
    itemType: QuickSlipItemType,
    salesman?: string,
  ) => void
  onDeleteSlip: (id: string) => void
  onResetToday: () => void
}

const QUICK_CUPS = [1, 2, 3, 4, 5, 6, 8, 10]
const QUICK_QTY = [1, 2, 3, 4]

function formatShortTime(ts: number): string {
  return new Date(ts)
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase()
}

export function ChaiSlipModal({
  open,
  slips,
  settings,
  defaultSalesman = '',
  isStaff = false,
  onClose,
  onPrintChaiSlip,
  onDeleteSlip,
  onResetToday,
}: ChaiSlipModalProps) {
  const [itemType, setItemType] = useState<QuickSlipItemType>('chai')
  const [cups, setCups] = useState(2)
  const [salesman, setSalesman] = useState(defaultSalesman || settings.salesmen[0] || '')
  const [note, setNote] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const previewRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (open) {
      setSalesman(defaultSalesman || settings.salesmen[0] || '')
    }
  }, [open, defaultSalesman, settings.salesmen])

  if (!open) return null

  const meta = getQuickSlipMeta(itemType)
  const isChai = itemType === 'chai'
  const todayKey = getTodayDateKey()
  const todaySlips = slips
    .filter((s) => s.dateKey === todayKey)
    .sort((a, b) => b.createdAt - a.createdAt)
  const todayChaiOnly = todaySlips.filter((s) => !s.itemType || s.itemType === 'chai')
  const totalCupsToday = todayChaiOnly.reduce((sum, s) => sum + s.cups, 0)
  const nextSlipNumber = todaySlips.reduce((max, s) => Math.max(max, s.slipNumber), 0) + 1
  const safeCups = Math.max(1, Math.min(99, Math.round(cups) || 1))
  const effectiveSalesman = meta.needsSalesman ? salesman.trim() || defaultSalesman || '' : undefined

  const handleSelectType = (next: QuickSlipItemType) => {
    setItemType(next)
    setCups(next === 'chai' ? 2 : 1)
    setNote('')
  }

  const handlePrint = () => {
    onPrintChaiSlip(safeCups, note.trim(), previewRef.current, itemType, effectiveSalesman)
    setNote('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chai-slip-title"
        className="animate-slide-up flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-[#F6F4EE] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between rounded-t-3xl border-b border-[#E5E2D9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBEAD6] text-[#8E5615]">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <h2 id="chai-slip-title" className="text-base font-extrabold text-[#1C211E]">
                Chai &amp; Parchi{' '}
                <span className="font-urdu text-sm font-bold text-[#8E5615]">(چائے / مشین)</span>
              </h2>
              <p className="text-[11px] text-[#6E7771]">
                Chai, Washing Machine, Pankha ya Silai Machine mangwayein
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chai slip modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E2D9] bg-[#F6F4EE] text-[#4C5550] hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {/* 4 Options Picker */}
          <div className="grid grid-cols-2 gap-2">
            {QUICK_SLIP_ITEMS.map((opt) => {
              const active = itemType === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectType(opt.id)}
                  className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition active:scale-[0.97] ${
                    active
                      ? 'border-[#146356] bg-[#146356] text-white shadow-xs'
                      : 'border-[#E5E2D9] bg-white text-[#1C211E] hover:bg-[#FBEAD6]/50'
                  }`}
                >
                  <span className="text-xs font-extrabold">{opt.label}</span>
                </button>
              )
            })}
          </div>

          {/* Today's Evening Chai Tally Banner (only Chai counted!) */}
          {isChai && (
            <div className="flex items-center justify-between rounded-2xl bg-[#E2EFEA] px-4 py-3 ring-1 ring-[#C5DDD4]">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#2C423B]">
                  Today&apos;s Total Chai <span className="font-urdu">(آج کی کل چائے)</span>
                </div>
                <div className="tabular-nums mt-0.5 text-xl font-extrabold text-[#146356]">
                  {totalCupsToday} Cup{totalCupsToday === 1 ? '' : 's'}
                  <span className="ml-2 text-xs font-semibold text-[#4C5550]">
                    ({todayChaiOnly.length} slip{todayChaiOnly.length === 1 ? '' : 's'})
                  </span>
                </div>
              </div>
              {todaySlips.length > 0 &&
                (confirmClear ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-lg border border-[#B8D2C8] bg-white px-2 py-1 text-[10px] font-bold text-[#4C5550]"
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetToday()
                        setConfirmClear(false)
                      }}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      Reset
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#B8D2C8] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#2C423B] hover:bg-[#F6F4EE]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear Today
                  </button>
                ))}
            </div>
          )}

          {/* Salesman Selector (for Washing Machine, Pankha, Silai Machine!) */}
          {meta.needsSalesman && (
            <div className="space-y-2 rounded-2xl border border-[#ECCDA5] bg-[#FAF3E8] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#8E5615]">
                <UserRound className="h-4 w-4" />
                Kis Salesman ne Mangwaya?
              </div>
              {isStaff ? (
                <div className="flex h-10 items-center rounded-xl border border-[#ECCDA5] bg-white px-3 text-sm font-extrabold text-[#1C211E]">
                  {effectiveSalesman || 'Staff'}
                </div>
              ) : (
                <>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {settings.salesmen.map((name) => {
                      const active = salesman === name
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setSalesman(name)}
                          className={`h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'bg-[#146356] text-white'
                              : 'border border-[#ECCDA5] bg-white text-[#4C5550]'
                          }`}
                        >
                          {name}
                        </button>
                      )
                    })}
                  </div>
                  <input
                    type="text"
                    value={salesman}
                    onChange={(e) => setSalesman(e.target.value)}
                    placeholder="Salesman ka naam likhein"
                    className="h-10 w-full rounded-xl border border-[#ECCDA5] bg-white px-3 text-xs font-bold text-[#1C211E] focus:border-[#146356] focus:outline-none"
                  />
                </>
              )}
            </div>
          )}

          {/* Quantity / Cup Count Picker */}
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-3.5">
            <div className="mb-2 text-xs font-bold text-[#1C211E]">
              {isChai ? 'Kitne Cup Chai?' : `Kitni ${meta.label}?`}{' '}
              <span className="font-urdu font-normal text-[#6E7771]">(تعداد منتخب کریں)</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(isChai ? QUICK_CUPS : QUICK_QTY).map((n) => {
                const active = safeCups === n
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCups(n)}
                    className={`tabular-nums h-11 rounded-xl text-sm font-extrabold transition active:scale-[0.96] ${
                      active
                        ? 'bg-[#146356] text-white shadow-xs'
                        : 'bg-[#FBEAD6] text-[#1C211E] hover:bg-[#F5DDC0]'
                    }`}
                  >
                    {isChai ? `${n} Cup${n > 1 ? 's' : ''}` : `${n}`}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#D8D4C9] bg-[#F6F4EE] p-1.5">
              <button
                type="button"
                onClick={() => setCups((c) => Math.max(1, c - 1))}
                aria-label="Decrease quantity"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#1C211E] shadow-2xs active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  value={cups}
                  onChange={(e) =>
                    setCups(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))
                  }
                  aria-label="Custom quantity"
                  className="tabular-nums w-14 bg-transparent text-center text-lg font-extrabold text-[#1C211E] focus:outline-none"
                />
                <span className="text-xs font-bold text-[#5A625D]">
                  {isChai ? 'cup(s)' : 'qty'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCups((c) => Math.min(99, c + 1))}
                aria-label="Increase quantity"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#1C211E] shadow-2xs active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isChai
                  ? 'Optional note (e.g. Doodh Patti, Kam Cheeni)'
                  : 'Optional note (e.g. Model / Color / Size)'
              }
              aria-label="Optional slip note"
              className="mt-2.5 h-10 w-full rounded-xl border border-[#D8D4C9] bg-[#F6F4EE] px-3 text-xs font-medium text-[#1C211E] placeholder:text-[#757E78] focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Live Compact Thermal Slip Preview */}
          <div className="flex justify-center">
            <div
              ref={previewRef}
              className="w-[260px] rounded-xl border-2 border-black bg-white p-3 text-center text-black"
            >
              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.08em]">
                {settings.shortName}
              </div>
              <div
                dir="rtl"
                lang="ur"
                className="font-urdu mt-0.5 text-[15px] font-bold leading-[1.9]"
              >
                {meta.urduTitle}
              </div>
              <div className="my-1.5 rounded-lg bg-black px-3 py-2 text-white">
                <div className="tabular-nums text-[32px] font-extrabold leading-none">
                  {safeCups}
                </div>
                <div dir="rtl" lang="ur" className="font-urdu text-[14px] font-bold leading-[1.8]">
                  {meta.urduUnit}
                </div>
              </div>
              {meta.needsSalesman && effectiveSalesman && (
                <div className="mt-1.5 border-t border-dashed border-black pt-1 text-[12px] font-extrabold">
                  Salesman: {effectiveSalesman}
                </div>
              )}
              {note.trim() && (
                <div className="mt-1 border-t border-dashed border-black pt-1 text-[11px] font-extrabold">
                  {note.trim()}
                </div>
              )}
              <div className="mt-1.5 flex items-center justify-between border-t border-dashed border-black pt-1 text-[9.5px] font-bold">
                <span>Slip #{nextSlipNumber}</span>
                <span>{formatShortTime(Date.now())}</span>
              </div>
            </div>
          </div>

          {/* Today's Sent Slips Log */}
          {todaySlips.length > 0 && (
            <div className="rounded-2xl border border-[#E5E2D9] bg-white p-3">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#6E7771]">
                Today&apos;s Slips ({todaySlips.length})
              </div>
              <ul className="max-h-36 divide-y divide-[#F0EDE5] overflow-y-auto">
                {todaySlips.map((s) => {
                  const sm = getQuickSlipMeta(s.itemType)
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <span className="font-extrabold text-[#1C211E]">
                          #{s.slipNumber} • {s.cups} {sm.id === 'chai' ? `Cup${s.cups > 1 ? 's' : ''} Chai` : sm.label}
                        </span>
                        {s.salesman && (
                          <span className="ml-1.5 rounded bg-[#FBEAD6] px-1.5 py-0.5 text-[10px] font-bold text-[#8E5615]">
                            {s.salesman}
                          </span>
                        )}
                        {!s.salesman && s.createdBy && (
                          <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {s.createdBy}
                          </span>
                        )}
                        {s.note && <span className="ml-1.5 text-[#6E7771]">({s.note})</span>}
                        <span className="ml-1.5 text-[10.5px] text-[#8A918C]">
                          {formatShortTime(s.createdAt)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSlip(s.id)}
                        aria-label="Delete slip"
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Print Button */}
        <div className="border-t border-[#E5E2D9] bg-white p-3.5 pb-safe sm:rounded-b-3xl">
          <button
            type="button"
            onClick={handlePrint}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98]"
          >
            <Printer className="h-4.5 w-4.5" />
            {isChai
              ? `Print Chai Slip (${safeCups} Cup${safeCups > 1 ? 's' : ''})`
              : `Print ${meta.label} Slip (${safeCups})`}
          </button>
        </div>
      </div>
    </div>
  )
}
