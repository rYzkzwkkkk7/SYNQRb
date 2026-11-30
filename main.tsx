import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Единый публичный адрес: технические адреса и www ведут на synqr.ru
if (/\.workers\.dev$|^www\.synqr\.ru$/.test(location.hostname)) location.replace('https://synqr.ru' + location.pathname + location.search + location.hash)
else createRoot(document.getElementById('root')!).render(<App />)
