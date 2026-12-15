import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './styles.css'

// The layout measures every label with the canvas, so Lato must be in before the first layout, or boxes would be
// sized for the fallback face and the text would overflow once Lato arrives. Wait up to 3 s; past that, draw with
// the fallback and keep it (data-fonts="fallback" holds the page on it, so measure and paint agree).
async function fontsReady(): Promise<void> {
  if (!('fonts' in document)) return
  const load = Promise.all(['400 13px Lato', '700 13px Lato'].map((f) => document.fonts.load(f))).then(() => true)
  const late = new Promise<boolean>((r) => setTimeout(() => r(false), 3000))
  const ok = await Promise.race([load, late]).catch(() => false)
  if (!ok || !document.fonts.check('400 13px Lato')) document.documentElement.dataset.fonts = 'fallback'
}

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary
        fallback={(err) => (
          <main className="crash">
            <h1>The pathway drawing hit a problem</h1>
            <p>Reload the page to try again. If it keeps happening, the message below helps fix it.</p>
            <pre>{err.message}</pre>
          </main>
        )}
      >
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}

void fontsReady().then(render)
