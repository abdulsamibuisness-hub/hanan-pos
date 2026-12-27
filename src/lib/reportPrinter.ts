import { formatDateTime } from './format'
import { triggerFileDownload } from './modulesStore'
import type { ShopSettings } from '../types'

export interface ReportKpiBox {
  label: string
  value: string
  tone?: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate' | 'teal'
}

export interface ReportColumn {
  label: string
  align?: 'left' | 'center' | 'right'
}

export interface ReportPrintPayload {
  title: string
  subtitle?: string
  dateRangeLabel: string
  kpis: ReportKpiBox[]
  columns: ReportColumn[]
  rows: (string | number)[][]
  totalsRow?: (string | number)[]
  thermalLines?: { label: string; value: string; bold?: boolean }[]
  footerNote?: string
}

function esc(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function openPrintDoc(html: string): boolean {
  const win = window.open('', '_blank', 'width=960,height=720')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}

export function printReportA4(payload: ReportPrintPayload, settings: ShopSettings): boolean {
  const printedAt = formatDateTime(Date.now()).full
  const toneStyles: Record<string, string> = {
    emerald: 'background:#ecfdf5;border-color:#6ee7b7;color:#065f46;',
    teal: 'background:#f0fdfa;border-color:#5eead4;color:#115e59;',
    blue: 'background:#eff6ff;border-color:#93c5fd;color:#1e40af;',
    amber: 'background:#fffbeb;border-color:#fcd34d;color:#92400e;',
    rose: 'background:#fff1f2;border-color:#fda4af;color:#9f1239;',
    slate: 'background:#f8fafc;border-color:#cbd5e1;color:#0f172a;',
  }

  const kpiHtml = payload.kpis
    .map(
      (k) => `
      <div class="kpi" style="${toneStyles[k.tone || 'slate']}">
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-val">${esc(k.value)}</div>
      </div>`,
    )
    .join('')

  const theadHtml = payload.columns
    .map((c) => `<th style="text-align:${c.align || 'left'};">${esc(c.label)}</th>`)
    .join('')

  const bodyHtml = payload.rows.length
    ? payload.rows
        .map(
          (r) =>
            `<tr>${r
              .map(
                (cell, i) =>
                  `<td style="text-align:${payload.columns[i]?.align || 'left'};">${esc(cell)}</td>`,
              )
              .join('')}</tr>`,
        )
        .join('')
    : `<tr><td colspan="${payload.columns.length}" style="text-align:center;padding:18px;color:#64748b;">No records found for this filter.</td></tr>`

  const tfootHtml = payload.totalsRow
    ? `<tfoot><tr>${payload.totalsRow
        .map(
          (cell, i) =>
            `<td style="text-align:${payload.columns[i]?.align || 'left'};">${esc(cell)}</td>`,
        )
        .join('')}</tr></tfoot>`
    : ''

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(payload.title)} — ${esc(settings.shortName || settings.shopName)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    color: #0f172a;
    background: #f1f5f9;
  }
  .sheet {
    max-width: 210mm;
    margin: 14px auto;
    background: #ffffff;
    padding: 18px 20px;
    border-radius: 10px;
    box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    border-bottom: 2.5px solid #146356;
    padding-bottom: 12px;
    margin-bottom: 14px;
  }
  .shop-name { font-size: 19px; font-weight: 900; color: #146356; margin: 0; }
  .shop-meta { font-size: 11px; color: #475569; margin-top: 3px; }
  .report-box { text-align: right; }
  .report-title { font-size: 16px; font-weight: 900; color: #0f172a; margin: 0; }
  .report-sub { font-size: 11px; color: #475569; margin-top: 2px; }
  .report-range {
    display: inline-block;
    margin-top: 5px;
    padding: 3px 9px;
    border-radius: 6px;
    background: #e2efea;
    color: #146356;
    font-size: 11px;
    font-weight: 800;
  }
  .kpis {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
    gap: 9px;
    margin-bottom: 14px;
  }
  .kpi {
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    padding: 9px 11px;
  }
  .kpi-label {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }
  .kpi-val {
    margin-top: 3px;
    font-size: 15px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  thead { display: table-header-group; }
  th {
    background: #146356;
    color: #ffffff;
    font-weight: 800;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    padding: 7px 8px;
    border: 1px solid #0f4e44;
  }
  td {
    padding: 6px 8px;
    border: 1px solid #e2e8f0;
    vertical-align: top;
  }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tfoot td {
    background: #e2efea;
    font-weight: 900;
    color: #0f172a;
    border: 1px solid #94a3b8;
    font-size: 11.5px;
  }
  .foot {
    margin-top: 12px;
    padding-top: 8px;
    border-top: 1px dashed #94a3b8;
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: #64748b;
  }
  .no-print {
    text-align: center;
    padding: 12px;
  }
  .print-btn {
    background: #146356;
    color: #fff;
    border: none;
    border-radius: 8px;
    padding: 9px 18px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }
  @media print {
    body { background: #fff; }
    .sheet { margin: 0; padding: 0; box-shadow: none; border-radius: 0; max-width: none; }
    .no-print { display: none; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">Print A4 Report</button>
  </div>
  <div class="sheet">
    <div class="head">
      <div>
        <h1 class="shop-name">${esc(settings.shopName || 'Hanan Crockery Centre')}</h1>
        <div class="shop-meta">${esc(settings.address || '')}${settings.phone ? ` • ${esc(settings.phone)}` : ''}</div>
      </div>
      <div class="report-box">
        <h2 class="report-title">${esc(payload.title)}</h2>
        ${payload.subtitle ? `<div class="report-sub">${esc(payload.subtitle)}</div>` : ''}
        <div class="report-range">${esc(payload.dateRangeLabel)}</div>
      </div>
    </div>
    <div class="kpis">${kpiHtml}</div>
    <table>
      <thead><tr>${theadHtml}</tr></thead>
      <tbody>${bodyHtml}</tbody>
      ${tfootHtml}
    </table>
    <div class="foot">
      <span>${esc(payload.footerNote || 'Hanan POS — Owner Report (Confidential)')}</span>
      <span>Printed: ${esc(printedAt)} (PKT)</span>
    </div>
  </div>
  <script>setTimeout(function(){ window.print(); }, 250);</script>
</body>
</html>`

  return openPrintDoc(html)
}

export function printReportThermal(payload: ReportPrintPayload, settings: ShopSettings): boolean {
  const widthMm = settings.paper?.widthMm || 72
  const marginMm = Math.min(8, Math.max(1, settings.paper?.marginMm ?? 3))
  const printedAt = formatDateTime(Date.now()).full

  const kpiRows = payload.kpis
    .map(
      (k) => `<div class="kv"><span>${esc(k.label)}</span><strong>${esc(k.value)}</strong></div>`,
    )
    .join('')

  const detailLines = payload.thermalLines && payload.thermalLines.length > 0
    ? payload.thermalLines
        .map(
          (l) =>
            `<div class="kv ${l.bold ? 'bold-row' : ''}"><span>${esc(l.label)}</span><strong>${esc(l.value)}</strong></div>`,
        )
        .join('')
    : payload.rows
        .slice(0, 60)
        .map((r) => {
          const left = String(r[0] ?? '') + (r.length > 2 ? ` — ${String(r[1] ?? '')}` : '')
          const right = String(r[r.length - 1] ?? '')
          return `<div class="kv"><span>${esc(left)}</span><strong>${esc(right)}</strong></div>`
        })
        .join('')

  const truncatedNote =
    !payload.thermalLines && payload.rows.length > 60
      ? `<div class="center small" style="margin-top:4px;">... +${payload.rows.length - 60} more rows (use A4 Print for full table)</div>`
      : ''

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(payload.title)} (Thermal)</title>
<style>
  @page { size: ${widthMm}mm auto; margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    background: #e5e7eb;
    color: #000000;
    font-family: Inter, system-ui, -apple-system, sans-serif;
  }
  .slip {
    width: ${widthMm}mm;
    max-width: 100%;
    margin: 10px auto;
    padding: ${marginMm}mm;
    background: #ffffff;
    font-size: ${widthMm <= 58 ? '10.5px' : '11.5px'};
    line-height: 1.35;
  }
  .center { text-align: center; }
  .shop { font-size: ${widthMm <= 58 ? '13px' : '14.5px'}; font-weight: 900; text-transform: uppercase; }
  .title { font-size: ${widthMm <= 58 ? '12px' : '13px'}; font-weight: 900; margin-top: 3px; }
  .small { font-size: 9.5px; }
  .rule { border-top: 1.25px dashed #000; margin: 6px 0; }
  .rule-solid { border-top: 1.75px solid #000; margin: 6px 0; }
  .kv {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 6px;
    padding: 2px 0;
    font-variant-numeric: tabular-nums;
  }
  .kv span { word-break: break-word; flex: 1; }
  .kv strong { white-space: nowrap; text-align: right; font-weight: 800; }
  .bold-row { border-top: 1px dashed #000; padding-top: 4px; margin-top: 2px; font-weight: 900; }
  .box {
    border: 1.5px solid #000;
    border-radius: 4px;
    padding: 5px 6px;
    margin: 6px 0;
  }
  .no-print { text-align: center; padding: 10px; }
  .print-btn {
    background: #000;
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
  }
  @media print {
    body { background: #fff; }
    .slip { margin: 0; width: ${widthMm}mm; }
    .no-print { display: none; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">Print Thermal Slip</button>
  </div>
  <div class="slip">
    <div class="center">
      <div class="shop">${esc(settings.shortName || settings.shopName)}</div>
      <div class="title">${esc(payload.title)}</div>
      ${payload.subtitle ? `<div class="small">${esc(payload.subtitle)}</div>` : ''}
      <div class="small" style="font-weight:700;margin-top:2px;">${esc(payload.dateRangeLabel)}</div>
    </div>
    <div class="rule-solid"></div>
    <div class="box">${kpiRows}</div>
    <div class="rule"></div>
    <div class="small" style="font-weight:900;text-transform:uppercase;margin-bottom:2px;">Breakdown</div>
    ${detailLines || '<div class="center small">No records</div>'}
    ${truncatedNote}
    <div class="rule-solid"></div>
    <div class="center small">
      <div>Printed: ${esc(printedAt)} (PKT)</div>
      <div style="font-weight:700;">Hanan POS • Owner Summary</div>
    </div>
  </div>
  <script>setTimeout(function(){ window.print(); }, 250);</script>
</body>
</html>`

  return openPrintDoc(html)
}

function csvCell(val: string | number): string {
  const s = String(val ?? '')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function downloadReportCsv(
  filename: string,
  columns: ReportColumn[],
  rows: (string | number)[][],
  totalsRow?: (string | number)[],
): void {
  const lines = [
    columns.map((c) => csvCell(c.label)).join(','),
    ...rows.map((r) => r.map((cell) => csvCell(cell)).join(',')),
  ]
  if (totalsRow) {
    lines.push(totalsRow.map((cell) => csvCell(cell)).join(','))
  }
  // UTF-8 BOM for proper Excel rendering
  triggerFileDownload(filename, `\uFEFF${lines.join('\n')}`, 'text/csv;charset=utf-8')
}
