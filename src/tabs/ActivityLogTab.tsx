import { ShieldAlert, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, getPktDateKey } from '../lib/format'
import type { ActivityLogEntry } from '../types'

interface ActivityLogTabProps {
  logs: ActivityLogEntry[]
}

export function ActivityLogTab({ logs }: ActivityLogTabProps) {
  const [dateFilter, setDateFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('All')
  const [search, setSearch] = useState('')

  const actors = useMemo(
    () => ['All', ...Array.from(new Set(logs.map((l) => l.actorName).filter(Boolean)))],
    [logs],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...logs]
      .sort((a, b) => b.timestamp - a.timestamp)
      .filter((l) => {
        if (dateFilter && getPktDateKey(l.timestamp) !== dateFilter) return false
        if (actorFilter !== 'All' && l.actorName !== actorFilter) return false
        if (!q) return true
        return (
          l.actionType.toLowerCase().includes(q) ||
          (l.reference || '').toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q)
        )
      })
  }, [logs, dateFilter, actorFilter, search])

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <ShieldAlert className="h-5 w-5 text-[#146356]" />
          Owner Activity Log (Append-Only)
        </h2>
        <p className="text-xs text-slate-500">
          Tamper-resistant audit trail of approvals, tallies, day locks, withdrawals, scrap &amp; maal trips
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action / ref…"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
        />
        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
        >
          {actors.map((a) => (
            <option key={a} value={a}>
              {a === 'All' ? 'All Owners / Staff' : a}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No audit events found for this filter.
          </div>
        ) : (
          filtered.slice(0, 200).map((log) => {
            const dt = formatDateTime(log.timestamp)
            return (
              <div
                key={log.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                      {log.actionType}
                    </span>
                    <span className="font-extrabold text-[#146356]">{log.actorName}</span>
                    {log.reference && (
                      <span className="font-mono text-[10.5px] text-slate-500">#{log.reference}</span>
                    )}
                  </div>
                  <span className="text-[10.5px] text-slate-400">{dt.full}</span>
                </div>
                <p className="mt-1 font-medium text-slate-700">{log.summary}</p>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
