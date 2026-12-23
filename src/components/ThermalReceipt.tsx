import { forwardRef } from 'react'
import type { Receipt, ShopSettings } from '../types'

interface ThermalReceiptProps {
  receipt: Receipt
  settings: ShopSettings
  id?: string
  compact?: boolean
  forPrint?: boolean
}

const PAPER_MAX_WIDTH: Record<number, string> = {
  58: '264px',
  72: '326px',
  80: '360px',
}

function formatReceiptRs(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0
  return `Rs ${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function formatReceiptDate(timestamp: number): string {
  const d = new Date(timestamp)
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  const time = d
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase()
  return `${day}/${month}/${year} • ${time}`
}

export const ThermalReceipt = forwardRef<HTMLDivElement, ThermalReceiptProps>(
  ({ receipt, settings, id, compact = false, forPrint = false }, ref) => {
    const paperWidth = receipt.paperWidthMm || settings.paper.widthMm
    const marginMm = Number.isFinite(receipt.marginMm) ? receipt.marginMm : settings.paper.marginMm
    const paddingX = forPrint ? 10 : Math.max(11, Math.round(marginMm * 3.2))
    const logoSrc = settings.ditheredLogoUrl || settings.originalLogoUrl

    const isNarrow = paperWidth === 58
    const baseLogoSize = settings.logoSizePx || 215
    const logoSize = isNarrow ? Math.min(baseLogoSize, 185) : Math.max(baseLogoSize, 180)
    const totalQty = receipt.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
    const policyLines = settings.urduPolicy
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    return (
      <div
        ref={ref}
        id={id}
        className={
          forPrint
            ? 'mx-auto w-full select-none bg-white text-black'
            : 'thermal-paper mx-auto w-full select-text overflow-hidden rounded-2xl border border-[#DFDBD0] bg-white text-black shadow-[0_8px_28px_rgba(20,24,22,0.06)]'
        }
        style={{
          maxWidth: forPrint ? undefined : (PAPER_MAX_WIDTH[paperWidth] ?? '326px'),
          width: forPrint ? (PAPER_MAX_WIDTH[paperWidth] ?? '326px') : undefined,
          paddingLeft: `${paddingX}px`,
          paddingRight: `${paddingX}px`,
          paddingTop: forPrint ? '8px' : compact ? '14px' : '20px',
          paddingBottom: forPrint ? '14px' : compact ? '18px' : '22px',
          fontSize: isNarrow ? '11px' : '12px',
          lineHeight: 1.4,
        }}
      >
        {/* Hero Centered Shop Logo (Extra Large) */}
        <div className="flex flex-col items-center text-center">
          {settings.showLogoOnReceipt && logoSrc && (
            <img
              src={logoSrc}
              alt={`${settings.shortName} logo`}
              className="thermal-dither mb-2.5 object-contain"
              style={{
                width: `${logoSize}px`,
                maxWidth: '94%',
                height: 'auto',
                filter: settings.ditheredLogoUrl ? undefined : 'grayscale(1) contrast(2.2)',
              }}
            />
          )}

          {/* Sleek Contact Pill with Flanking Hairlines */}
          {settings.phone && (
            <div className="flex w-full items-center gap-2">
              <span className="h-px flex-1 bg-black" />
              <span className="whitespace-nowrap rounded-full border-[1.5px] border-black px-3 py-0.5 text-[11.5px] font-extrabold tracking-wide text-black">
                Ph: {settings.phone}
              </span>
              <span className="h-px flex-1 bg-black" />
            </div>
          )}

          {/* Refined Address Strip */}
          {settings.address && (
            <div className="mt-2 w-full rounded-lg border border-black/85 border-dashed px-2.5 py-1.5 text-center text-[10.5px] font-bold leading-snug tracking-[0.01em] text-black">
              {settings.address}
            </div>
          )}
        </div>

        {/* Boutique 2-Column Ticket Info Card */}
        <div className="mt-3 overflow-hidden rounded-lg border-[1.5px] border-black text-black">
          <div className="grid grid-cols-2 divide-x divide-black">
            <div className="px-2.5 py-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-neutral-700">
                Receipt #
              </div>
              <div className="tabular-nums text-[12px] font-extrabold leading-tight">
                {receipt.invoiceNumber}
              </div>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-neutral-700">
                Salesman
              </div>
              <div className="truncate text-[12px] font-extrabold leading-tight">
                {receipt.salesman}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[1.45fr_0.9fr] divide-x divide-black border-t border-black">
            <div className="px-2.5 py-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-neutral-700">
                Date &amp; Time
              </div>
              <div className="tabular-nums text-[10.5px] font-bold leading-tight">
                {formatReceiptDate(receipt.createdAt)}
              </div>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-neutral-700">
                Payment
              </div>
              <div className="text-[10.5px] font-extrabold uppercase tracking-wider leading-tight">
                {receipt.paymentMethod}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-dashed border-black px-2.5 py-1.5">
            <span className="shrink-0 text-[8.5px] font-bold uppercase tracking-[0.14em] text-neutral-700">
              Bill To
            </span>
            <span className="truncate text-right text-[11px] font-extrabold">
              {receipt.customerName?.trim() || 'Walk-in Customer'}
            </span>
          </div>
        </div>

        {/* Owner Approved Stamp */}
        {receipt.status === 'Approved' && (
          <div className="mt-2 rounded-md border-[1.5px] border-dashed border-black py-1 text-center text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-black">
            ★ Owner Approved ★
          </div>
        )}

        {/* Solid Black Rounded Item Header Strip */}
        <div className="mt-3 flex items-center justify-between rounded-md bg-black px-2.5 py-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-white">
          <span>Item Details</span>
          <span>Amount</span>
        </div>

        {/* Numbered Line Items */}
        {receipt.items.length === 0 ? (
          <div className="py-5 text-center text-[11px] font-medium text-neutral-500">
            No items added yet
          </div>
        ) : (
          <div className="divide-y divide-dashed divide-neutral-400 px-0.5 py-0.5">
            {receipt.items.map((item, idx) => {
              const amount = item.price * item.qty
              const itemNo = String(idx + 1).padStart(2, '0')
              return (
                <div key={item.id} className="py-2 text-black">
                  <div className="flex items-start gap-1.5">
                    <span className="tabular-nums mt-px shrink-0 text-[9.5px] font-bold text-neutral-600">
                      {itemNo}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="break-words text-[12px] font-extrabold leading-snug">
                        {item.name}
                      </div>
                      {item.showWarranty && item.warranty?.trim() && (
                        <div className="mt-0.5 inline-block rounded border border-black/70 px-1.5 py-px text-[9px] font-bold leading-tight text-black">
                          Warranty: {item.warranty.trim()}
                        </div>
                      )}
                      <div className="tabular-nums mt-0.5 flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-neutral-800">
                          {formatReceiptRs(item.price)} &times; {item.qty}
                        </span>
                        <span className="font-extrabold text-black">
                          {formatReceiptRs(amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Totals Section */}
        <div className="mt-1 border-t-[1.5px] border-black pt-2 text-black">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[10px] uppercase tracking-[0.1em] text-neutral-700">
              Items: {receipt.items.length} ({totalQty} qty)
            </span>
            <span className="tabular-nums">
              Subtotal: {formatReceiptRs(receipt.subtotal)}
            </span>
          </div>

          {receipt.discount > 0 && (
            <div className="mt-1 flex items-center justify-between text-[11px] font-bold">
              <span className="text-[10px] uppercase tracking-[0.1em] text-neutral-700">
                Discount
              </span>
              <span className="tabular-nums">-{formatReceiptRs(receipt.discount)}</span>
            </div>
          )}

          {/* Bold Inverted Grand Total Pill */}
          <div className="mt-2 flex items-center justify-between rounded-lg bg-black px-3 py-2 text-white">
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.18em]">
              Total
            </span>
            <span className="tabular-nums text-[17px] font-extrabold tracking-tight leading-none">
              {formatReceiptRs(receipt.total)}
            </span>
          </div>
        </div>

        {/* Framed Urdu Return / Exchange Policy Card */}
        {policyLines.length > 0 && (
          <div className="mt-3 rounded-lg border border-dashed border-black px-2.5 py-2 text-center text-black">
            <div
              dir="rtl"
              lang="ur"
              className="font-urdu border-b border-black/40 pb-1 text-[13px] font-bold"
            >
              ریٹرن / ایکسچینج پالیسی
            </div>
            <div className="mt-1.5 space-y-1">
              {policyLines.map((line, i) => (
                <p
                  key={i}
                  dir="rtl"
                  lang="ur"
                  className="font-urdu text-center text-black"
                  style={{ fontSize: isNarrow ? '10px' : '11px', lineHeight: 2.05 }}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Boutique Sign-Off Footer */}
        <div className="mt-3 text-center text-black">
          <div className="text-[10.5px] font-extrabold tracking-wide">
            Thank you for shopping with us!
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-700">
            <span className="h-px w-5 bg-black/60" />
            <span>{settings.shortName}</span>
            <span className="h-px w-5 bg-black/60" />
          </div>
        </div>
      </div>
    )
  },
)

ThermalReceipt.displayName = 'ThermalReceipt'
