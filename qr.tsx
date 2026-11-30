import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import * as QRLib from 'qrcode'
import jsQR from 'jsqr'
import { sb } from './store'
import { IMG } from './assets'
import { card, Pill, Empty, Msg, Ico } from './ui'

const base = () => location.origin + location.pathname
const W = 1000, H = 1100

// Фирменный QR SYNQR Classic: скруглённые модули, три угловых маркера, QUBI в центре, коррекция ошибок H
function styledSvg(text: string): string | null {
  try {
    const create = (QRLib as any).create || (QRLib as any).default?.create
    const q = create(text, { errorCorrectionLevel: 'H' }), n: number = q.modules.size
    const pad = 130, u = (W - 2 * pad) / n, x0 = pad, y0 = 120
    let k = Math.round(n * 0.23); if (k % 2 === 0) k++
    const c0 = (n - k) / 2
    const inF = (r: number, c: number) => (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8)
    let m = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!q.modules.get(r, c) || inF(r, c) || (r >= c0 && r < c0 + k && c >= c0 && c < c0 + k)) continue
      m += `<rect x="${(x0 + c * u).toFixed(2)}" y="${(y0 + r * u).toFixed(2)}" width="${(u * 1.02).toFixed(2)}" height="${(u * 1.02).toFixed(2)}" rx="${(u * 0.38).toFixed(2)}"/>`
    }
    let f = ''
    for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      const x = x0 + fc * u, y = y0 + fr * u
      f += `<rect x="${x}" y="${y}" width="${7 * u}" height="${7 * u}" rx="${2.1 * u}"/><rect x="${x + u}" y="${y + u}" width="${5 * u}" height="${5 * u}" rx="${1.5 * u}" fill="#fff"/><rect x="${x + 2 * u}" y="${y + 2 * u}" width="${3 * u}" height="${3 * u}" rx="${0.9 * u}"/>`
    }
    const lx = x0 + c0 * u, ls = k * u, ip = ls * 0.1
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x0 + n * u}" y2="${y0 + n * u}"><stop offset="0" stop-color="#155EEF"/><stop offset=".62" stop-color="#1768E8"/><stop offset="1" stop-color="#0E9AA8"/></linearGradient></defs><rect width="${W}" height="${H}" rx="76" fill="#fff"/><g fill="url(#g)">${m}${f}</g><rect x="${lx}" y="${lx - x0 + y0}" width="${ls}" height="${ls}" rx="${ls * 0.22}" fill="#fff"/><image href="${IMG.head}" x="${lx + ip}" y="${lx - x0 + y0 + ip}" width="${ls - 2 * ip}" height="${ls - 2 * ip}"/><text x="${W / 2}" y="1030" text-anchor="middle" font-size="88" font-weight="900" font-family="Arial Black, Arial, sans-serif" letter-spacing="4"><tspan fill="#101828">SYN</tspan><tspan fill="#155EEF">Q</tspan><tspan fill="#12B8A6">R</tspan></text></svg>`
  } catch { return null }
}

// Единый раздел «QR & Smart Link»: предприниматель — ссылка и QR бизнеса, клиент — приглашение друзей
export function QRSection({ db, user }: any) {
  const isBiz = user.role === 'BUSINESS'
  const mine = db.biz.filter((b: any) => b.owner === user.id)
  const [sel, setSel] = useState(''), [st, setSt] = useState<any>(null), [m, setM] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const b = mine.find((x: any) => x.id === sel) || mine[0]
  const link = isBiz ? (b ? base() + '#/b/' + b.slug : '') : base() + '#/auth/client/' + (db.refCode || '')
  const qrLink = isBiz && link ? link + '/qr' : link   // /qr нужен только чтобы честно считать открытия через QR; страница та же
  const styled = qrLink ? styledSvg(qrLink) : null

  useEffect(() => {
    setSt(null)
    if (!sb || !isBiz || !b) return
    const cnt = (src?: string) => { let q = sb!.from('page_views').select('id', { count: 'exact', head: true }).eq('business_id', b.id); if (src) q = q.eq('source', src); return q }
    Promise.all([cnt(), cnt('link'), cnt('qr')]).then(([a, l, q]: any[]) => { if (!a.error) setSt({ all: a.count, link: l.count, qr: q.count }) })
  }, [b?.id])

  if (isBiz && !b) return <Empty t="Сначала создайте бизнес на вкладке «Бизнес» в кабинете." />
  if (!isBiz && !db.refCode) return <Empty t="Ваша ссылка-приглашение появится после входа с подключённой базой." />

  const plain = () => { const s = box.current?.querySelector('svg'); if (!s) return ''; const c = s.cloneNode(true) as SVGElement; c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', '1000'); c.setAttribute('height', '1000'); return new XMLSerializer().serializeToString(c) }
  const render = (svg: string, px: number, ratio: number) => new Promise<HTMLCanvasElement>((res, rej) => {
    const img = new Image()
    img.onload = () => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * ratio); const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (ratio === 1) { const pd = Math.round(px * 0.08); x.drawImage(img, pd, pd, px - 2 * pd, px - 2 * pd) } else x.drawImage(img, 0, 0, c.width, c.height); res(c) }
    img.onerror = () => rej(new Error('Не удалось нарисовать QR'))
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
  const reads = async (svg: string, ratio: number) => { try { const c = await render(svg, 800, ratio), d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); return jsQR(d.data, d.width, d.height)?.data === qrLink } catch { return false } }
  // выбираем фирменный QR, а если он не читается — запасной простой (скачивается только прочитанный QR)
  const pick = async () => { if (styled && await reads(styled, H / W)) return { svg: styled, ratio: H / W, name: 'фирменный' }; const p = plain(); if (p && await reads(p, 1)) return { svg: p, ratio: 1, name: 'упрощённый (фирменный не прошёл проверку)' }; return null }
  const file = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000) }
  const name = 'synqr-' + (b?.slug || 'invite')
  const check = async () => { const p = await pick(); setM(p ? 'Готово: QR прочитан (' + p.name + '), он ведёт на ' + qrLink : 'QR не прочитался. Не скачивайте его, обновите страницу.') }
  const png = async () => { const p = await pick(); if (!p) return setM('QR не прошёл проверку чтения, скачивание отменено.'); const c = await render(p.svg, 1200, p.ratio); c.toBlob((bl) => bl && file(bl, name + '.png'), 'image/png'); setM('Готово: PNG скачан, ' + p.name + ' QR прочитан.') }
  const svg = async () => { const p = await pick(); if (!p) return setM('QR не прошёл проверку чтения, скачивание отменено.'); file(new Blob([p.svg], { type: 'image/svg+xml' }), name + '.svg'); setM('Готово: SVG скачан, ' + p.name + ' QR прочитан.') }
  const copy = (t: string) => { navigator.clipboard?.writeText(t); setM('Готово: ссылка скопирована.') }
  const share = () => navigator.share ? navigator.share({ title: b?.name || 'SYNQR', url: link }).catch(() => {}) : copy(link)
  const tg = () => window.open('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(b?.name || 'SYNQR'), '_blank')
  const act = 'flex items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold leading-tight py-3 px-2 transition active:scale-95'

  return <>
    <div className="text-center space-y-1"><span className="inline-flex text-brand"><Ico n="scan" s={34} /></span><h1 className="text-[28px] font-black leading-tight">{isBiz ? 'Ваш QR-код' : 'Приглашение друзей'}</h1><p className="text-slate-500 text-[15px]">{isBiz ? 'Один скан — и клиент уже на вашей странице' : 'Друг сканирует код и регистрируется по вашей ссылке'}</p></div>
    {isBiz && mine.length > 1 && <div className="flex gap-2 overflow-x-auto">{mine.map((x: any) => <Pill key={x.id} on={x.id === b.id} onClick={() => { setSel(x.id); setM('') }}>{x.name}</Pill>)}</div>}
    {isBiz && b.status !== 'approved' && <p className="text-sm text-amber-700 bg-amber-50 rounded-2xl p-3">Страница бизнеса пока скрыта от клиентов: QR заработает после одобрения администратором.</p>}
    <div className="relative px-5 py-4">
      {['top-0 left-0 border-t-4 border-l-4 rounded-tl-3xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-3xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-3xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-3xl'].map((c) => <span key={c} className={'absolute w-8 h-8 border-sky-200 ' + c} />)}
      <div className="rounded-[34px] bg-white p-3 shadow-[0_18px_40px_-16px_rgba(21,94,239,.45)]">
        {styled ? <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(styled)} alt="QR-код" className="w-full" /> : <div className="flex justify-center p-4"><QRCodeSVG value={qrLink} size={260} level="H" marginSize={4} fgColor="#155EEF" bgColor="#FFFFFF" /></div>}
      </div>
      <div ref={box} className="hidden"><QRCodeSVG value={qrLink} size={400} level="H" marginSize={4} fgColor="#155EEF" bgColor="#FFFFFF" /></div>
    </div>
    <div className="grid grid-cols-3 gap-2">
      <button className={act + ' bg-gradient-to-r from-brand to-[#2F86FF] text-white shadow-[0_8px_18px_-8px_rgba(21,94,239,.65)]'} onClick={png}><Ico n="download" s={20} /><span>Скачать<br />PNG</span></button>
      <button className={act + ' bg-white border border-sky-300 text-ink'} onClick={svg}><Ico n="download" s={20} /><span>Скачать<br />SVG</span></button>
      <button className={act + ' bg-white/80 border border-sky-100 text-ink'} onClick={check}><Ico n="shield" s={20} /><span>Проверить<br />QR</span></button>
    </div>
    <Msg t={m} />
    <div className={card + ' space-y-3'}>
      <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-2xl bg-sky-100 text-brand flex items-center justify-center"><Ico n="link" s={26} /></span>
        <div className="flex-1 min-w-0"><b className="text-lg">Smart Link</b><div className="text-sm text-slate-500 break-all leading-snug">{link}</div></div>
        <button aria-label="Копировать" className="w-10 h-10 rounded-xl bg-sky-50 text-ink flex items-center justify-center shrink-0" onClick={() => copy(link)}><Ico n="copy" s={20} /></button></div>
      <div className="grid grid-cols-3 gap-2">
        <button className={act + ' bg-white border border-sky-100 text-ink'} onClick={() => copy(link)}><Ico n="copy" s={18} />Копировать</button>
        <button className={act + ' bg-white border border-sky-100 text-ink'} onClick={share}><Ico n="share" s={18} />Поделиться</button>
        <button className={act + ' bg-sky-100 text-brand'} onClick={tg}><Ico n="send" s={18} />Telegram</button></div>
      <div className="flex items-center gap-3 text-sm text-slate-500"><span className="flex-1 h-px bg-sky-100" /><span className="flex items-center gap-1.5"><Ico n="info" s={16} /> Одна ссылка для QR и всех клиентов</span><span className="flex-1 h-px bg-sky-100" /></div>
      {isBiz && <a className="block text-center text-brand font-semibold text-sm" href={'#/b/' + b.slug}>Открыть страницу бизнеса</a>}
    </div>
    {isBiz && <div className={card + ' space-y-2'}><b>Статистика</b>
      {st ? <div className="grid grid-cols-3 gap-2 text-center">{[['Всего', st.all], ['Smart Link', st.link], ['QR', st.qr]].map(([l, v]) => <div key={l as string}><div className="text-2xl font-black text-brand">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div> : <p className="text-sm text-slate-500">{sb ? 'Загрузка статистики…' : 'Статистика доступна при подключённой базе.'}</p>}
      <p className="text-xs text-slate-500">Считаются открытия опубликованной страницы: по обычной ссылке и по ссылке из QR. Один визит в сессию браузера.</p></div>}
  </>
}
