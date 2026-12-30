import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { checkForLiveUpdate } from './lib/appVersion.ts'
import { applyTheme, loadSavedTheme } from './lib/theme.ts'
import './index.css'

applyTheme(loadSavedTheme())

// Register Service Worker on real HTTPS origins (works for BOTH Web PWA and Live Auto-Update APK!)
const isLiveOrigin =
  typeof window !== 'undefined' &&
  window.location.protocol === 'https:' &&
  window.location.hostname !== 'localhost'

if (isLiveOrigin && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const triggerCheck = () => {
          void reg.update().catch(() => {})
          void checkForLiveUpdate()
        }
        // Check immediately on load, when app comes back to foreground, on reconnect, and every 5 min
        void checkForLiveUpdate()
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') triggerCheck()
        })
        window.addEventListener('online', triggerCheck)
        window.setInterval(triggerCheck, 5 * 60 * 1000)
      })
      .catch(() => {
        // Non-fatal in private/sandboxed browsing
      })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
