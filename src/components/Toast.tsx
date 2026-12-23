import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export interface ToastMessage {
  id: number
  text: string
  tone: 'success' | 'info' | 'error'
}

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null

  const styles = {
    success: 'bg-emerald-950 text-white border-emerald-800',
    info: 'bg-slate-900 text-white border-slate-700',
    error: 'bg-rose-950 text-white border-rose-800',
  }[toast.tone]

  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[70px] z-[70] flex justify-center px-4 lg:top-auto lg:bottom-6"
    >
      <div
        className={`animate-fade-in pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl ${styles}`}
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
        <span className="leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-1 rounded-lg p-0.5 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
