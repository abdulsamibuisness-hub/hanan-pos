import { formatBalancedAddress } from './format'
import type { Receipt, ShopSettings } from '../types'

function escHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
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

/**
 * Plays a gentle two-tone chime alert when a new staff bill arrives for Owner approval.
 */
export function playApprovalChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const notes = [660, 880]
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.14)
      gain.gain.setValueAtTime(0.001, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.28)
    })
  } catch {
    // Ignore audio restrictions before first gesture
  }
}

/**
 * Prints the stylish boutique monochrome thermal receipt (full-width logo + ticket card +
 * 3-column ITEM | QTY | AMOUNT + big item names + bold TOTAL + Urdu policy) from the Owner's computer.
 */
export function printReceiptFromComputer(receipt: Receipt, settings: ShopSettings): void {
  const widthMm = receipt.paperWidthMm || settings.paper.widthMm || 72
  const marginMm = Number.isFinite(receipt.marginMm) ? receipt.marginMm : settings.paper.marginMm
  const logoSrc = settings.ditheredLogoUrl || settings.originalLogoUrl
  const logoSizePx = Math.min(widthMm === 58 ? 240 : 320, settings.logoSizePx || 290)
  const totalQty = receipt.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
  const policyLines = settings.urduPolicy
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const hasPricedItems = receipt.items.some((i) => i.price > 0)
  const showSubtotal =
    hasPricedItems && receipt.subtotal > 0 && (receipt.discount > 0 || receipt.subtotal !== receipt.total)
  const showTotalBar = receipt.total > 0 || hasPricedItems

  const itemsHtml = receipt.items
    .map((item, idx) => {
      const hasPrice = item.price > 0
      const amount = item.price * item.qty
      const itemNo = String(idx + 1).padStart(2, '0')
      const warrantyHtml =
        item.showWarranty && item.warranty?.trim()
          ? `<div style="display:inline-block;margin-top:3px;border:1px solid #000;border-radius:3px;padding:0 5px;font-size:9px;font-weight:700;white-space:nowrap;">Warranty: ${escHtml(item.warranty.trim())}</div>`
          : ''
      const qtyPillRight = !hasPrice
        ? `<span style="flex-shrink:0;border:1.25px solid #000;border-radius:4px;padding:1px 6px;font-size:10px;font-weight:800;white-space:nowrap;">QTY ${item.qty}</span>`
        : ''
      const priceRowHtml = hasPrice
        ? `<div style="display:grid;grid-template-columns:1fr 62px 82px;align-items:center;margin-top:4px;padding-left:16px;">
             <span style="font-size:11.5px;font-weight:700;text-align:left;">${formatReceiptRs(item.price)}</span>
             <span style="text-align:center;"><span style="display:inline-block;border:1.25px solid #000;border-radius:4px;padding:1px 6px;font-size:10px;font-weight:800;white-space:nowrap;">QTY ${item.qty}</span></span>
             <span style="font-size:13px;font-weight:800;text-align:right;">${formatReceiptRs(amount)}</span>
           </div>`
        : ''
      return `
        <div style="padding:7px 0;border-bottom:1px dashed #333;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
            <div style="display:flex;align-items:flex-start;gap:5px;flex:1;min-width:0;">
              <span style="font-size:10px;font-weight:800;margin-top:2px;flex-shrink:0;">${itemNo}</span>
              <div style="flex:1;min-width:0;">
                <div style="font-weight:800;font-size:${widthMm === 58 ? '13.5px' : '15px'};word-break:break-word;line-height:1.25;">${escHtml(item.name)}</div>
                ${warrantyHtml}
              </div>
            </div>
            ${qtyPillRight}
          </div>
          ${priceRowHtml}
        </div>`
    })
    .join('')

  const policyHtml = policyLines
    .map(
      (line) =>
        `<p style="margin:3px 0;padding:0 4px;font-size:${widthMm === 58 ? '9.5px' : '10.5px'};font-weight:700;line-height:2.25;overflow-wrap:break-word;word-break:break-word;">${escHtml(line)}</p>`,
    )
    .join('')

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escHtml(receipt.invoiceNumber)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800&family=Noto+Nastaliq+Urdu:wght@400;700&display=swap" rel="stylesheet" />
<style>
  @page { size: ${widthMm}mm auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    margin: 0;
    padding: 0 ${Math.max(1, marginMm)}mm 5mm;
    width: ${widthMm}mm;
    font-family: "Inter", system-ui, sans-serif;
    color: #000;
    background: #fff;
    line-height: 1.38;
  }
  .center { text-align: center; }
  .phone-row { display: flex; align-items: center; gap: 6px; margin-top: 5px; }
  .phone-line { flex: 1; height: 1.5px; background: #000; }
  .phone-pill {
    border: 1.75px solid #000;
    border-radius: 999px;
    padding: 1px 10px;
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }
  .addr-box {
    border: 1.25px dashed #000;
    border-radius: 6px;
    padding: 5px 4px;
    font-weight: 800;
    font-size: ${widthMm === 58 ? '8.2px' : widthMm === 72 ? '10.2px' : '10.8px'};
    line-height: 1.32;
    text-align: center;
    white-space: pre-line;
    margin-top: 6px;
  }
  .ticket {
    margin-top: 8px;
    border: 1.75px solid #000;
    border-radius: 7px;
    overflow: hidden;
  }
  .t-grid-2 { display: grid; grid-template-columns: 1fr 1fr; }
  .t-grid-date { display: grid; grid-template-columns: 1.5fr 0.9fr; border-top: 1.5px solid #000; }
  .t-cell { padding: 4px 7px; }
  .t-cell + .t-cell { border-left: 1.5px solid #000; }
  .t-label { font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; white-space: nowrap; }
  .t-val { font-size: 11px; font-weight: 800; line-height: 1.25; }
  .t-billto {
    border-top: 1.25px dashed #000;
    padding: 4px 7px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
  }
  .inv-bar {
    margin-top: 8px;
    background: #000;
    color: #fff;
    border-radius: 5px;
    padding: 5px 8px;
    display: grid;
    grid-template-columns: 1fr 62px 82px;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.11em;
    white-space: nowrap;
  }
  .total-bar {
    margin-top: 6px;
    background: #000;
    color: #fff;
    border-radius: 7px;
    padding: 7px 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .policy-card {
    margin-top: 8px;
    border: 1.25px dashed #000;
    border-radius: 7px;
    padding: 8px 12px;
    overflow: hidden;
    box-sizing: border-box;
    font-family: "Noto Nastaliq Urdu", Tahoma, sans-serif;
    direction: rtl;
    text-align: center;
  }
  .policy-sep { width: 80px; height: 1px; background: #000; margin: 5px auto 6px; }
  .footer { margin-top: 8px; text-align: center; }
</style>
</head>
<body>
  <div class="center">
    ${
      settings.showLogoOnReceipt && logoSrc
        ? `<img src="${escHtml(logoSrc)}" alt="logo" style="width:${logoSizePx}px;max-width:98%;height:auto;image-rendering:pixelated;margin:0 auto 4px;display:block;" />`
        : ''
    }
    ${
      settings.phone
        ? `<div class="phone-row"><span class="phone-line"></span><span class="phone-pill">Ph: ${escHtml(settings.phone)}</span><span class="phone-line"></span></div>`
        : ''
    }
    ${settings.address ? `<div class="addr-box">${escHtml(formatBalancedAddress(settings.address))}</div>` : ''}
  </div>

  <div class="ticket">
    <div class="t-grid-2">
      <div class="t-cell">
        <div class="t-label">Receipt #</div>
        <div class="t-val">${escHtml(receipt.invoiceNumber)}</div>
      </div>
      <div class="t-cell">
        <div class="t-label">Salesman</div>
        <div class="t-val">${escHtml(receipt.salesman)}</div>
      </div>
    </div>
    <div class="t-grid-date">
      <div class="t-cell">
        <div class="t-label">Date &amp; Time</div>
        <div class="t-val" style="font-size:10px;font-weight:700;white-space:nowrap;">${escHtml(formatReceiptDate(receipt.createdAt))}</div>
      </div>
      <div class="t-cell">
        <div class="t-label">Payment</div>
        <div class="t-val" style="font-size:10.5px;text-transform:uppercase;letter-spacing:0.06em;">${escHtml(
          receipt.note === 'Udhaar' ||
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
                : receipt.paymentMethod,
        )}</div>
      </div>
    </div>
    <div class="t-billto">
      <span class="t-label">Bill To</span>
      <span style="font-size:11px;font-weight:800;text-align:right;">${escHtml(receipt.customerName?.trim() || 'Walk-in Customer')}</span>
    </div>
  </div>

  ${
    receipt.status === 'Approved'
      ? `<div class="center" style="margin-top:6px;border:1.5px dashed #000;border-radius:5px;padding:2px 0;font-size:9.5px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;">★ Owner Approved ★</div>`
      : ''
  }

  ${
    hasPricedItems
      ? `<div class="inv-bar">
           <span style="text-align:left;">Item</span>
           <span style="text-align:center;">Qty</span>
           <span style="text-align:right;">Amount</span>
         </div>`
      : `<div style="margin-top:8px;background:#000;color:#fff;border-radius:5px;padding:5px 8px;display:flex;justify-content:space-between;font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.11em;white-space:nowrap;">
           <span>Item List</span>
           <span>${receipt.items.length} Items</span>
         </div>`
  }

  <div style="padding:0 1px;">${itemsHtml}</div>

  <div style="margin-top:4px;border-top:1.75px solid #000;padding-top:6px;">
    <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;">
      <span style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.08em;white-space:nowrap;">Items: ${receipt.items.length} (${totalQty} qty)</span>
      ${showSubtotal ? `<span style="white-space:nowrap;">Subtotal: ${formatReceiptRs(receipt.subtotal)}</span>` : ''}
    </div>
    ${
      receipt.discount > 0 && hasPricedItems
        ? `<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-top:2px;">
             <span style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.08em;">Discount</span>
             <span>-${formatReceiptRs(receipt.discount)}</span>
           </div>`
        : ''
    }
    ${
      showTotalBar
        ? `<div class="total-bar">
             <span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.16em;">Total</span>
             <span style="font-size:17px;font-weight:800;line-height:1;">${formatReceiptRs(receipt.total)}</span>
           </div>`
        : ''
    }
    ${
      (receipt.scrapCredit ?? 0) > 0
        ? `<div style="margin-top:6px;border:1.5px dashed #000;border-radius:6px;padding:5px 8px;font-size:10.5px;font-weight:800;overflow:hidden;box-sizing:border-box;">
             <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.1em;border-bottom:1px dashed #333;padding-bottom:2px;margin-bottom:3px;">Less: Scrap / Purane Bartan</div>
             ${(receipt.scrapItems || [])
               .map(
                 (sc) =>
                   `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                      <span style="min-width:0;overflow-wrap:break-word;word-break:break-word;">${escHtml(sc.categoryName)} (${sc.weightKg} kg @ ${formatReceiptRs(sc.ratePerKg)})</span>
                      <span style="flex-shrink:0;white-space:nowrap;">-${formatReceiptRs(sc.amount)}</span>
                    </div>`,
               )
               .join('')}
             <div style="display:flex;justify-content:space-between;border-top:1px dashed #333;margin-top:3px;padding-top:3px;font-size:11.5px;">
               <span style="font-size:9.5px;text-transform:uppercase;">${(receipt.cashRefundToCustomer ?? 0) > 0 ? 'Cash Wapis' : 'Net Payable'}</span>
               <span>${formatReceiptRs(
                 (receipt.cashRefundToCustomer ?? 0) > 0
                   ? receipt.cashRefundToCustomer ?? 0
                   : Math.max(0, receipt.total - (receipt.scrapCredit ?? 0)),
               )}</span>
             </div>
           </div>`
        : ''
    }
    ${
      (typeof receipt.advancePaid === 'number' && receipt.advancePaid > 0) ||
      (receipt.remainingBalance ?? 0) > 0 ||
      Boolean(receipt.balanceSettledAt) ||
      Boolean(receipt.paymentBreakdown && receipt.paymentBreakdown.length > 0)
        ? `<div style="margin-top:6px;border:1.5px dashed #000;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:800;overflow:hidden;box-sizing:border-box;">
             ${
               receipt.paymentBreakdown && receipt.paymentBreakdown.length > 0
                 ? receipt.paymentBreakdown
                     .map((p) => {
                       const label =
                         p.source === 'cash'
                           ? 'Cash Received'
                           : p.source === 'bank'
                             ? 'Meezan Bank'
                             : p.source === 'jazzcash'
                               ? 'JazzCash'
                               : 'EasyPaisa'
                       const trx = p.trxId ? ` (${p.trxId})` : ''
                       return `<div style="display:flex;justify-content:space-between;gap:6px;">
                                 <span style="font-size:9.5px;text-transform:uppercase;">${escHtml(label + trx)}</span>
                                 <span>${formatReceiptRs(p.amount)}</span>
                               </div>`
                     })
                     .join('')
                 : (receipt.advancePaid ?? 0) > 0
                   ? `<div style="display:flex;justify-content:space-between;">
                        <span style="font-size:9.5px;text-transform:uppercase;">Advance Paid (Biyana)</span>
                        <span>${formatReceiptRs(receipt.advancePaid || 0)}</span>
                      </div>`
                   : ''
             }
             ${
               (receipt.remainingBalance ?? 0) > 0
                 ? `<div style="display:flex;justify-content:space-between;${(receipt.advancePaid ?? 0) > 0 || (receipt.paymentBreakdown?.length ?? 0) > 0 ? 'border-top:1px dashed #333;margin-top:3px;padding-top:3px;' : ''}font-size:12.5px;">
                      <span style="font-size:9.5px;text-transform:uppercase;">Credit / Baqi Due</span>
                      <span>${formatReceiptRs(receipt.remainingBalance ?? 0)}</span>
                    </div>`
                 : receipt.balanceSettledAt
                   ? `<div style="border-top:1px dashed #333;margin-top:3px;padding-top:3px;text-align:center;font-size:9.5px;text-transform:uppercase;letter-spacing:0.1em;">★ Balance Settled (${escHtml(receipt.balanceSettledMethod || 'Cash')}) ★</div>`
                   : ''
             }
           </div>`
        : ''
    }
  </div>

  ${
    policyLines.length > 0
      ? `<div class="policy-card" dir="rtl" lang="ur">
           <div style="font-weight:700;font-size:12.5px;line-height:2.2;padding:0 4px;overflow-wrap:break-word;">ریٹرن / ایکسچینج پالیسی</div>
           <div class="policy-sep"></div>
           ${policyHtml}
         </div>`
      : ''
  }

  <div class="footer">
    <div style="font-size:10.5px;font-weight:800;">Thank you for shopping with us!</div>
    <div style="margin-top:3px;font-size:8.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.18em;">— ${escHtml(settings.shortName)} —</div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument || iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  const trigger = () => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      window.setTimeout(() => iframe.remove(), 15000)
    }
  }

  const waitAndPrint = async () => {
    const imgs = Array.from(doc.querySelectorAll('img'))
    await Promise.race([
      Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.addEventListener('load', () => res(), { once: true })
                img.addEventListener('error', () => res(), { once: true })
              }),
        ),
      ),
      new Promise<void>((res) => window.setTimeout(res, 1500)),
    ])
    if ('fonts' in doc) {
      await Promise.race([
        doc.fonts.ready.catch(() => {}),
        new Promise<void>((res) => window.setTimeout(res, 1000)),
      ])
    }
    window.setTimeout(trigger, 120)
  }

  void waitAndPrint()
}

export function printHtmlSlip(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument || iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }
  doc.open()
  doc.write(html)
  doc.close()
  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      window.setTimeout(() => iframe.remove(), 12000)
    }
  }, 150)
}

