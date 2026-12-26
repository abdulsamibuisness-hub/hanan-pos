import type {
  MaalTrip,
  ScrapCategory,
  ScrapDealerSale,
  ScrapIntakeRecord,
} from '../types'

export const DEFAULT_SCRAP_CATEGORIES: ScrapCategory[] = [
  { id: 'scr_silver', name: 'Silver', defaultRatePerKg: 700, currentRatePerKg: 700 },
  { id: 'scr_steel', name: 'Steel', defaultRatePerKg: 260, currentRatePerKg: 260 },
  { id: 'scr_magnet', name: 'Magnet', defaultRatePerKg: 110, currentRatePerKg: 110 },
  { id: 'scr_peetal', name: 'Peetal', defaultRatePerKg: 1450, currentRatePerKg: 1450 },
  { id: 'scr_taamba', name: 'Taamba', defaultRatePerKg: 2600, currentRatePerKg: 2600 },
  { id: 'scr_peetal_parat', name: 'Peetal Parat', defaultRatePerKg: 1500, currentRatePerKg: 1500 },
  { id: 'scr_taamba_parat', name: 'Taamba Parat', defaultRatePerKg: 2650, currentRatePerKg: 2650 },
  { id: 'scr_taamba_chaadar', name: 'Taamba Chaadar', defaultRatePerKg: 2800, currentRatePerKg: 2800 },
  { id: 'scr_peetal_chaadari', name: 'Peetal Chaadari', defaultRatePerKg: 1600, currentRatePerKg: 1600 },
]

export interface ScrapStockRow {
  category: ScrapCategory
  inWeightKg: number
  inCost: number
  outGrossKg: number
  kaatKg: number
  varianceKg: number
  currentWeightKg: number
  avgCostPerKg: number
  costBasis: number
  estCurrentValue: number
  estGainLoss: number
}

// Compute live Scrap Stock, Cost Basis & Kaat totals (full grossDispatchedKg deducted cleanly!)
export function computeScrapInventory(
  categories: ScrapCategory[],
  intakes: ScrapIntakeRecord[],
  sales: ScrapDealerSale[],
): ScrapStockRow[] {
  const catList = categories.length > 0 ? categories : DEFAULT_SCRAP_CATEGORIES

  return catList.map((cat) => {
    let inWeightKg = 0
    let inCost = 0
    for (const rec of intakes) {
      if (rec.deletedAt) continue
      for (const line of rec.lines || []) {
        if (line.categoryId === cat.id || line.categoryName.toLowerCase() === cat.name.toLowerCase()) {
          inWeightKg += Math.max(0, Number(line.weightKg) || 0)
          inCost += Math.max(0, Number(line.amount) || 0)
        }
      }
    }

    let outGrossKg = 0
    let kaatKg = 0
    let varianceKg = 0
    for (const s of sales) {
      if (s.deletedAt) continue
      for (const line of s.lines || []) {
        if (line.categoryId === cat.id || line.categoryName.toLowerCase() === cat.name.toLowerCase()) {
          outGrossKg += Math.max(0, Number(line.grossDispatchedKg) || 0)
          kaatKg += Math.max(0, Number(line.kaatWeightKg) || 0)
          varianceKg += Math.max(0, Number(line.scaleVarianceKg) || 0)
        }
      }
    }

    const avgCostPerKg = inWeightKg > 0 ? inCost / inWeightKg : cat.currentRatePerKg
    const currentWeightKg = Math.max(0, Number((inWeightKg - outGrossKg).toFixed(3)))
    const costBasis = Math.round(currentWeightKg * avgCostPerKg)
    const estCurrentValue = Math.round(currentWeightKg * (cat.currentRatePerKg || 0))
    const estGainLoss = estCurrentValue - costBasis

    return {
      category: cat,
      inWeightKg: Number(inWeightKg.toFixed(3)),
      inCost: Math.round(inCost),
      outGrossKg: Number(outGrossKg.toFixed(3)),
      kaatKg: Number(kaatKg.toFixed(3)),
      varianceKg: Number(varianceKg.toFixed(3)),
      currentWeightKg,
      avgCostPerKg: Math.round(avgCostPerKg),
      costBasis,
      estCurrentValue,
      estGainLoss,
    }
  })
}

export interface MaalTripPocketSummary {
  openingCashTotal: number
  topUpsTotal: number
  linkedScrapIntoTrip: number
  linkedScrapDealerBaqi: number
  totalTripCashPool: number
  vendorPaidPocket: number
  vendorPaidAccount: number
  totalMaalPaidAll: number
  vendorUnpaidBaqi: number
  expensePaidPocket: number
  expensePaidAccount: number
  totalTripExpenses: number
  expectedCashInPocket: number
}

export function computeMaalTripSummary(
  trip: MaalTrip,
  allScrapSales: ScrapDealerSale[],
): MaalTripPocketSummary {
  const openingCashTotal = (trip.openingCashFlows || []).reduce((s, c) => s + (c.amount || 0), 0)
  const topUpsTotal = (trip.topUpCashFlows || []).reduce((s, c) => s + (c.amount || 0), 0)

  const linkedSales = allScrapSales.filter((s) => !s.deletedAt && s.linkedTripId === trip.id)
  const linkedScrapIntoTrip = linkedSales.reduce((s, x) => s + (x.maalPurchaseAmount || 0), 0)
  const linkedScrapDealerBaqi = linkedSales.reduce((s, x) => s + (x.dealerDueAmount || 0), 0)

  const totalTripCashPool = openingCashTotal + topUpsTotal + linkedScrapIntoTrip

  let vendorPaidPocket = 0
  let vendorPaidAccount = 0
  let vendorUnpaidBaqi = 0
  for (const vp of trip.vendorPayments || []) {
    if (vp.paidVia === 'pocket') vendorPaidPocket += vp.amount || 0
    else vendorPaidAccount += vp.amount || 0
    if (typeof vp.fullBillTotal === 'number' && vp.fullBillTotal > vp.amount) {
      vendorUnpaidBaqi += vp.fullBillTotal - vp.amount
    }
  }

  let expensePaidPocket = 0
  let expensePaidAccount = 0
  for (const ex of trip.expenses || []) {
    if (ex.paidVia === 'pocket') expensePaidPocket += ex.amount || 0
    else expensePaidAccount += ex.amount || 0
  }

  const totalMaalPaidAll = vendorPaidPocket + vendorPaidAccount
  const totalTripExpenses = expensePaidPocket + expensePaidAccount
  const expectedCashInPocket = totalTripCashPool - vendorPaidPocket - expensePaidPocket

  return {
    openingCashTotal,
    topUpsTotal,
    linkedScrapIntoTrip,
    linkedScrapDealerBaqi,
    totalTripCashPool,
    vendorPaidPocket,
    vendorPaidAccount,
    totalMaalPaidAll,
    vendorUnpaidBaqi,
    expensePaidPocket,
    expensePaidAccount,
    totalTripExpenses,
    expectedCashInPocket,
  }
}

export async function compressTripPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read photo'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image'))
      img.onload = () => {
        const maxW = 1024
        const scale = img.width > maxW ? maxW / img.width : 1
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas error'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.7))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
