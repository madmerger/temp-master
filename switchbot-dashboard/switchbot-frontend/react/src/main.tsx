import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Dashboard } from './Dashboard'
import './styles.css'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Missing React root element')
}

createRoot(root).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>,
)
