import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import UpdatePage from './pages/UpdatePage.tsx'

// The admin portal (photos, Happy Clients, founder photo, stats) is served by
// the same deployment, at /admin -- or on an admin./update. subdomain if one is
// set up. The old /update address still works and is switched to /admin.
const path = window.location.pathname
if (path === '/update' || path.startsWith('/update/')) {
  window.history.replaceState(null, '', '/admin' + path.slice('/update'.length) + window.location.search)
}
const host = window.location.hostname
const isAdminSite =
  host.startsWith('admin.') ||
  host.startsWith('update.') ||
  window.location.pathname === '/admin' ||
  window.location.pathname.startsWith('/admin/')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminSite ? <UpdatePage /> : <App />}
  </StrictMode>,
)
