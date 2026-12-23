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
 * Prints the stylish boutique monochrome thermal receipt (large logo + ticket card +
 * inverted black header/total + framed Urdu policy) from the Owner's computer browser.
 */
export function printReceiptFromComputer(receipt: Receipt, settings: ShopSettings): void {
  const widthMm = receipt.paperWidthMm || settings.paper.widthMm || 72
  const marginMm = Number.isFinite(receipt.marginMm) ? receipt.marginMm : settings.paper.marginMm
  const logoSrc = settings.ditheredLogoUrl || settings.originalLogoUrl
  const logoSizePx = Math.min(widthMm === 58 ? 185 : 230, Math.max(settings.logoSizePx || 215, 180))
  const totalQty = receipt.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
  const policyLines = settings.urduPolicy
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const itemsHtml = receipt.items
    .map((item, idx) => {
      const amount = item.price * item.qty
      const itemNo = String(idx + 1).padStart(2, '0')
      const warrantyHtml =
        item.showWarranty && item.warranty?.trim()
          ? `<div style="display:inline-block;margin-top:2px;border:1px solid #000;border-radius:3px;padding:0 5px;font-size:8.5px;font-weight:700;">Warranty: ${escHtml(item.warranty.trim())}</div>`
          : ''
      return `
        <div style="padding:6px 0;border-bottom:1px dashed #666;">
          <div style="display:flex;align-items:flex-start;gap:5px;">
            <span style="font-size:9px;font-weight:700;color:#444;margin-top:1px;flex-shrink:0;">${itemNo}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;font-size:${widthMm === 58 ? '11px' : '12px'};word-break:break-word;line-height:1.25;">${escHtml(item.name)}</div>
              ${warrantyHtml}
              <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:${widthMm === 58 ? '10px' : '11px'};margin-top:2px;">
                <span style="font-weight:600;color:#222;">${formatReceiptRs(item.price)} &times; ${item.qty}</span>
                <span style="font-weight:800;color:#000;">${formatReceiptRs(amount)}</span>
              </div>
            </div>
          </div>
        </div>`
    })
    .join('')

  const policyHtml = policyLines
    .map(
      (line) =>
        `<p style="margin:3px 0;font-size:${widthMm === 58 ? '9.5px' : '10.5px'};line-height:2.05;">${escHtml(line)}</p>`,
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
    padding: 4mm ${Math.max(1, marginMm)}mm 6mm;
    width: ${widthMm}mm;
    font-family: "Inter", system-ui, sans-serif;
    color: #000;
    background: #fff;
    line-height: 1.38;
  }
  .center { text-align: center; }
  .phone-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
  }
  .phone-line { flex: 1; height: 1px; background: #000; }
  .phone-pill {
    border: 1.5px solid #000;
    border-radius: 999px;
    padding: 1px 10px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }
  .addr-box {
    border: 1px dashed #000;
    border-radius: 6px;
    padding: 5px 7px;
    font-weight: 700;
    font-size: ${widthMm === 58 ? '9.5px' : '10.5px'};
    line-height: 1.35;
    text-align: center;
    margin-top: 6px;
  }
  .ticket {
    margin-top: 9px;
    border: 1.5px solid #000;
    border-radius: 7px;
    overflow: hidden;
  }
  .t-grid-2 { display: grid; grid-template-columns: 1fr 1fr; }
  .t-grid-date { display: grid; grid-template-columns: 1.45fr 0.9fr; border-top: 1px solid #000; }
  .t-cell { padding: 4px 7px; }
  .t-cell + .t-cell { border-left: 1px solid #000; }
  .t-label { font-size: 7.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.13em; color: #333; }
  .t-val { font-size: 11px; font-weight: 800; line-height: 1.25; }
  .t-billto {
    border-top: 1px dashed #000;
    padding: 4px 7px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
  }
  .inv-bar {
    margin-top: 9px;
    background: #000;
    color: #fff;
    border-radius: 5px;
    padding: 4px 8px;
    display: flex;
    justify-content: space-between;
    font-size: 8.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.15em;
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
    margin-top: 9px;
    border: 1px dashed #000;
    border-radius: 7px;
    padding: 6px 8px;
    font-family: "Noto Nastaliq Urdu", Tahoma, sans-serif;
    direction: rtl;
    text-align: center;
  }
  .footer {
    margin-top: 9px;
    text-align: center;
  }
</style>
</head>
<body>
  <div class="center">
    ${
      settings.showLogoOnReceipt && logoSrc
        ? `<img src="${logoSrc}" alt="logo" style="width:${logoSizePx}px;max-width:94%;height:auto;image-rendering:pixelated;margin:0 auto;display:block;" />`
        : ''
    }
    ${
      settings.phone
        ? `<div class="phone-row"><span class="phone-line"></span><span class="phone-pill">Ph: ${escHtml(settings.phone)}</span><span class="phone-line"></span></div>`
        : ''
    }
    ${settings.address ? `<div class="addr-box">${escHtml(settings.address)}</div>` : ''}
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
        <div class="t-val" style="font-size:9.5px;font-weight:700;">${escHtml(formatReceiptDate(receipt.createdAt))}</div>
      </div>
      <div class="t-cell">
        <div class="t-label">Payment</div>
        <div class="t-val" style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;">${escHtml(receipt.paymentMethod)}</div>
      </div>
    </div>
    <div class="t-billto">
      <span class="t-label">Bill To</span>
      <span style="font-size:10.5px;font-weight:800;text-align:right;">${escHtml(receipt.customerName?.trim() || 'Walk-in Customer')}</span>
    </div>
  </div>

  ${
    receipt.status === 'Approved'
      ? `<div class="center" style="margin-top:6px;border:1.5px dashed #000;border-radius:5px;padding:2px 0;font-size:9px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;">★ Owner Approved ★</div>`
      : ''
  }

  <div class="inv-bar">
    <span>Item Details</span>
    <span>Amount</span>
  </div>

  <div style="padding:0 1px;">${itemsHtml}</div>

  <div style="margin-top:4px;border-top:1.5px solid #000;padding-top:6px;">
    <div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;">
      <span style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.08em;color:#333;">Items: ${receipt.items.length} (${totalQty} qty)</span>
      <span>Subtotal: ${formatReceiptRs(receipt.subtotal)}</span>
    </div>
    ${
      receipt.discount > 0
        ? `<div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;margin-top:2px;">
             <span style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.08em;color:#333;">Discount</span>
             <span>-${formatReceiptRs(receipt.discount)}</span>
           </div>`
        : ''
    }
    <div class="total-bar">
      <span style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.16em;">Total</span>
      <span style="font-size:16px;font-weight:800;line-height:1;">${formatReceiptRs(receipt.total)}</span>
    </div>
  </div>

  ${
    policyLines.length > 0
      ? `<div class="policy-card" dir="rtl" lang="ur">
           <div style="font-weight:700;font-size:12.5px;border-bottom:1px solid #666;padding-bottom:3px;margin-bottom:4px;">ریٹرن / ایکسچینج پالیسی</div>
           ${policyHtml}
         </div>`
      : ''
  }

  <div class="footer">
    <div style="font-size:10px;font-weight:800;letter-spacing:0.02em;">Thank you for shopping with us!</div>
    <div style="margin-top:3px;font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.18em;color:#333;">— ${escHtml(settings.shortName)} —</div>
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
      window.setTimeout(() => iframe.remove(), 2500)
    }
  }

  window.setTimeout(trigger, 350)
}
