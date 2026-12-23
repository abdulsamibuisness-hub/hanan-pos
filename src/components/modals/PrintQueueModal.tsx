import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  Printer,
  RotateCw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { formatDateTime, formatRs } from '../../lib/format'
import type { PrintJob } from '../../types'

interface PrintQueueModalProps {
  open: boolean
  jobs: PrintJob[]
  onClose: () => void
  onCancelJob: (id: string) => void
  onCancelAllQueued: () => void
  onRetryJob: (id: string) => void
  onClearFinished: () => void
}

export function PrintQueueModal({
  open,
  jobs,
  onClose,
  onCancelJob,
  onCancelAllQueued,
  onRetryJob,
  onClearFinished,
}: PrintQueueModalProps) {
  if (!open) return null

  const queuedCount = jobs.filter((j) => j.status === 'queued').length
  const printingCount = jobs.filter((j) => j.status === 'printing').length
  const finishedCount = jobs.filter(
    (j) => j.status === 'printed' || j.status === 'canceled' || j.status === 'failed',
  ).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-queue-title"
        className="animate-slide-up flex max-h-[86vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h2 id="print-queue-title" className="text-base font-bold text-slate-900">
                Print Queue
              </h2>
              <p className="text-xs text-slate-500">
                {printingCount > 0 || queuedCount > 0
                  ? `${printingCount} printing • ${queuedCount} waiting`
                  : `${jobs.length} job${jobs.length === 1 ? '' : 's'} in history`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print queue"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
              <Printer className="mb-2.5 h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">Print queue is empty</p>
              <p className="mt-1 text-xs text-slate-500">
                When you tap Print (LAN), pending jobs appear here so you can cancel before printing.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {jobs.map((job) => {
                const dt = formatDateTime(job.createdAt)
                return (
                  <li
                    key={job.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {job.isTestPrint ? 'TEST PRINT' : job.invoiceNumber}
                          </span>
                          {job.status === 'queued' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" />
                              Waiting
                            </span>
                          )}
                          {job.status === 'printing' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10.5px] font-bold text-sky-800">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Printing…
                            </span>
                          )}
                          {job.status === 'printed' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Sent
                            </span>
                          )}
                          {job.status === 'failed' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10.5px] font-bold text-rose-800">
                              <XCircle className="h-3 w-3" />
                              Failed
                            </span>
                          )}
                          {job.status === 'canceled' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                              <Ban className="h-3 w-3" />
                              Canceled
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                          <span>{dt.time}</span>
                          {job.customerName?.trim() && (
                            <>
                              <span>•</span>
                              <span className="font-semibold text-slate-700">
                                {job.customerName.trim()}
                              </span>
                            </>
                          )}
                          {!job.isTestPrint && (
                            <>
                              <span>•</span>
                              <span className="tabular-nums font-bold text-slate-800">
                                {formatRs(job.total)}
                              </span>
                            </>
                          )}
                        </div>
                        {job.message && (
                          <p className="mt-1 text-[10.5px] leading-snug text-slate-500">
                            {job.message}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {job.status === 'queued' && (
                          <button
                            type="button"
                            onClick={() => onCancelJob(job.id)}
                            className="flex h-9 items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white transition hover:bg-rose-700 active:scale-95"
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}
                        {(job.status === 'failed' || job.status === 'canceled') && (
                          <button
                            type="button"
                            onClick={() => onRetryJob(job.id)}
                            className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 active:scale-95"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 p-4 pb-safe">
          {queuedCount > 0 && (
            <button
              type="button"
              onClick={onCancelAllQueued}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-rose-600 px-3 text-xs font-bold text-white transition hover:bg-rose-700 active:scale-[0.98]"
            >
              <Ban className="h-4 w-4" />
              Cancel All ({queuedCount})
            </button>
          )}
          {finishedCount > 0 && (
            <button
              type="button"
              onClick={onClearFinished}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Done
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-2xl border border-slate-200 bg-white px-5 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
