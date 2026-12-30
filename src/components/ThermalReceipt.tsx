import { forwardRef } from 'react'
import { formatBalancedAddress } from '../lib/format'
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
    const paddingX = forPrint ? 6 : Math.max(10, Math.round(marginMm * 3))
    const logoSrc = settings.ditheredLogoUrl || settings.originalLogoUrl

    const isNarrow = paperWidth === 58
    const baseLogoSize = settings.logoSizePx || 290
    const logoSize = isNarrow ? Math.min(baseLogoSize, 240) : baseLogoSize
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
          paddingTop: forPrint ? '0px' : compact ? '10px' : '14px',
          paddingBottom: forPrint ? '10px' : compact ? '16px' : '20px',
          fontSize: isNarrow ? '11px' : '12px',
          lineHeight: 1.4,
        }}
      >
        {/* Full-Width Hero Centered Shop Logo */}
        <div className="flex flex-col items-center text-center">
          {settings.showLogoOnReceipt && logoSrc && (
            <img
              src={logoSrc}
              alt={`${settings.shortName} logo`}
              className="thermal-dither mb-1.5 block object-contain"
              style={{
                width: `${logoSize}px`,
                maxWidth: '98%',
                height: 'auto',
                filter: settings.ditheredLogoUrl ? undefined : 'grayscale(1) contrast(2.4)',
              }}
            />
          )}

          {/* Sleek Contact Pill with Flanking Hairlines */}
          {settings.phone && (
            <div className="flex w-full items-center gap-2">
              <span className="h-[1.5px] flex-1 bg-black" />
              <span className="whitespace-nowrap rounded-full border-[1.75px] border-black px-3 py-0.5 text-[12px] font-extrabold tracking-wide text-black">
                Ph: {settings.phone}
              </span>
              <span className="h-[1.5px] flex-1 bg-black" />
            </div>
          )}

          {/* Refined Address Strip */}
          {settings.address && (
            <div
              className="mt-2 w-full whitespace-pre-line rounded-lg border-[1.25px] border-black border-dashed px-1.5 py-1.5 text-center font-extrabold leading-snug text-black"
              style={{
                fontSize: paperWidth === 58 ? '8.5px' : paperWidth === 72 ? '11px' : '12px',
              }}
            >
              {formatBalancedAddress(settings.address)
                .split('\n')
                .map((line, i) => (
                  <div key={i} className={line.length <= 48 ? 'whitespace-nowrap' : undefined}>
                    {line}
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Boutique 2-Column Ticket Info Card */}
        <div className="mt-2.5 overflow-hidden rounded-lg border-[1.75px] border-black text-black">
          <div className="grid grid-cols-2 divide-x-[1.5px] divide-black">
            <div className="px-2.5 py-1.5">
              <div className="whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-black">
                Receipt #
              </div>
              <div className="tabular-nums text-[12px] font-extrabold leading-tight">
                {receipt.invoiceNumber}
              </div>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-black">
                Salesman
              </div>
              <div className="truncate text-[12px] font-extrabold leading-tight">
                {receipt.salesman}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[1.5fr_0.9fr] divide-x-[1.5px] divide-black border-t-[1.5px] border-black">
            <div className="px-2.5 py-1.5">
              <div className="whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-black">
                Date &amp; Time
              </div>
              <div className="tabular-nums whitespace-nowrap text-[10.5px] font-bold leading-tight">
                {formatReceiptDate(receipt.createdAt)}
              </div>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-black">
                Payment
              </div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider leading-tight">
                {receipt.note === 'Udhaar' ||
                ((receipt.remainingBalance ?? 0) > 0 &&
                  (receipt.paidAmount ?? receipt.advancePaid ?? 0) === 0)
                  ? 'CREDIT'
                  : receipt.paymentBreakdown &&
                      receipt.paymentBreakdown.some((p) => p.source === 'cash' && p.amount > 0) &&
                      receipt.paymentBreakdown.some((p) => p.source !== 'cash' && p.amount > 0)
                    ? 'SPLIT'
                    : receipt.paymentMethod === 'Transfer' && receipt.transferChannel
                      ? receipt.transferChannel === 'bank'
                        ? 'Meezan Bank'
                        : receipt.transferChannel === 'jazzcash'
                          ? 'JazzCash'
                          : 'EasyPaisa'
                      : receipt.paymentMethod}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t-[1.25px] border-dashed border-black px-2.5 py-1.5">
            <span className="shrink-0 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-[0.12em] text-black">
              Bill To
            </span>
            <span className="truncate text-right text-[11.5px] font-extrabold">
              {receipt.customerName?.trim() || 'Walk-in Customer'}
            </span>
          </div>
        </div>

        {/* Owner Approved Stamp */}
        {receipt.status === 'Approved' && (
          <div className="mt-2 rounded-md border-[1.5px] border-dashed border-black py-1 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-black">
            ★ Owner Approved ★
          </div>
        )}

        {/* Solid Black Header Bar — 3-col if any item has a price, clean single heading otherwise */}
        {(() => {
          const hasPricedItems = receipt.items.some((i) => i.price > 0)
          const showSubtotal = hasPricedItems && receipt.subtotal > 0 && (receipt.discount > 0 || receipt.subtotal !== receipt.total)
          const showTotalBar = receipt.total > 0 || hasPricedItems

          return (
            <>
              {hasPricedItems ? (
                <div className="mt-2.5 grid grid-cols-[1fr_64px_86px] items-center rounded-md bg-black px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                  <span className="whitespace-nowrap text-left">Item</span>
                  <span className="whitespace-nowrap text-center">Qty</span>
                  <span className="whitespace-nowrap text-right">Amount</span>
                </div>
              ) : (
                <div className="mt-2.5 flex items-center justify-between rounded-md bg-black px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                  <span className="whitespace-nowrap">Item List</span>
                  <span className="whitespace-nowrap">{receipt.items.length} Items</span>
                </div>
              )}

              {/* Numbered Line Items — hide all price/Rs/0x1 text when item.price <= 0 */}
              {receipt.items.length === 0 ? (
                <div className="py-5 text-center text-[11px] font-medium text-neutral-500">
                  No items added yet
                </div>
              ) : (
                <div className="divide-y divide-dashed divide-black/60 px-0.5 py-0.5">
                  {receipt.items.map((item, idx) => {
                    const hasPrice = item.price > 0
                    const amount = item.price * item.qty
                    const itemNo = String(idx + 1).padStart(2, '0')
                    return (
                      <div key={item.id} className="py-2 text-black">
                        {/* Line 1: Bold Large Item Name */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-start gap-1.5">
                            <span className="tabular-nums mt-[2px] shrink-0 text-[10.5px] font-extrabold text-black">
                              {itemNo}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`break-words font-extrabold leading-snug text-black ${
                                  isNarrow ? 'text-[14px]' : 'text-[15.5px]'
                                }`}
                              >
                                {item.name}
                              </div>
                              {item.showWarranty && item.warranty?.trim() && (
                                <div className="mt-1 inline-block whitespace-nowrap rounded border border-black px-1.5 py-px text-[9.5px] font-bold leading-tight text-black">
                                  Warranty: {item.warranty.trim()}
                                </div>
                              )}
                            </div>
                          </div>
                          {!hasPrice && (
                            <span className="shrink-0 whitespace-nowrap rounded border-[1.25px] border-black px-2 py-0.5 text-[11px] font-extrabold leading-tight text-black">
                              QTY {item.qty}
                            </span>
                          )}
                        </div>

                        {/* Line 2: ONLY shown when item has a price (> 0) */}
                        {hasPrice && (
                          <div className="tabular-nums mt-1.5 grid grid-cols-[1fr_64px_86px] items-center pl-4">
                            <span className="text-left text-[12px] font-bold text-black">
                              {formatReceiptRs(item.price)}
                            </span>
                            <span className="flex justify-center">
                              <span className="whitespace-nowrap rounded border-[1.25px] border-black px-2 py-px text-[11px] font-extrabold leading-tight text-black">
                                QTY {item.qty}
                              </span>
                            </span>
                            <span className="text-right text-[13.5px] font-extrabold text-black">
                              {formatReceiptRs(amount)}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Totals Section */}
              <div className="mt-1 border-t-[1.75px] border-black pt-2 text-black">
                <div className="flex items-center justify-between text-[11.5px] font-extrabold">
                  <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.08em]">
                    Items: {receipt.items.length} ({totalQty} qty)
                  </span>
                  {showSubtotal && (
                    <span className="tabular-nums whitespace-nowrap">
                      Subtotal: {formatReceiptRs(receipt.subtotal)}
                    </span>
                  )}
                </div>

                {receipt.discount > 0 && hasPricedItems && (
                  <div className="mt-1 flex items-center justify-between text-[11.5px] font-extrabold">
                    <span className="text-[10px] uppercase tracking-[0.08em]">Discount</span>
                    <span className="tabular-nums">-{formatReceiptRs(receipt.discount)}</span>
                  </div>
                )}

                {showTotalBar && (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-black px-3 py-2 text-white">
                    <span className="whitespace-nowrap text-[11px] font-extrabold uppercase tracking-[0.16em]">
                      Total
                    </span>
                    <span className="tabular-nums whitespace-nowrap text-[18px] font-extrabold tracking-tight leading-none">
                      {formatReceiptRs(receipt.total)}
                    </span>
                  </div>
                )}

                {/* Scrap Exchange / Purane Bartan Deduction */}
                {(receipt.scrapCredit ?? 0) > 0 && (
                  <div className="mt-2 space-y-1 overflow-hidden rounded-lg border-[1.5px] border-dashed border-black px-2.5 py-1.5 text-[11px] font-extrabold">
                    <div className="border-b border-dashed border-black/50 pb-0.5 text-[9.5px] uppercase tracking-[0.1em]">
                      Less: Scrap / Purane Bartan
                    </div>
                    {(receipt.scrapItems || []).map((sc) => (
                      <div key={sc.id} className="flex items-start justify-between gap-2 text-[10.5px]">
                        <span className="min-w-0 break-words">
                          {sc.categoryName} ({sc.weightKg} kg)
                        </span>
                        <span className="tabular-nums shrink-0 whitespace-nowrap">-{formatReceiptRs(sc.amount)}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between border-t border-dashed border-black/60 pt-1 text-[12px]">
                      <span className="text-[10px] uppercase tracking-[0.06em]">
                        {(receipt.cashRefundToCustomer ?? 0) > 0 ? 'Cash Wapis' : 'Net Payable'}
                      </span>
                      <span className="tabular-nums">
                        {(receipt.cashRefundToCustomer ?? 0) > 0
                          ? formatReceiptRs(receipt.cashRefundToCustomer ?? 0)
                          : formatReceiptRs(Math.max(0, receipt.total - (receipt.scrapCredit ?? 0)))}
                      </span>
                    </div>
                  </div>
                )}

                {/* Advance / Udhaar / Baqi Box */}
                {((typeof receipt.advancePaid === 'number' && receipt.advancePaid > 0) ||
                  (receipt.remainingBalance ?? 0) > 0 ||
                  receipt.balanceSettledAt ||
                  (receipt.paymentBreakdown && receipt.paymentBreakdown.length > 0)) && (
                  <div className="mt-2 space-y-1 overflow-hidden rounded-lg border-[1.5px] border-dashed border-black px-2.5 py-1.5 text-[11px] font-extrabold">
                    {receipt.paymentBreakdown && receipt.paymentBreakdown.length > 0 ? (
                      receipt.paymentBreakdown.map((p) => (
                        <div key={p.id} className="flex items-start justify-between gap-2">
                          <span className="min-w-0 break-words text-[10px] uppercase tracking-[0.06em]">
                            {p.source === 'cash'
                              ? 'Cash Received'
                              : p.source === 'bank'
                                ? 'Meezan Bank'
                                : p.source === 'jazzcash'
                                  ? 'JazzCash'
                                  : 'EasyPaisa'}
                            {p.trxId ? ` (${p.trxId})` : ''}
                          </span>
                          <span className="tabular-nums shrink-0">{formatReceiptRs(p.amount)}</span>
                        </div>
                      ))
                    ) : (receipt.advancePaid ?? 0) > 0 ? (
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-[0.08em]">
                          Advance Paid (Biyana)
                        </span>
                        <span className="tabular-nums">{formatReceiptRs(receipt.advancePaid || 0)}</span>
                      </div>
                    ) : null}
                    {(receipt.remainingBalance ?? 0) > 0 ? (
                      <div
                        className={`flex items-center justify-between text-[13px] ${
                          (receipt.advancePaid ?? 0) > 0 || (receipt.paymentBreakdown?.length ?? 0) > 0
                            ? 'border-t border-dashed border-black/60 pt-1'
                            : ''
                        }`}
                      >
                        <span className="text-[10px] uppercase tracking-[0.08em]">
                          Credit / Baqi Due
                        </span>
                        <span className="tabular-nums">
                          {formatReceiptRs(receipt.remainingBalance ?? 0)}
                        </span>
                      </div>
                    ) : receipt.balanceSettledAt ? (
                      <div className="border-t border-dashed border-black/60 pt-1 text-center text-[10px] uppercase tracking-[0.12em]">
                        ★ Balance Settled ({receipt.balanceSettledMethod || 'Cash'}) ★
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </>
          )
        })()}

        {/* Framed Urdu Return / Exchange Policy Card — generous Nastaliq clearance */}
        {policyLines.length > 0 && (
          <div className="mt-2.5 overflow-hidden rounded-lg border-[1.25px] border-dashed border-black px-3.5 py-2.5 text-center text-black">
            <div
              dir="rtl"
              lang="ur"
              className="font-urdu max-w-full break-words px-1 text-[13px] font-bold leading-[2.15]"
            >
              ریٹرن / ایکسچینج پالیسی
            </div>
            <div className="mx-auto my-1.5 h-[1px] w-24 bg-black" />
            <div className="space-y-1">
              {policyLines.map((line, i) => (
                <p
                  key={i}
                  dir="rtl"
                  lang="ur"
                  className="font-urdu max-w-full break-words px-1 text-center font-bold text-black"
                  style={{ fontSize: isNarrow ? '10px' : '11px', lineHeight: 2.25 }}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Boutique Sign-Off Footer */}
        <div className="mt-2.5 text-center text-black">
          <div className="text-[11px] font-extrabold tracking-wide">
            Thank you for shopping with us!
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 text-[9px] font-extrabold uppercase tracking-[0.18em] text-black">
            <span className="h-[1px] w-5 bg-black" />
            <span>{settings.shortName}</span>
            <span className="h-[1px] w-5 bg-black" />
          </div>
        </div>
      </div>
    )
  },
)

ThermalReceipt.displayName = 'ThermalReceipt'
