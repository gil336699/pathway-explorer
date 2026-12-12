import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './styles.css'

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
