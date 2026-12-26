import { Capacitor } from '@capacitor/core'
import {
  ArrowRight,
  Clock,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Wrench,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { printRawBytesToLan } from '../lib/escpos'
import { formatDateTime, generateId, sanitizeNumberInput } from '../lib/format'
import { printHtmlSlip } from '../lib/printWindow'
import type { Complaint, ComplaintStatus, ShopSettings } from '../types'

interface ComplaintsTabProps {
  complaints: Complaint[]
  nextNumber: string
  settings: ShopSettings
  onAddComplaint: (c: Complaint) => void
  onAdvanceStatus: (id: string, nextStatus: ComplaintStatus, sentNote?: string) => void
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

const STATUS_META: Record<
  ComplaintStatus,
  { label: string; badge: string; next?: ComplaintStatus; nextLabel?: string }
> = {
  pending_send: {
    label: 'Pending to Send (Shop)',
    badge: 'bg-amber-100 text-amber-900',
    next: 'sent_company',
    nextLabel: 'Send to Lahore / Company',
  },
  sent_company: {
    label: 'Sent to Lahore / Company',
    badge: 'bg-sky-100 text-sky-900',
    next: 'ready',
    nextLabel: 'Mark Ready for Customer',
  },
  ready: {
    label: 'Ready for Customer',
    badge: 'bg-emerald-100 text-emerald-900',
    next: 'delivered',
    nextLabel: 'Mark Delivered / Closed',
  },
  delivered: {
    label: 'Delivered / Closed',
    badge: 'bg-slate-200 text-slate-700',
  },
}

function buildEscPosComplaintSlip(c: Complaint, settings: ShopSettings): Uint8Array {
  const enc = new TextEncoder()
  const dt = formatDateTime(c.createdAt)
  const lines = [
    '\x1b@', // Init
    '\x1ba\x01', // Center
    '\x1b!\x18', // Double height+width
    `${settings.shortName}\n`,
    '\x1b!\x00',
    `Ph: ${settings.phone}\n`,
    '--------------------------------\n',
    '\x1b!\x10',
    `COMPLAINT SLIP: ${c.number}\n`,
    '\x1b!\x00',
    '--------------------------------\n',
    '\x1ba\x00', // Left
    `Date:     ${dt.full}\n`,
    `Customer: ${c.customerName}\n`,
    c.phone ? `Phone:    ${c.phone}\n` : '',
    `Item:     ${c.itemName}\n`,
    `Qty:      ${c.qty}\n`,
    `Issue:    ${c.issue}${c.isShopBreakage ? ' (SHOP BREAKAGE)' : ''}\n`,
    `Company:  ${c.company || 'N/A'}\n`,
    `Status:   ${STATUS_META[c.status].label}\n`,
    c.sentNote ? `Note:     ${c.sentNote}\n` : '',
    '--------------------------------\n',
    '\x1ba\x01',
    'Bring this slip to collect item.\n\n\n\n',
    settings.printer.autoCut ? '\x1dV\x42\x00' : '',
  ]
  return enc.encode(lines.join(''))
}

async function printComplaintSlipDirect(
  c: Complaint,
  settings: ShopSettings,
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void,
) {
  if (Capacitor.isNativePlatform()) {
    const bytes = buildEscPosComplaintSlip(c, settings)
    const res = await printRawBytesToLan(bytes, settings)
    onToast?.(
      res.ok ? `Complaint slip ${c.number} printed on LAN printer!` : `Print failed: ${res.message}`,
      res.ok ? 'success' : 'error',
    )
    return
  }

  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] || ch,
    )
  const dt = formatDateTime(c.createdAt)
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: ${settings.paper.widthMm}mm auto; margin: 2mm; }
    body { font-family: Arial, sans-serif; width: ${Math.max(48, settings.paper.widthMm - 4)}mm; margin: 0 auto; color: #000; font-size: 12px; }
    .c { text-align: center; } .b { font-weight: 800; } .box { border: 1px dashed #000; padding: 6px; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; }
  </style></head><body>
    <div class="c b" style="font-size:15px">${esc(settings.shortName)}</div>
    <div class="c" style="font-size:10px">${esc(settings.phone)}</div>
    <div class="box c b" style="font-size:14px">COMPLAINT SLIP: ${esc(c.number)}</div>
    <div class="row"><span>Date:</span><span class="b">${esc(dt.full)}</span></div>
    <div class="row"><span>Customer:</span><span class="b">${esc(c.customerName)}</span></div>
    ${c.phone ? `<div class="row"><span>Phone:</span><span class="b">${esc(c.phone)}</span></div>` : ''}
    <div class="box">
      <div class="b" style="font-size:13px">${esc(c.itemName)} (Qty: ${c.qty})</div>
      <div>Issue: <b>${esc(c.issue)}</b>${c.isShopBreakage ? ' • <b>SHOP BREAKAGE</b>' : ''}</div>
      <div>Company: ${esc(c.company || 'N/A')}</div>
      <div>Status: ${esc(STATUS_META[c.status].label)}</div>
      ${c.sentNote ? `<div>Note: ${esc(c.sentNote)}</div>` : ''}
    </div>
    <div class="c" style="font-size:10px;margin-top:8px">Please bring this slip when collecting your item.</div>
  </body></html>`
  printHtmlSlip(html)
  onToast?.(`Sent ${c.number} slip to printer!`, 'success')
}

export function ComplaintsTab({
  complaints,
  nextNumber,
  settings,
  onAddComplaint,
  onAdvanceStatus,
  onToast,
}: ComplaintsTabProps) {
  const [filter, setFilter] = useState<'all' | ComplaintStatus>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [detailComplaintId, setDetailComplaintId] = useState<string | null>(null)
  const [previewComplaint, setPreviewComplaint] = useState<Complaint | null>(null)
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [itemName, setItemName] = useState('')
  const [qty, setQty] = useState('1')
  const [issue, setIssue] = useState<'Breakage' | 'Repair'>('Repair')
  const [company, setCompany] = useState('')
  const [isShopBreakage, setIsShopBreakage] = useState(false)
  const [sentNoteModal, setSentNoteModal] = useState<Complaint | null>(null)
  const [sentNote, setSentNote] = useState('')

  const active = useMemo(() => complaints.filter((c) => !c.deletedAt), [complaints])
  const detailComplaint = useMemo(
    () => active.find((c) => c.id === detailComplaintId) ?? null,
    [active, detailComplaintId],
  )

  const counts = useMemo(
    () => ({
      pending_send: active.filter((c) => c.status === 'pending_send').length,
      sent_company: active.filter((c) => c.status === 'sent_company').length,
      ready: active.filter((c) => c.status === 'ready').length,
    }),
    [active],
  )

  const filtered = useMemo(
    () =>
      active
        .filter((c) => filter === 'all' || c.status === filter)
        .sort((a, b) => b.createdAt - a.createdAt),
    [active, filter],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!itemName.trim()) return
    const now = Date.now()
    const c: Complaint = {
      id: generateId('cmp'),
      number: nextNumber,
      customerName: customerName.trim() || (isShopBreakage ? 'Own Shop Stock' : 'Walk-in'),
      phone: phone.trim(),
      itemName: itemName.trim(),
      qty: Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1),
      issue,
      company: company.trim() || 'Supplier',
      isShopBreakage,
      status: 'pending_send',
      statusHistory: [{ status: 'pending_send', at: now, note: 'Complaint registered' }],
      createdAt: now,
      updatedAt: now,
    }
    onAddComplaint(c)
    setFormOpen(false)
    setCustomerName('')
    setPhone('')
    setItemName('')
    setQty('1')
    setIssue('Repair')
    setCompany('')
    setIsShopBreakage(false)
    setPreviewComplaint(c)
  }

  const openWhatsAppReady = (c: Complaint) => {
    const cleanPhone = c.phone.replace(/[^\d]/g, '')
    const intl = cleanPhone.startsWith('0') ? `92${cleanPhone.slice(1)}` : cleanPhone
    const text = encodeURIComponent(
      `Assalam-o-Alaikum ${c.customerName}! Aapka ${settings.shortName} ka complaint item (${c.number}: ${c.itemName}) tayyar ho chuka hai. Barae mehrbani slip la kar collect kar lein.`,
    )
    window.open(intl ? `https://wa.me/${intl}?text=${text}` : `https://wa.me/?text=${text}`, '_blank')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Breakage &amp; Complaints
          </h2>
          <p className="text-xs text-slate-500">
            Tap any complaint to view full details • Direct LAN thermal slip printing
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" />
          New Complaint
        </button>
      </div>

      {/* Top Summary Counts */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setFilter(filter === 'pending_send' ? 'all' : 'pending_send')}
          className={`rounded-2xl border p-3 text-left transition ${
            filter === 'pending_send' ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-amber-800">Pending Send</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {counts.pending_send}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === 'sent_company' ? 'all' : 'sent_company')}
          className={`rounded-2xl border p-3 text-left transition ${
            filter === 'sent_company' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-sky-800">In Lahore/Co.</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {counts.sent_company}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === 'ready' ? 'all' : 'ready')}
          className={`rounded-2xl border p-3 text-left transition ${
            filter === 'ready' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-[10px] font-bold uppercase text-emerald-800">Ready</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {counts.ready}
          </div>
        </button>
      </div>

      {/* Filter pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `All (${active.length})` },
            { id: 'pending_send', label: 'Pending to Send' },
            { id: 'sent_company', label: 'In Lahore / Company' },
            { id: 'ready', label: 'Ready' },
            { id: 'delivered', label: 'Delivered' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold ${
              filter === t.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Clickable List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            <Wrench className="mx-auto mb-2 h-7 w-7 text-slate-300" />
            No complaints in this view.
          </div>
        ) : (
          filtered.map((c) => {
            const meta = STATUS_META[c.status]
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => setDetailComplaintId(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setDetailComplaintId(c.id)
                }}
                className="cursor-pointer space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-teal-300 active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-slate-900">
                        {c.number}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                        {meta.label}
                      </span>
                      {c.isShopBreakage && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          Shop Breakage
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-800">
                      {c.itemName}{' '}
                      <span className="text-xs font-semibold text-slate-500">
                        ×{c.qty} • {c.issue}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {c.customerName} {c.phone ? `• ${c.phone}` : ''} • Co: {c.company}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPreviewComplaint(c)
                    }}
                    aria-label="Preview and print complaint slip"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                  {meta.next && (
                    <button
                      type="button"
                      onClick={() => {
                        if (meta.next === 'sent_company') {
                          setSentNoteModal(c)
                          setSentNote('')
                        } else {
                          onAdvanceStatus(c.id, meta.next!)
                        }
                      }}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#146356] px-3 text-xs font-bold text-white"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      {meta.nextLabel}
                    </button>
                  )}
                  {c.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => openWhatsAppReady(c)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Full Complaint Detail Modal (Mobile & Desktop) */}
      {detailComplaint && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setDetailComplaintId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="animate-slide-up flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-mono text-base font-extrabold text-slate-900">
                    {detailComplaint.number}
                  </h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_META[detailComplaint.status].badge}`}
                  >
                    {STATUS_META[detailComplaint.status].label}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Registered: {formatDateTime(detailComplaint.createdAt).full}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailComplaintId(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="text-sm font-extrabold text-slate-900">
                  {detailComplaint.itemName} (×{detailComplaint.qty})
                </div>
                <div className="flex flex-wrap gap-2 text-slate-600">
                  <span>
                    Issue: <strong>{detailComplaint.issue}</strong>
                  </span>
                  <span>
                    Company: <strong>{detailComplaint.company}</strong>
                  </span>
                  {detailComplaint.isShopBreakage && (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-800">
                      Shop Breakage
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1">
                <div className="text-[10.5px] font-bold uppercase text-slate-400">Customer Info</div>
                <div className="text-sm font-bold text-slate-900">{detailComplaint.customerName}</div>
                {detailComplaint.phone && (
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600">
                    <Phone className="h-3.5 w-3.5 text-[#146356]" />
                    {detailComplaint.phone}
                  </div>
                )}
              </div>

              {/* Status History Timeline */}
              <div>
                <div className="mb-2 text-[10.5px] font-bold uppercase text-slate-400">
                  Status History
                </div>
                <div className="space-y-2 border-l-2 border-[#C5DDD4] pl-3">
                  {(
                    detailComplaint.statusHistory && detailComplaint.statusHistory.length > 0
                      ? detailComplaint.statusHistory
                      : [
                          {
                            status: 'pending_send' as ComplaintStatus,
                            at: detailComplaint.createdAt,
                            note: 'Complaint registered',
                          },
                          ...(detailComplaint.status !== 'pending_send'
                            ? [
                                {
                                  status: detailComplaint.status,
                                  at: detailComplaint.updatedAt,
                                  note: detailComplaint.sentNote,
                                },
                              ]
                            : []),
                        ]
                  ).map((ev, idx) => (
                    <div key={idx} className="relative">
                      <span className="absolute -left-[17px] top-1 h-2.5 w-2.5 rounded-full bg-[#146356]" />
                      <div className="font-bold text-slate-900">{STATUS_META[ev.status].label}</div>
                      <div className="flex items-center gap-1 text-[10.5px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(ev.at).full}
                      </div>
                      {ev.note && <div className="mt-0.5 text-[11px] text-slate-600">{ev.note}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 p-4 pb-safe">
              {STATUS_META[detailComplaint.status].next && (
                <button
                  type="button"
                  onClick={() => {
                    const next = STATUS_META[detailComplaint.status].next!
                    if (next === 'sent_company') {
                      setSentNoteModal(detailComplaint)
                      setSentNote('')
                    } else {
                      onAdvanceStatus(detailComplaint.id, next)
                    }
                  }}
                  className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
                >
                  <ArrowRight className="h-4 w-4" />
                  {STATUS_META[detailComplaint.status].nextLabel}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewComplaint(detailComplaint)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-xs font-bold text-white"
                >
                  <Printer className="h-4 w-4" />
                  Preview &amp; Print
                </button>
                <button
                  type="button"
                  onClick={() => openWhatsAppReady(detailComplaint)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Complaint Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="animate-slide-up flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-extrabold text-slate-900">
                + New Complaint ({nextNumber})
              </h3>
              <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900">
                <input
                  type="checkbox"
                  checked={isShopBreakage}
                  onChange={(e) => setIsShopBreakage(e.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
                Shop Breakage (own damaged stock)
              </label>

              {!isShopBreakage && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name *"
                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone (03xx...)"
                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium"
                  />
                </div>
              )}

              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Item Name *"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min="1"
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="Qty"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
                />
                <select
                  value={issue}
                  onChange={(e) => setIssue(e.target.value as 'Breakage' | 'Repair')}
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                >
                  <option value="Repair">Repair</option>
                  <option value="Breakage">Breakage</option>
                </select>
              </div>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company / Supplier Name (e.g., Westpoint Lahore)"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium"
              />
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                <Printer className="h-4 w-4" />
                Save &amp; Preview Slip
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mobile-Friendly Thermal Complaint Slip Print Preview Modal */}
      {previewComplaint && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/65 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setPreviewComplaint(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Complaint slip print preview"
            className="animate-slide-up flex max-h-[92vh] w-full max-w-sm flex-col rounded-t-3xl bg-[#F4F5F7] shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between rounded-t-3xl border-b border-slate-200 bg-white px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Complaint Slip Preview
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Check details before printing to thermal printer
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewComplaint(null)}
                aria-label="Close print preview"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="mx-auto max-w-[300px] rounded-xl border border-slate-300 bg-white p-4 font-sans text-black shadow-md">
                <div className="text-center">
                  <div className="text-base font-extrabold">{settings.shortName}</div>
                  <div className="text-[11px] font-bold">Ph: {settings.phone}</div>
                </div>
                <div className="my-2.5 rounded-md border-[1.5px] border-dashed border-black py-1.5 text-center text-xs font-extrabold uppercase tracking-wider">
                  COMPLAINT SLIP: {previewComplaint.number}
                </div>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">Date:</span>
                    <span className="font-bold">{formatDateTime(previewComplaint.createdAt).full}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">Customer:</span>
                    <span className="text-right font-extrabold">{previewComplaint.customerName}</span>
                  </div>
                  {previewComplaint.phone && (
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">Phone:</span>
                      <span className="font-mono font-bold">{previewComplaint.phone}</span>
                    </div>
                  )}
                </div>
                <div className="my-2.5 space-y-1 rounded-md border-[1.5px] border-black p-2.5 text-[11.5px]">
                  <div className="text-sm font-extrabold">
                    {previewComplaint.itemName} (×{previewComplaint.qty})
                  </div>
                  <div>
                    Issue: <strong>{previewComplaint.issue}</strong>
                    {previewComplaint.isShopBreakage && <strong> • SHOP BREAKAGE</strong>}
                  </div>
                  <div>
                    Company: <strong>{previewComplaint.company || 'N/A'}</strong>
                  </div>
                  <div>
                    Status: <strong>{STATUS_META[previewComplaint.status].label}</strong>
                  </div>
                  {previewComplaint.sentNote && (
                    <div>Note: {previewComplaint.sentNote}</div>
                  )}
                </div>
                <div className="mt-3 text-center text-[10px] font-semibold">
                  Please bring this slip when collecting your item.
                </div>
              </div>
            </div>

            <div className="flex gap-2 rounded-b-3xl border-t border-slate-200 bg-white p-4 pb-safe">
              <button
                type="button"
                onClick={() => setPreviewComplaint(null)}
                className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void printComplaintSlipDirect(previewComplaint, settings, onToast)}
                className="flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                <Printer className="h-4 w-4" />
                Print Now (LAN / PC)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sent to Lahore Note Modal */}
      {sentNoteModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setSentNoteModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-extrabold text-slate-900">
              Send {sentNoteModal.number} to Lahore / Company
            </h3>
            <input
              type="text"
              autoFocus
              value={sentNote}
              onChange={(e) => setSentNote(e.target.value)}
              placeholder="Optional note (e.g., Sent via Bilal rider)"
              className="mt-3 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setSentNoteModal(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onAdvanceStatus(sentNoteModal.id, 'sent_company', sentNote.trim() || undefined)
                  setSentNoteModal(null)
                }}
                className="h-10 flex-1 rounded-xl bg-sky-600 text-xs font-bold text-white"
              >
                Confirm Sent
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
