import { createRoot } from 'react-dom/client'
import './index.css'
import './design-system.css'
import App from './App'

// www.synqr.ru канонизируется; workers.dev остаётся доступным для проверки и отката
if (location.hostname === 'www.synqr.ru') location.replace('https://synqr.ru' + location.pathname + location.search + location.hash)
else createRoot(document.getElementById('root')!).render(<App />)
