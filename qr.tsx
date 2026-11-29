import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import jsQR from 'jsqr'
import { sb } from './store'
import { card, pri, sec, Pill, Badge, Empty, Msg } from './ui'

const base = () => location.origin + location.pathname

// Единый раздел «QR & Smart Link»: предприниматель — ссылка и QR бизнеса, клиент — приглашение друзей
export function QRSection({ db, user }: any) {
  const isBiz = user.role === 'BUSINESS'
  const mine = db.biz.filter((b: any) => b.owner === user.id)
  const [sel, setSel] = useState(''), [st, setSt] = useState<any>(null), [m, setM] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const b = mine.find((x: any) => x.id === sel) || mine[0]
  const link = isBiz ? (b ? base() + '#/b/' + b.slug : '') : base() + '#/auth/client/' + (db.refCode || '')
  const qrLink = isBiz && link ? link + '/qr' : link   // /qr нужен только чтобы честно считать открытия через QR; страница та же

  useEffect(() => {
    setSt(null)
    if (!sb || !isBiz || !b) return
    const cnt = (src?: string) => { let q = sb!.from('page_views').select('id', { count: 'exact', head: true }).eq('business_id', b.id); if (src) q = q.eq('source', src); return q }
    Promise.all([cnt(), cnt('link'), cnt('qr')]).then(([a, l, q]: any[]) => { if (!a.error) setSt({ all: a.count, link: l.count, qr: q.count }) })
  }, [b?.id])

  if (isBiz && !b) return <Empty t="Сначала создайте бизнес на вкладке «Бизнес» в кабинете." />
  if (!isBiz && !db.refCode) return <Empty t="Ваша ссылка-приглашение появится после входа с подключённой базой." />

  const svgStr = () => { const s = box.current?.querySelector('svg'); if (!s) return ''; const c = s.cloneNode(true) as SVGElement; c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return new XMLSerializer().serializeToString(c) }
  const render = (px: number) => new Promise<HTMLCanvasElement>((res, rej) => {
    const img = new Image()
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, px, px); const pd = Math.round(px * 0.08); x.drawImage(img, pd, pd, px - 2 * pd, px - 2 * pd); res(c) }
    img.onerror = () => rej(new Error('Не удалось нарисовать QR'))
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr())
  })
  const file = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000) }
  const name = 'synqr-' + (b?.slug || 'invite')
  const verify = async () => {
    try {
      const c = await render(700), d = c.getContext('2d')!.getImageData(0, 0, 700, 700), r = jsQR(d.data, 700, 700)
      return r?.data === qrLink ? true : false
    } catch { return false }
  }
  const check = async () => setM((await verify()) ? 'Готово: QR прочитан, он ведёт на ' + qrLink : 'QR не прочитался. Не скачивайте его, попробуйте обновить страницу.')
  const png = async () => { if (!(await verify())) return setM('QR не прошёл проверку чтения, скачивание отменено.'); const c = await render(1200); c.toBlob((bl) => bl && file(bl, name + '.png'), 'image/png'); setM('Готово: PNG скачан, проверка чтения пройдена.') }
  const svg = () => { file(new Blob([svgStr()], { type: 'image/svg+xml' }), name + '.svg'); setM('Готово: SVG скачан.') }
  const copy = (t: string) => { navigator.clipboard?.writeText(t); setM('Готово: ссылка скопирована.') }
  const share = () => navigator.share ? navigator.share({ title: b?.name || 'SYNQR', url: link }).catch(() => {}) : copy(link)
  const tg = () => window.open('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(b?.name || 'SYNQR'), '_blank')

  return <>
    {isBiz && mine.length > 1 && <div className="flex gap-2 overflow-x-auto">{mine.map((x: any) => <Pill key={x.id} on={x.id === b.id} onClick={() => { setSel(x.id); setM('') }}>{x.name}</Pill>)}</div>}
    <div className={card + ' space-y-1'}><div className="flex justify-between"><b>{isBiz ? b.name : 'Приглашение друзей'}</b>{isBiz && <Badge t={b.status === 'approved' ? 'Опубликован' : 'Страница пока скрыта'} />}</div>
      <p className="text-xs text-slate-500">{isBiz ? 'Smart Link — постоянная ссылка на страницу бизнеса. QR ведёт на ту же страницу.' : 'Друг регистрируется по вашей ссылке, вы получаете SYNQRE после его первого визита.'}</p></div>
    <div className={card + ' space-y-3'}>
      <b>Smart Link</b>
      <p className="text-sm break-all bg-slate-50 rounded-xl p-3">{link}</p>
      <div className="flex gap-2 flex-wrap"><button className={sec} onClick={() => copy(link)}>Копировать</button><button className={sec} onClick={share}>Поделиться</button><button className={sec} onClick={tg}>Telegram</button>{isBiz && <a className={sec} href={'#/b/' + b.slug}>Открыть страницу</a>}</div>
    </div>
    <div className={card + ' flex flex-col items-center gap-3'}>
      <b>QR-код</b>
      <div ref={box} className="bg-white p-2 rounded-xl"><QRCodeSVG value={qrLink} size={240} level="H" marginSize={4} fgColor="#155EEF" bgColor="#FFFFFF" /></div>
      <div className="flex gap-2 flex-wrap justify-center"><button className={sec} onClick={check}>Проверить QR</button><button className={pri} onClick={png}>Скачать PNG</button><button className={pri} onClick={svg}>Скачать SVG</button></div>
      <Msg t={m} />
    </div>
    {isBiz && <div className={card + ' space-y-2'}><b>Статистика</b>
      {st ? <div className="grid grid-cols-3 gap-2 text-center">{[['Всего', st.all], ['Smart Link', st.link], ['QR', st.qr]].map(([l, v]) => <div key={l as string}><div className="text-2xl font-black text-brand">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div> : <p className="text-sm text-slate-500">{sb ? 'Загрузка статистики…' : 'Статистика доступна при подключённой базе.'}</p>}
      <p className="text-xs text-slate-500">Считаются открытия опубликованной страницы: по обычной ссылке и по ссылке из QR. Один визит в сессию браузера.</p></div>}
  </>
}
