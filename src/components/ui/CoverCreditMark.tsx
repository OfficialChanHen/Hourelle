'use client'

import { useEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import type { CoverPreset } from './Cover'

function asAction(fn: () => void) {
  return (ev: React.MouseEvent | React.KeyboardEvent) => {
    if ('key' in ev && ev.key !== 'Enter' && ev.key !== ' ') return
    ev.preventDefault()
    ev.stopPropagation()
    fn()
  }
}

/** A preset painting's credit, tucked into its cover's corner rather than spelled
 *  out in a list below every card. Public domain throughout, so this is good
 *  practice, not a licence obligation — plain text, not a link (the source museum
 *  is one tap away in the cover editor instead), because the card this sits on is
 *  already a link: a nested anchor would break it. A span with its own click
 *  handling, never a nested button, for the same reason. */
export function CoverCreditMark({ preset }: { preset: CoverPreset }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const { title, author, year, museum } = preset.credit
  return (
    <span ref={root} className="absolute bottom-1.5 right-1.5 z-10">
      <span
        role="button" tabIndex={0} aria-expanded={open} aria-label={`Cover credit: ${title}, ${author}`}
        onClick={asAction(() => setOpen((o) => !o))} onKeyDown={asAction(() => setOpen((o) => !o))}
        className="flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-full bg-black/35 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:bg-black/55"
      >
        <Info size={11} aria-hidden />
      </span>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full right-0 mb-1.5 block w-[198px] rounded-xl border border-border bg-s1 p-2.5 text-left text-[12px] font-normal leading-[1.45] text-dim shadow-soft"
        >
          {title} ({year}), {author} — {museum}, public domain
        </span>
      )}
    </span>
  )
}
