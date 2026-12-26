import { useMemo } from 'react'

export function formatPKR(value: number): string {
  const n = Math.round(Number.isFinite(value) ? value : 0)
  return n.toLocaleString('en-PK')
}

interface CurrencyInputProps {
  value: number | string
  onValueChange: (num: number, formattedRaw: string) => void
  placeholder?: string
  prefix?: string
  ariaLabel?: string
  disabled?: boolean
  required?: boolean
  className?: string
  inputClassName?: string
}

export function CurrencyInput({
  value,
  onValueChange,
  placeholder = '0',
  prefix = 'Rs.',
  ariaLabel,
  disabled = false,
  required = false,
  className = '',
  inputClassName = '',
}: CurrencyInputProps) {
  const display = useMemo(() => {
    if (value === '' || value === null || value === undefined) return ''
    const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
    if (!Number.isFinite(n)) return ''
    if (n === 0 && String(value) === '') return ''
    return Math.round(n).toLocaleString('en-PK')
  }, [value])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/[^\d]/g, '')
    if (!digits) {
      onValueChange(0, '')
      return
    }
    const num = Math.max(0, Math.round(Number(digits)))
    onValueChange(num, num.toLocaleString('en-PK'))
  }

  return (
    <div
      className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-[#146356] focus-within:bg-white ${className}`}
    >
      {prefix && (
        <span className="shrink-0 text-[11px] font-bold text-slate-500">{prefix}</span>
      )}
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        disabled={disabled}
        required={required}
        value={display}
        placeholder={placeholder}
        onChange={handleChange}
        className={`tabular-nums w-full bg-transparent text-sm font-extrabold text-slate-900 placeholder:text-slate-400 focus:outline-none ${inputClassName}`}
      />
    </div>
  )
}
