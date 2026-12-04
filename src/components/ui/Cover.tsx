/* Warm covers for event cards and headers. Three sources, one component:
   the generated gradient (default), a preset photo ('preset:<id>'), or the
   host's own photo, which is a URL into Storage once it has been uploaded and a
   data URL until then (see lib/covers). */

import { isPhotoCover } from '@/lib/cover-kind'
import { CoverImg, FitBackdrop } from './CoverImg'

export type CoverPreset = {
  id: string
  name: string
  from: string
  to: string
  photo: string
  // the point a crop keeps, in percent: every surface crops the picture differently
  pos: { x: number; y: number }
  credit: { title: string; author: string; license: string; source: string }
}

/* Each preset is a small cluster of Open Peeps (Pablo Stanley, CC0, openpeeps.com)
   stickered onto the template's own gradient: a die-cut white edge, a slight
   tilt and a washi-tape corner, the same scrapbook grammar the rest of the app
   already wears. Hand-drawn, not AI-made, and squarely the 2010s–2020s
   indie-web illustration look rather than a generic flat "SaaS" scene or an
   old painting. Built by docs/design/covers/peeps.mjs into public/covers;
   the artist still gets a quiet credit (CoverCredit, CoverCreditMark) as good
   practice, since CC0 asks for none. The ids are stored on events, so they
   stay; the names follow the templates, and from/to are the colours drawn
   while the picture loads. */
export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'meadow', name: 'Weekend trip', from: '#E6F0D6', to: '#D3E6B5', photo: '/covers/meadow.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'dusk', name: 'Dinner', from: '#FBE3D6', to: '#F5CDB8', photo: '/covers/dusk.png', pos: { x: 52, y: 50 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'coast', name: 'Team offsite', from: '#DCEAF6', to: '#C6DCF0', photo: '/covers/coast.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'harvest', name: 'Potluck', from: '#F9EBC8', to: '#F4DFA5', photo: '/covers/harvest.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'evening', name: 'Game night', from: '#EADFF2', to: '#DCCBEA', photo: '/covers/evening.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'garden', name: 'Coffee catch-up', from: '#D9EEE5', to: '#BFE0CF', photo: '/covers/garden.png', pos: { x: 52, y: 50 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'party', name: 'Birthday', from: '#F9E0E3', to: '#F3C9CF', photo: '/covers/party.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
  {
    id: 'city', name: 'Conference', from: '#EEE9E0', to: '#E0D8C9', photo: '/covers/city.png', pos: { x: 50, y: 48 },
    credit: { title: 'Open Peeps', author: 'Pablo Stanley', license: 'CC0', source: 'https://www.openpeeps.com' },
  },
]

/** The quiet credit for a preset illustration: Open Peeps is CC0, so no licence
 *  line is owed — this is good practice, not a requirement. `short` drops the
 *  licence word for a tighter single line. Plain link in the dim ink, for a
 *  line under a picture or inside a small popover. */
export function CoverCredit({ preset, lead = 'Illustration', short = false }: { preset: CoverPreset; lead?: string; short?: boolean }) {
  const { title, author, license, source } = preset.credit
  return (
    <span>
      {lead}: <a href={source} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK}>{title}</a>, {author}
      {!short && <>, {license}</>}
    </span>
  )
}
export const CREDIT_LINK = 'underline decoration-border2 underline-offset-2 hover:text-text'

export function coverPresetOf(src?: string): CoverPreset | null {
  return src?.startsWith('preset:') ? COVER_PRESETS.find((p) => p.id === src.slice(7)) ?? null : null
}

export function Cover({
  from,
  to,
  src,
  fit = 'fill',
  pos,
  className = '',
  rounded = '',
}: {
  from: string
  to: string
  src?: string
  // a photo either fills the frame (cropped) or fits inside it whole, on its own most common colour
  fit?: 'fill' | 'fit'
  // which part of a cropped photo survives the crop. Every frame in the app is a
  // different shape, so the host picks a point to keep rather than a rectangle: the
  // card keeps it, the header keeps it, and each crops around it.
  pos?: { x: number; y: number }
  className?: string
  rounded?: string
}) {
  // a host's own photo, whether it is still inside the document as a data URL or
  // has been moved to Storage and is now a URL. Both draw identically.
  if (isPhotoCover(src)) {
    const whole = fit === 'fit'
    // the photo sits on the event's default cover, so a picture that cannot load (a
    // file since deleted, a dropped connection) shows that cover rather than a blank
    return (
      <div className={`relative overflow-hidden ${rounded} ${className}`} style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
        <DefaultMarks />
        {/* already downscaled on the way in, and a data URL has nothing for
            next/image to fetch, so both sources go straight to an <img> */}
        {whole && <FitBackdrop src={src!} />}
        <CoverImg
          src={src!}
          className={`absolute inset-0 h-full w-full ${whole ? 'object-contain' : 'object-cover'}`}
          style={!whole && pos ? { objectPosition: `${pos.x}% ${pos.y}%` } : undefined}
        />
      </div>
    )
  }
  const preset = coverPresetOf(src)
  if (preset) {
    // hourelle-cover-scene: dimmed a little on the dark theme (globals.css), so a
    // bright picture sits in the charcoal page rather than glaring out of it
    return (
      <div className={`hourelle-cover-scene relative overflow-hidden ${rounded} ${className}`} style={{ background: `linear-gradient(135deg, ${preset.from}, ${preset.to})` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={preset.photo} alt="" loading="lazy" decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: `${preset.pos.x}% ${preset.pos.y}%` }}
        />
      </div>
    )
  }
  return (
    <div
      className={`relative overflow-hidden ${rounded} ${className}`}
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <DefaultMarks />
    </div>
  )
}

// the two soft circles of the default cover, drawn under a photo too so a picture
// that fails to load leaves exactly the cover an event without one wears
function DefaultMarks() {
  return (
    <>
      <span className="absolute -right-6 -top-10 h-32 w-32 rounded-full" style={{ background: 'rgba(255,255,255,.22)' }} />
      <span className="absolute -bottom-8 left-4 h-20 w-20 rounded-full" style={{ background: 'rgba(46,74,60,.07)' }} />
    </>
  )
}
