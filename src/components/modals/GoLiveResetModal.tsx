import { AlertTriangle, CheckCircle2, Download, KeyRound, Loader2, ShieldAlert, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export interface GoLiveResetOptions {
  clearReceiptsAndHeld: boolean
  clearStaffKhataAndAttendance: boolean
  clearCashAndAccounts: boolean
  clearPartiesAndLogs: boolean
  clearScrapTransactions: boolean
  clearItemsAndPhotos: boolean
  resetReceiptSeq: boolean
}

interface GoLiveResetModalProps {
  open: boolean
  counts: {
    receipts: number
    heldBills: number
    staffKhata: number
    attendance: number
    cashAndAccounts: number
    partiesAndLogs: number
    scrapTx: number
    items: number
  }
  onClose: () => void
  onVerifyOwnerPin: (pin: string) => Promise<boolean>
  onExportBackupFirst: () => void
  onExecuteReset: (
    options: GoLiveResetOptions,
    onProgress: (label: string, pct: number) => void,
  ) => Promise<{ deletedCount: number; errors: string[] }>
}

const CONFIRM_WORD = 'RESET'

export function GoLiveResetModal({
  open,
  counts,
  onClose,
  onVerifyOwnerPin,
  onExportBackupFirst,
  onExecuteReset,
}: GoLiveResetModalProps) {
  const [opts, setOpts] = useState<GoLiveResetOptions>({
    clearReceiptsAndHeld: true,
    clearStaffKhataAndAttendance: true,
    clearCashAndAccounts: true,
    clearPartiesAndLogs: true,
    clearScrapTransactions: false, // OFF by default — keep scrap untouched unless explicitly checked
    clearItemsAndPhotos: false, // OFF by default — keep products/items untouched unless explicitly checked
    resetReceiptSeq: false, // OFF by default — keep receipt numbering untouched unless explicitly checked
  })
  const [pin, setPin] = useState('')
  const [pinVerified, setPinVerified] = useState(false)
  const [pinError, setPinError] = useState('')
  const [ackChecked, setAckChecked] = useState(false)
  const [typedWord, setTypedWord] = useState('')
  const [countdown, setCountdown] = useState(5)
  const [running, setRunning] = useState(false)
  const [progressLabel, setProgressLabel] = useState('')
  const [progressPct, setProgressPct] = useState(0)
  const [doneResult, setDoneResult] = useState<{ deletedCount: number; errors: string[] } | null>(null)

  const anySelected =
    opts.clearReceiptsAndHeld ||
    opts.clearStaffKhataAndAttendance ||
    opts.clearCashAndAccounts ||
    opts.clearPartiesAndLogs ||
    opts.clearScrapTransactions ||
    opts.clearItemsAndPhotos ||
    opts.resetReceiptSeq

  const readyToCountdown =
    pinVerified && ackChecked && typedWord.trim().toUpperCase() === CONFIRM_WORD && anySelected

  useEffect(() => {
    if (!open) {
      setPin('')
      setPinVerified(false)
      setPinError('')
      setAckChecked(false)
      setTypedWord('')
      setCountdown(5)
      setRunning(false)
      setProgressLabel('')
      setProgressPct(0)
      setDoneResult(null)
    }
  }, [open])

  useEffect(() => {
    if (!readyToCountdown || running || doneResult) {
      setCountdown(5)
      return
    }
    if (countdown <= 0) return
    const t = window.setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(t)
  }, [readyToCountdown, countdown, running, doneResult])

  if (!open) return null

  const handleCheckPin = async () => {
    setPinError('')
    const clean = pin.trim()
    if (!/^\d{4}$/.test(clean)) {
      setPinError('4-digit Owner PIN darj karein.')
      return
    }
    const ok = await onVerifyOwnerPin(clean)
    if (!ok) {
      setPinError('Ghalat Owner PIN!')
      return
    }
    setPinVerified(true)
  }

  const handleRun = async () => {
    if (!readyToCountdown || countdown > 0 || running) return
    setRunning(true)
    setProgressLabel('Safety backup download ho raha hai…')
    setProgressPct(5)
    try {
      onExportBackupFirst()
    } catch {
      // Continue even if download is blocked
    }
    const result = await onExecuteReset(opts, (label, pct) => {
      setProgressLabel(label)
      setProgressPct(pct)
    })
    setRunning(false)
    setDoneResult(result)
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => {
        if (!running) onClose()
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Go-Live Reset (Clear Demo Data)
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                Sirf Owner ke liye • Auto JSON backup pehle download hoga
              </p>
            </div>
          </div>
          {!running && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {doneResult ? (
          <div className="space-y-4 py-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h4 className="text-base font-extrabold text-slate-900">
                Demo Data Clear Ho Gaya!
              </h4>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Total <strong>{doneResult.deletedCount}</strong> demo records delete hue.
                Settings, Logo, Receipt Design, Items, Scrap Categories aur Staff Roster 100% mehfooz hain.
              </p>
            </div>
            {doneResult.errors.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-[11px] font-semibold text-amber-900">
                <p className="font-extrabold">Kuch errors aaye:</p>
                <ul className="mt-1 list-disc pl-4">
                  {doneResult.errors.slice(0, 5).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-11 w-full rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
            >
              Done — Shop Shuru Karein
            </button>
          </div>
        ) : running ? (
          <div className="space-y-4 py-6 text-center">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-rose-600" />
            <div>
              <p className="text-sm font-extrabold text-slate-900">{progressLabel}</p>
              <p className="mt-1 text-xs font-bold tabular-nums text-rose-700">{progressPct}%</p>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-rose-100">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-rose-600 transition-[width] duration-200"
              />
            </div>
            <p className="text-[11px] text-slate-500">App band mat karein…</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Protected Items Notice */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-[11.5px] text-emerald-950">
              <div className="font-extrabold">Ye Cheezein 100% Mehfooz Rahengi (Delete NAHI Hongi):</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] font-medium">
                <li>Shop Settings, Logo, Logo Size, Receipt Style, Printer IP, Themes</li>
                <li>Saari Products / Items, Barcodes, Prices, Photos &amp; Stock (jab tak neeche tick na karein)</li>
                <li>Scrap Categories / Types &amp; Rates (jab tak neeche tick na karein)</li>
                <li>Saare Larke (Staff Roster), Logins, Permissions &amp; Owner PINs</li>
              </ul>
            </div>

            {/* Select what to clear */}
            <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Kya Clear Karna Hai?
              </div>
              {(
                [
                  {
                    key: 'clearReceiptsAndHeld',
                    label: `Receipts & Held Bills (${counts.receipts + counts.heldBills})`,
                  },
                  {
                    key: 'clearStaffKhataAndAttendance',
                    label: `Staff Running Khata & Haazri (${counts.staffKhata + counts.attendance})`,
                  },
                  {
                    key: 'clearCashAndAccounts',
                    label: `Galla / Daraz / Bank / Expenses / Committee / Day Locks (${counts.cashAndAccounts})`,
                  },
                  {
                    key: 'clearPartiesAndLogs',
                    label: `Customer Udhaar, Outside, Dada Abu, Complaints, Transfers, Maal Trips, Chai (${counts.partiesAndLogs})`,
                  },
                  {
                    key: 'clearScrapTransactions',
                    label: `Scrap Intakes & Sales (${counts.scrapTx}) — Default OFF (scrap mehfooz rakhein)`,
                  },
                  {
                    key: 'clearItemsAndPhotos',
                    label: `Saari Products / Items & Photos (${counts.items}) — Default OFF (items mehfooz rakhein)`,
                  },
                  {
                    key: 'resetReceiptSeq',
                    label: 'Receipt number dubara 1 se shuru karein (Default OFF)',
                  },
                ] as { key: keyof GoLiveResetOptions; label: string }[]
              ).map(({ key, label }) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start gap-2 rounded-xl bg-white px-2.5 py-2 text-[11.5px] font-semibold text-slate-800 ring-1 ring-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={opts[key]}
                    onChange={(e) => setOpts((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded accent-rose-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Step 1: Owner PIN */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <KeyRound className="h-3.5 w-3.5 text-[#146356]" />
                Step 1 — Owner 4-Digit PIN Verify Karein
              </div>
              {pinVerified ? (
                <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Owner PIN Verified!
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      setPinError('')
                    }}
                    placeholder="••••"
                    className="h-10 flex-1 rounded-xl border border-slate-300 px-3 text-center text-sm font-black tracking-[0.4em]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCheckPin()}
                    className="h-10 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white"
                  >
                    Verify PIN
                  </button>
                </div>
              )}
              {pinError && <p className="mt-1 text-[11px] font-bold text-rose-600">{pinError}</p>}
            </div>

            {/* Step 2: Ack + Exact Phrase */}
            <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-900">
                <AlertTriangle className="h-4 w-4" />
                Step 2 — Aakhri Tasdeeq (Confirm)
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-[11.5px] font-bold text-rose-950">
                <input
                  type="checkbox"
                  checked={ackChecked}
                  onChange={(e) => setAckChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-rose-600"
                />
                <span>
                  Main samajhta hoon ke chuni hui demo entries cloud aur phone se delete ho jayengi.
                </span>
              </label>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-rose-900">
                  Confirmation ke liye neeche <span className="rounded bg-rose-200 px-1.5 py-0.5 font-mono font-black">{CONFIRM_WORD}</span> likhein:
                </label>
                <input
                  type="text"
                  value={typedWord}
                  onChange={(e) => setTypedWord(e.target.value)}
                  placeholder="RESET"
                  className="h-10 w-full rounded-xl border border-rose-300 bg-white px-3 text-center text-sm font-black uppercase tracking-widest text-rose-900"
                />
              </div>
            </div>

            {/* Manual Backup shortcut */}
            <button
              type="button"
              onClick={onExportBackupFirst}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-700"
            >
              <Download className="h-4 w-4" />
              Pehle Safety Backup Download Karein (JSON)
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!readyToCountdown || countdown > 0}
                onClick={() => void handleRun()}
                className="flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-xs font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:bg-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                {readyToCountdown && countdown > 0
                  ? `Wait ${countdown}s…`
                  : 'Backup & Clear Demo Data'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
