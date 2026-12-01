import { useEffect, useRef, useState } from 'react'
import { sb } from './store'
import { sec, pri, dng, Msg, Ico } from './ui'

const MAX = 5 * 1024 * 1024

// Загрузка фото в Supabase Storage: проверка типа и размера, обрезка, сжатие, предпросмотр, замена, удаление
export function ImageUpload({ label, kind, user, bizId, current, onDone, ratio = 1, out = 600, round = false }: any) {
  const input = useRef<HTMLInputElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [z, setZ] = useState(1), [ox, setOx] = useState(0), [oy, setOy] = useState(0), [m, setM] = useState(''), [busy, setBusy] = useState(false)
  const W = out, H = Math.round(out / ratio)

  const pick = (e: any) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setM('Разрешены только JPG, PNG и WebP')
    if (f.size > MAX) return setM('Файл больше 5 МБ')
    const i = new Image()
    i.onload = () => { setImg(i); setZ(1); setOx(0); setOy(0); setM('') }
    i.onerror = () => setM('Не удалось открыть изображение')
    i.src = URL.createObjectURL(f)
  }
  const draw = (c: HTMLCanvasElement | null) => {
    if (!c || !img) return
    c.width = W; c.height = H
    const s = Math.max(W / img.width, H / img.height) * z, dw = img.width * s, dh = img.height * s
    const x = (W - dw) / 2 + ox * Math.max(0, (dw - W) / 2), y = (H - dh) / 2 + oy * Math.max(0, (dh - H) / 2)
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, x, y, dw, dh)
  }
  const cvRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => { draw(cvRef.current) }, [img, z, ox, oy])
  useEffect(() => {
    const src = img?.src
    return () => { if (src?.startsWith('blob:')) URL.revokeObjectURL(src) }
  }, [img])
  const save = async () => {
    const cv = cvRef.current
    if (!sb || !user || !cv) return setM('Загрузка доступна только при подключённой базе.')
    setBusy(true); setM('')
    try {
      const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/webp', 0.85))
      if (!blob) throw new Error('Не удалось подготовить изображение')
      if (blob.size > MAX) throw new Error('Файл больше 5 МБ после обработки')
      const path = `${user.id}/${bizId || 'profile'}/${kind}-${Date.now()}.webp`
      const up = await sb.storage.from('media').upload(path, blob, { contentType: 'image/webp', upsert: false })
      if (up.error) throw new Error(up.error.message)
      const url = sb.storage.from('media').getPublicUrl(path).data.publicUrl
      onDone(url); setImg(null); setM('Готово: фото загружено. Сохраните изменения формы.')
    } catch (e: any) { setM(e.message) } finally { setBusy(false) }
  }
  const remove = async () => {
    // Do not delete the currently referenced object before the parent record
    // has been saved. Clearing the form only removes its URL; cleanup is deferred.
    onDone('')
    setM('Фото убрано из формы. Сохраните изменения.')
  }
  const thumb = 'object-cover bg-sky-50 border border-sky-100 ' + (round ? 'rounded-full w-24 h-24' : 'rounded-2xl w-full')
  return <div className="space-y-2">
    <div className="text-xs text-slate-500">{label}</div>
    {!img && <div className="flex items-center gap-3">
      {current ? <img src={current} alt="" className={thumb + (round ? '' : ' max-h-32')} /> : <div className={thumb + ' flex items-center justify-center text-slate-300 ' + (round ? '' : 'h-24')}><Ico n="bag" s={28} /></div>}
      <div className="flex flex-col gap-2"><button className={pri} onClick={() => input.current?.click()}>{current ? 'Заменить фото' : 'Загрузить фото'}</button>{current && <button className={dng} onClick={() => remove()}>Удалить</button>}</div>
    </div>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
    {img && <div className="space-y-2">
      <canvas ref={cvRef} className={'w-full bg-sky-50 border border-sky-200 ' + (round ? 'rounded-full max-w-[220px] mx-auto block' : 'rounded-2xl')} />
      <label className="block text-xs text-slate-500">Масштаб<input type="range" min="1" max="3" step="0.05" value={z} onChange={(e) => setZ(+e.target.value)} className="w-full" /></label>
      <label className="block text-xs text-slate-500">Сдвиг по горизонтали<input type="range" min="-1" max="1" step="0.05" value={ox} onChange={(e) => setOx(+e.target.value)} className="w-full" /></label>
      <label className="block text-xs text-slate-500">Сдвиг по вертикали<input type="range" min="-1" max="1" step="0.05" value={oy} onChange={(e) => setOy(+e.target.value)} className="w-full" /></label>
      <div className="flex gap-2"><button className={pri} disabled={busy} onClick={save}>{busy ? 'Сохранение…' : 'Сохранить'}</button><button className={sec} disabled={busy} onClick={() => setImg(null)}>Отмена</button></div>
    </div>}
    <Msg t={m} />
  </div>
}
