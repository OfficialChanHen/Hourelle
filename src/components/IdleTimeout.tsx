'use client'

/* Mounted once in the root layout, draws nothing while an account is active. A
   signed-in account left untouched for IDLE_WARN_AFTER_MS gets one ask — "Still
   there?" — and IDLE_SIGNOUT_AFTER_MS to answer it before the session ends and the
   browser goes back to the front door. Answering, anywhere on the dialog, is the
   only thing that clears the ask: once it is up, moving the mouse in this tab no
   longer counts, so a stray jiggle can't stand in for someone actually answering.
   Activity seen in another tab still counts — that really is the person, just
   working somewhere else — shared through one localStorage key both tabs read.
   A guest is device-local and never signed in, so none of this watches a guest. */

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { Clock } from 'lucide-react'
import { useAccount } from '@/hooks/useAccount'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { signOut } from '@/lib/session'
import { idleState, IDLE_SIGNOUT_AFTER_MS, IDLE_WARN_AFTER_MS, type IdlePhase } from '@/lib/idle'
import { reducedMotion } from '@/lib/prefs'
import { DUR, EASE } from '@/lib/motion'

const ACTIVITY_KEY = 'hourelle.idle.activity'
// window activity fires constantly (mousemove most of all); the ref it touches
// needs no throttling, but the cross-tab broadcast would spam localStorage, so that
// alone is rationed
const BROADCAST_EVERY_MS = 4000
const TICK_MS = 1000
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

export function IdleTimeout() {
  const account = useAccount()
  const watching = account.signedIn

  const lastActive = useRef(0)
  const lastBroadcast = useRef(0)
  // true once the ask is up; the window listeners stop feeding it activity until
  // the person answers, so the ask means what it says
  const awaiting = useRef(false)
  const [phase, setPhase] = useState<IdlePhase>('active')
  const [remainingMs, setRemainingMs] = useState(IDLE_SIGNOUT_AFTER_MS)

  // ref-only: safe to call from anywhere, including synchronously at mount
  function markActive() {
    const now = Date.now()
    lastActive.current = now
    awaiting.current = false
    try { localStorage.setItem(ACTIVITY_KEY, String(now)) } catch { /* private mode */ }
  }
  // the button, and another tab's activity: also drops the dialog right away
  function stillHere() {
    markActive()
    setPhase('active')
  }

  useEffect(() => {
    if (!watching) return
    markActive() // a fresh clock for the account that just signed in, or this page load

    const onActivity = () => {
      if (awaiting.current) return
      const now = Date.now()
      lastActive.current = now
      if (now - lastBroadcast.current > BROADCAST_EVERY_MS) {
        lastBroadcast.current = now
        try { localStorage.setItem(ACTIVITY_KEY, String(now)) } catch { /* private mode */ }
      }
    }
    // another tab's activity is real evidence of someone there, ask or no ask
    const onStorage = (e: StorageEvent) => {
      if (e.key !== ACTIVITY_KEY || !e.newValue) return
      const at = Number(e.newValue)
      if (Number.isFinite(at) && at > lastActive.current) stillHere()
    }
    for (const ev of ACTIVITY_EVENTS) window.addEventListener(ev, onActivity, { passive: true })
    window.addEventListener('storage', onStorage)

    const tick = () => {
      const s = idleState(Date.now() - lastActive.current)
      setPhase(s.phase)
      setRemainingMs(s.remainingMs)
      if (s.phase === 'warning') awaiting.current = true
      if (s.phase === 'expired') { awaiting.current = false; void signOut().then(() => { window.location.href = '/' }) }
    }
    const interval = setInterval(tick, TICK_MS)
    return () => {
      clearInterval(interval)
      for (const ev of ACTIVITY_EVENTS) window.removeEventListener(ev, onActivity)
      window.removeEventListener('storage', onStorage)
    }
    // stillHere is stable in every way that matters here (it only touches refs and
    // setState), and re-running this effect on its identity would tear down and
    // rebuild the listeners every render
  }, [watching]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!watching || phase !== 'warning') return null
  return <IdleDialog secondsLeft={Math.max(1, Math.ceil(remainingMs / 1000))} onStillHere={stillHere} />
}

function IdleDialog({ secondsLeft, onStillHere }: { secondsLeft: number; onStillHere: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const stayBtn = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()
  const minutes = Math.floor(IDLE_WARN_AFTER_MS / 60_000)

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.timeline()
      .fromTo(root.current, { opacity: 0 }, { opacity: 1, duration: DUR.ui, ease: 'power2.out' })
      .fromTo(card.current, { y: 10, scale: 0.98 }, { y: 0, scale: 1, duration: DUR.ui, ease: EASE.out }, '<')
  }, { scope: root })
  useFocusTrap(root, { initial: stayBtn })

  return createPortal(
    <div
      ref={root}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      // above every other dialog in the app: a security ask outranks whatever else
      // is open, including the leave-without-saving confirm
      className="fixed inset-0 z-[85] grid place-items-center bg-[rgba(0,0,0,.25)] p-4"
      onPointerDown={(e) => { if (e.target === e.currentTarget) onStillHere() }}
    >
      <div ref={card} className="w-full max-w-[380px] rounded-2xl border border-border bg-s1 p-5 shadow-soft">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-ochre-bg text-ochre-text">
            <Clock size={19} />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id={titleId} className="text-[16px] font-semibold leading-snug">Still there?</h2>
            <p id={descId} className="mt-1 text-[13.5px] leading-[1.5] text-dim">
              You&apos;ve been away for {minutes} minutes. For your security we&apos;ll sign you out in{' '}
              <span aria-hidden className="font-semibold text-text">{secondsLeft}s</span> unless you say you&apos;re here.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            ref={stayBtn}
            type="button"
            onClick={onStillHere}
            className="flex h-11 items-center rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent sm:h-9 sm:text-[13px]"
          >
            I&apos;m still here
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
