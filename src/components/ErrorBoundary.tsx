import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected UI error occurred.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('POS ErrorBoundary caught:', error, info)
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EE] p-6 text-center text-[#1C211E]">
          <div className="w-full max-w-sm rounded-3xl border border-amber-200 bg-white p-6 shadow-md">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-base font-extrabold">Screen crashed safely</h2>
            <p className="mt-1.5 text-xs text-slate-600">{this.state.message}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-xs font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
