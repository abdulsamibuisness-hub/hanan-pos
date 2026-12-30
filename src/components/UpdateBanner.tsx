import { RefreshCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  applyLiveUpdate,
  UPDATE_EVENT_NAME,
  type UpdateAvailableDetail,
} from '../lib/appVersion'

export function UpdateBanner() {
  const [nextVersion, setNextVersion] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<UpdateAvailableDetail>).detail
      if (detail?.version) {
        setNextVersion(detail.version)
        setDismissed(false)
      }
    }
    window.addEventListener(UPDATE_EVENT_NAME, onUpdate)
    return () => window.removeEventListener(UPDATE_EVENT_NAME, onUpdate)
  }, [])

  if (!nextVersion || dismissed) return null

  return (
    <div className="fixed inset-x-3 bottom-20 z-[70] mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-[#146356] px-3.5 py-2.5 text-white shadow-2xl lg:bottom-5">
      <div className="min-w-0">
        <p className="truncate text-xs font-extrabold">
          Nayi Update (v{nextVersion}) tayyar hai!
        </p>
        <p className="truncate text-[10.5px] text-emerald-100">
          Koi reinstall nahi — tap kar ke foran update karein.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={updating}
          onClick={() => {
            setUpdating(true)
            void applyLiveUpdate()
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-white px-3 text-[11px] font-extrabold text-[#146356] shadow-sm active:scale-95 disabled:opacity-70"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
          {updating ? 'Updating...' : 'Update'}
        </button>
        <button
          type="button"
          aria-label="Dismiss update banner"
          onClick={() => setDismissed(true)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-100 hover:bg-white/15"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
