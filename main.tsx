import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Единый публичный адрес: технические адреса и www ведут на synqr.ru.
if (/\.workers\.dev$|^www\.synqr\.ru$/.test(location.hostname)) {
  location.replace('https://synqr.ru' + location.pathname + location.search + location.hash)
} else {
  // Telegram Mini App передаёт startapp через initDataUnsafe.start_param.
  // Для web_app-кнопки также поддерживаем обычный query-параметр startapp.
  const webApp = (window as any).Telegram?.WebApp
  const queryStart = new URLSearchParams(location.search).get('startapp') || ''
  const startParam = webApp?.initDataUnsafe?.start_param || queryStart
  const businessMatch = /^b_([A-Za-z0-9_-]{3,64})$/.exec(startParam)

  if (businessMatch) {
    // Навигационный параметр используется только для выбора публичной страницы,
    // не для авторизации или выдачи доступа.
    history.replaceState(null, '', location.pathname + location.search + '#/b/' + businessMatch[1])
  } else if (location.hash.startsWith('#tgWebApp')) {
    // Telegram использует hash для служебных параметров; React Router здесь ждёт #/...
    history.replaceState(null, '', location.pathname + location.search + '#/')
  }

  createRoot(document.getElementById('root')!).render(<App />)
}
