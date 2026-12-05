import { createRoot } from 'react-dom/client'
import './index.css'
import './design-system.css'
import App from './App'

// www.synqr.ru канонизируется; workers.dev остаётся доступным для проверки и отката
if (location.hostname === 'www.synqr.ru') location.replace('https://synqr.ru' + location.pathname + location.search + location.hash)
else createRoot(document.getElementById('root')!).render(<App />)

// Register the PWA worker only in production; it does not cache Supabase/API traffic.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
      console.warn('[SYNQR] PWA service worker registration failed', error)
    })
  })
}
