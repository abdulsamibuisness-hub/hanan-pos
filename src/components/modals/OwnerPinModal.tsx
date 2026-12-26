import { Lock, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { verifyPinAgainstOwners } from '../../lib/ownerAuth'
import type { OwnerAccount } from '../../types'

export interface VerifiedOwner {
  ownerId: string
  ownerName: string
  timestamp: number
}

interface OwnerPinModalProps {
  open: boolean
  title?: string
  subtitle?: string
  owners: OwnerAccount[]
  legacyOwnerPin: string
  onClose: () => void
  onVerified: (owner: VerifiedOwner) => void
}

export function OwnerPinModal({
  open,
  title = 'Main Owner PIN Required',
  subtitle = 'Enter any of the 3 Main Owners’ 4-digit secret PIN to confirm this action.',
  owners,
  legacyOwnerPin,
  onClose,
  onVerified,
}: OwnerPinModalProps) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (open) {
      setPin('')
      setError('')
    }
  }, [open])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{4}$/.test(pin.trim())) {
      setError('Enter exact 4 digits.')
      return
    }
    setChecking(true)
    setError('')
    try {
      const matched = await verifyPinAgainstOwners(pin, owners, legacyOwnerPin)
      if (!matched) {
        setError('Invalid Owner PIN. Try again.')
        setPin('')
        return
      }
      onVerified({ ...matched, timestamp: Date.now() })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 focus-within:border-[#146356] focus-within:bg-white">
            <Lock className="h-4 w-4 text-slate-400" />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pin}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4)
                setPin(digits)
                if (digits.length === 4 && !checking) {
                  setChecking(true)
                  setError('')
                  void verifyPinAgainstOwners(digits, owners, legacyOwnerPin)
                    .then((matched) => {
                      if (!matched) {
                        setError('Invalid Owner PIN. Try again.')
                        setPin('')
                        return
                      }
                      onVerified({ ...matched, timestamp: Date.now() })
                    })
                    .finally(() => setChecking(false))
                }
              }}
              placeholder="••••"
              className="h-12 w-full bg-transparent text-center font-mono text-2xl font-extrabold tracking-[0.4em] text-slate-900 focus:outline-none"
            />
          </div>
          {error && <p className="text-center text-xs font-bold text-rose-600">{error}</p>}
          {owners.filter((o) => o.pinHash).length > 0 && (
            <p className="text-center text-[10px] text-slate-400">
              Active owners: {owners.filter((o) => o.pinHash).map((o) => o.displayName).join(' • ')}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={checking || pin.length !== 4}
            className="h-11 flex-[1.4] rounded-xl bg-[#146356] text-xs font-extrabold text-white disabled:opacity-40"
          >
            {checking ? 'Verifying…' : 'Confirm PIN'}
          </button>
        </div>
      </form>
    </div>
  )
}
