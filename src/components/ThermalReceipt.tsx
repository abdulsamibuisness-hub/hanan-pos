import { forwardRef } from 'react'
import { formatAmountPlain, formatDateTime, formatRs } from '../lib/format'
import type { Receipt, ShopSettings } from '../types'

interface ThermalReceiptProps {
  receipt: Receipt
  settings: ShopSettings
  id?: string
  compact?: boolean
}

const PAPER_MAX_WIDTH: Record<number, string> = {
  58: '248px',
  72: '306px',
  80: '342px',
}

export const ThermalReceipt = forwardRef<HTMLDivElement, ThermalReceiptProps>(
  ({ receipt, settings, id, compact = false }, ref) => {
    const paperWidth = receipt.paperWidthMm || settings.paper.widthMm
    const marginMm = Number.isFinite(receipt.marginMm) ? receipt.marginMm : settings.paper.marginMm
    const paddingX = Math.max(8, Math.round(marginMm * 3.2))
    const dt = formatDateTime(receipt.createdAt)
    const logoSrc = settings.ditheredLogoUrl || settings.originalLogoUrl

    const isNarrow = paperWidth === 58
    const baseLogoSize = settings.logoSizePx || 160
    const logoSize = isNarrow ? Math.min(baseLogoSize, 148) : baseLogoSize

    return (
      <div
        ref={ref}
        id={id}
        className="thermal-paper mx-auto w-full select-text overflow-hidden rounded-t-sm text-black"
        style={{
          maxWidth: PAPER_MAX_WIDTH[paperWidth] ?? '306px',
          paddingLeft: `${paddingX}px`,
          paddingRight: `${paddingX}px`,
          paddingTop: compact ? '14px' : '18px',
          paddingBottom: compact ? '20px' : '24px',
          fontSize: isNarrow ? '10.5px' : '11.5px',
          lineHeight: 1.4,
        }}
      >
        {/* Header with Dithered Logo */}
        <div className="flex flex-col items-center text-center">
          {settings.showLogoOnReceipt && logoSrc && (
            <img
              src={logoSrc}
              alt={`${settings.shortName} logo`}
              className="thermal-dither mb-2 object-contain"
              style={{
                width: `${logoSize}px`,
                height: 'auto',
                maxHeight: `${logoSize}px`,
                filter: settings.ditheredLogoUrl ? undefined : 'grayscale(1) contrast(2.2)',
              }}
            />
          )}
          <div
            className="font-bold uppercase tracking-tight text-black"
            style={{ fontSize: isNarrow ? '12.5px' : '14.5px', lineHeight: 1.2 }}
          >
            {settings.shopName}
          </div>
          {settings.address && (
            <div className="mt-1 text-[10px] leading-snug text-black">{settings.address}</div>
          )}
          {settings.phone && (
            <div className="mt-0.5 text-[10px] font-semibold tracking-wide text-black">
              TEL: {settings.phone}
            </div>
          )}
        </div>

        <div className="thermal-rule my-2.5" />

        {/* Invoice Metadata */}
        <div className="space-y-0.5 text-[10px] text-black">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">INV: {receipt.invoiceNumber}</span>
            <span className="tabular-nums">{dt.date}</span>
          </div>
          {receipt.customerName?.trim() && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="font-bold uppercase tracking-tight">
                CUST: {receipt.customerName.trim()}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="truncate">SM: {receipt.salesman}</span>
            <span className="tabular-nums">{dt.time}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>PAY: {receipt.paymentMethod.toUpperCase()}</span>
            <span>{paperWidth}mm</span>
          </div>
        </div>

        <div className="thermal-rule-solid my-2" />

        {/* Table Header */}
        <div className="grid grid-cols-[1fr_28px_46px_54px] gap-1 text-[9.5px] font-bold uppercase tracking-wider text-black">
          <span>Item</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Rate</span>
          <span className="text-right">Amt</span>
        </div>

        <div className="thermal-rule my-1.5" />

        {/* Items */}
        {receipt.items.length === 0 ? (
          <div className="py-5 text-center text-[10.5px] text-neutral-500">
            No items added yet
          </div>
        ) : (
          <div className="space-y-2">
            {receipt.items.map((item) => {
              const amount = Math.round(item.price * item.qty)
              return (
                <div key={item.id} className="text-[10.5px] leading-tight text-black">
                  <div className="grid grid-cols-[1fr_28px_46px_54px] items-start gap-1">
                    <div className="break-words pr-1 font-medium">
                      {item.name}
                      {item.showWarranty && item.warranty?.trim() && (
                        <div className="mt-0.5 text-[8.5px] font-normal uppercase tracking-tight text-neutral-700">
                          W: {item.warranty.trim()}
                        </div>
                      )}
                    </div>
                    <span className="tabular-nums text-right">{item.qty}</span>
                    <span className="tabular-nums text-right">
                      {item.price > 0 ? formatAmountPlain(item.price) : '—'}
                    </span>
                    <span className="tabular-nums text-right font-semibold">
                      {amount > 0 ? formatAmountPlain(amount) : '—'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="thermal-rule my-2.5" />

        {/* Totals */}
        <div className="space-y-1 text-[11px] text-black">
          <div className="flex items-center justify-between">
            <span>Subtotal ({receipt.items.reduce((s, i) => s + i.qty, 0)} pcs)</span>
            <span className="tabular-nums font-medium">{formatRs(receipt.subtotal)}</span>
          </div>
          {receipt.discount > 0 && (
            <div className="flex items-center justify-between">
              <span>Discount</span>
              <span className="tabular-nums font-semibold">- {formatRs(receipt.discount)}</span>
            </div>
          )}
          <div className="thermal-rule-solid my-1.5" />
          <div className="flex items-center justify-between pt-0.5 text-[14px] font-extrabold tracking-tight">
            <span>GRAND TOTAL</span>
            <span className="tabular-nums">{formatRs(receipt.total)}</span>
          </div>
          <div className="thermal-rule-solid mt-1.5" />
        </div>

        {/* Urdu RTL Return / Exchange Policy Footer */}
        {settings.urduPolicy.trim() && (
          <div className="mt-3 pt-1 text-center">
            <p
              dir="rtl"
              lang="ur"
              className="font-urdu text-black"
              style={{
                fontSize: isNarrow ? '10.5px' : '11.5px',
                lineHeight: 2.15,
              }}
            >
              {settings.urduPolicy}
            </p>
          </div>
        )}

        <div className="thermal-rule my-2.5" />

        {/* Footer Tagline */}
        <div className="text-center text-[9px] uppercase tracking-widest text-black">
          <div className="font-bold">Thank You For Your Visit</div>
          <div className="mt-0.5 text-[8.5px] tracking-wider text-neutral-700">
            {settings.shortName} • POS
          </div>
        </div>
      </div>
    )
  },
)

ThermalReceipt.displayName = 'ThermalReceipt'
