import React from 'react'

export default function FrozenScreen({ reason, until }: any) {
  const end = until ? new Date(until) : null
  const endLabel = end && !Number.isNaN(end.getTime()) ? end.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' }) : ''
  return <main className="relative min-h-[100svh] overflow-hidden bg-[#020B2B] px-5 pb-10 pt-6 text-white flex flex-col items-center">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-80" style={{background:'radial-gradient(ellipse at 50% 43%,rgba(0,89,255,.2),transparent 40%),linear-gradient(130deg,transparent 0 17%,rgba(0,87,255,.15) 17.1%,transparent 17.5% 72%,rgba(0,166,255,.12) 72.2%,transparent 72.6%)'}}/>
    <div aria-hidden="true" className="pointer-events-none absolute -left-20 top-[24%] h-px w-[130%] rotate-[-28deg] bg-gradient-to-r from-transparent via-blue-500/60 to-transparent shadow-[0_0_16px_#0878ff]"/>
    <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-[22%] h-px w-[130%] rotate-[-28deg] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent shadow-[0_0_16px_#0878ff]"/>
    <header className="relative z-10 flex w-full max-w-xl items-center justify-between">
      <button type="button" aria-label="Назад" onClick={() => history.back()} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/25 bg-blue-950/60 text-3xl text-blue-100">‹</button>
      <a href="#/" aria-label="SYNQR" className="text-3xl font-black tracking-[.13em]"><span className="text-white">SYN</span><span className="text-[#0878FF]">Q</span><span className="text-[#12B8A6]">R</span></a>
      <a href="#/support" aria-label="Поддержка" className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/25 bg-blue-950/60 text-2xl text-cyan-200">⚙</a>
    </header>
    <section className="relative z-10 flex w-full max-w-xl flex-1 flex-col items-center justify-center pt-2">
      <div className="relative flex w-full items-center justify-center">
        <div aria-hidden="true" className="absolute bottom-[5%] h-5 w-[76%] rounded-full bg-blue-500/40 blur-2xl"/>
        <img src="/synqr-frozen-snowflake.svg" alt="Снежинка SYNQR" className="relative w-[min(82vw,390px)] max-h-[43svh] object-contain drop-shadow-[0_0_24px_rgba(0,115,255,.8)]"/>
      </div>
      <h1 className="mt-4 text-center text-4xl font-black tracking-tight sm:text-5xl">Заморожен</h1>
      <section className="mt-7 w-full rounded-[30px] border border-blue-500/50 bg-gradient-to-br from-[#0B1B45]/95 to-[#081433]/95 p-5 text-center shadow-[0_0_35px_-12px_rgba(0,110,255,.65)] sm:p-7">
        <p className="text-xl leading-snug text-blue-50 sm:text-2xl">Ваш аккаунт заморожен, причина:</p>
        <div className="mt-4 rounded-[22px] border border-blue-400/30 bg-[#102451]/90 px-4 py-4 text-lg font-semibold text-white shadow-inner sm:text-xl">{reason || 'Причина не указана'}</div>
        {endLabel && <p className="mt-3 text-xs text-blue-200/75">Срок заморозки до {endLabel}</p>}
      </section>
    </section>
    <footer className="relative z-10 mt-8 w-full max-w-lg">
      <a href="#/support" className="flex w-full items-center justify-center gap-3 rounded-full border border-blue-500/35 bg-[#07183A]/90 px-5 py-4 text-base font-semibold text-[#24A5FF] shadow-[0_0_24px_-12px_#0878ff] transition hover:border-cyan-300/60 hover:text-cyan-200">
        <span className="text-2xl">♧</span><span>Поддержка</span>
      </a>
      <p className="mt-3 text-center text-[10px] tracking-wide text-blue-200/40">SYNQR · ACCOUNT STATUS</p>
    </footer>
  </main>
}