import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Missing React root element')
}

createRoot(root).render(
  <StrictMode>
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Temp Master Dashboard</h1>
      <p className="mt-2">React scaffold — use the legacy dashboard for live monitoring.</p>
    </main>
  </StrictMode>,
)
