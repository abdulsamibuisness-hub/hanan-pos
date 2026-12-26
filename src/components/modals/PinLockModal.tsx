import { Delete, Lock, X } from 'lucide-react'
import { useState } from 'react'

interface PinLockModalProps {
  open: boolean
  expectedPin: string
  title?: string
  onUnlock: () => void
  onClose: () => void
}

export function PinLockModal({
  open,
  expectedPin,
  title = 'Owner PIN Required',
  onUnlock,
  onClose,
}: PinLockModalProps) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  if (!open) return null

  const cleanExpected = (expectedPin || '1234').trim()

  const handleDigit = (d: string) => {
    if (pin.length >= 6) return
    const next = pin + d
    setPin(next)
    setError('')
    if (next.length === cleanExpected.length) {
      if (next === cleanExpected) {
        setPin('')
        setError('')
        onUnlock()
      } else {
        setError('Galat PIN — dobara try karein.')
        window.setTimeout(() => setPin(''), 350)
      }
    }
  }

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1))
    setError('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pin === cleanExpected) {
      setPin('')
      setError('')
      onUnlock()
    } else {
      setError('Galat PIN — dobara try karein.')
      setPin('')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Lock className="h-4 w-4" />
            </span>
            {title}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500">
          Dashboard aur Profit dekhne ke liye Owner PIN enter karein (default: <code>1234</code>).
        </p>

        {/* PIN dots */}
        <div className="my-4 flex items-center justify-center gap-3">
          {Array.from({ length: cleanExpected.length }).map((_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full transition ${
                i < pin.length ? 'scale-110 bg-[#146356]' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        {error && <p className="mb-2 text-xs font-bold text-rose-600">{error}</p>}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 rounded-2xl bg-[#F6F4EE] text-base font-extrabold text-slate-900 transition hover:bg-[#E2EFEA] active:scale-95"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className="h-12 rounded-2xl bg-slate-100 text-xs font-bold text-slate-600"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-2xl bg-[#F6F4EE] text-base font-extrabold text-slate-900 transition hover:bg-[#E2EFEA] active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="flex h-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  )
}
