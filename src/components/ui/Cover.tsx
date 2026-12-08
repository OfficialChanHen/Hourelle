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

/* Each preset is a single real illustration, picked to match what its template
   is for (a gingham picnic, a pie on a shared table, a cake with three candles),
   not a generic flat "SaaS" scene or a repurposed photo. Built into public/covers
   by baking the source at 1024x800 (docs/design/covers/bake.mjs); pos is the
   one crop point every surface's object-position reads off that baked frame,
   so it is a compromise across the wide header band, the tall phone card and
   the square-ish default — the signature element (the watermelon, the candle
   flames) is what gets kept when a context is too narrow to show it all. The
   artist gets a credit (CoverCredit, CoverCreditMark) even where the licence
   asks for none. The ids are stored on events, so they stay; the names follow
   the templates, and from/to are the colours drawn while the picture loads. */
export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'meadow', name: 'Weekend trip', from: '#E6F0D6', to: '#D3E6B5', photo: '/covers/meadow.jpg', pos: { x: 50, y: 48 },
    credit: { title: 'Campfire under the stars', author: 'Public domain vectors', license: 'CC0', source: 'https://unsplash.com/illustrations/a-campfire-burns-brightly-under-the-stars-Pz_He9dmLxg' },
  },
  {
    id: 'dusk', name: 'Dinner', from: '#FBE3D6', to: '#F5CDB8', photo: '/covers/dusk.jpg', pos: { x: 50, y: 48 },
    credit: { title: 'Candle between two wine glasses', author: 'Public domain vectors', license: 'CC0', source: 'https://unsplash.com/illustrations/a-lit-candle-between-two-wine-glasses-19pKOibImBI' },
  },
  {
    id: 'coast', name: 'Team offsite', from: '#DCEAF6', to: '#C6DCF0', photo: '/covers/coast.jpg', pos: { x: 50, y: 68 },
    credit: { title: 'Picnic with watermelon outdoors', author: 'Public domain vectors', license: 'CC0', source: 'https://unsplash.com/de/grafiken/picknick-mit-wassermelone-trauben-und-getranken-im-freien-T_XBK-4qWXk' },
  },
  {
    id: 'harvest', name: 'Potluck', from: '#F9EBC8', to: '#F4DFA5', photo: '/covers/harvest.jpg', pos: { x: 50, y: 48 },
    credit: { title: 'Hands cutting a pie at the table', author: 'Hanin Abouzeid', license: 'Unsplash License', source: 'https://unsplash.com/illustrations/hands-cutting-a-pie-with-autumn-decorations-ojZlv9jBkoo' },
  },
  {
    id: 'evening', name: 'Game night', from: '#EADFF2', to: '#DCCBEA', photo: '/covers/evening.jpg', pos: { x: 50, y: 48 },
    credit: { title: 'Four colorful mottled dice', author: 'wouilson', license: 'CC0', source: 'https://freesvg.org/four-colorful-mottled-dice' },
  },
  {
    id: 'garden', name: 'Coffee catch-up', from: '#D9EEE5', to: '#BFE0CF', photo: '/covers/garden.jpg', pos: { x: 50, y: 54 },
    credit: { title: 'Pink cup of steaming coffee', author: 'Yobany', license: 'Unsplash License', source: 'https://unsplash.com/illustrations/pink-cup-of-steaming-coffee-on-a-saucer-Wr6bbzlPWpE' },
  },
  {
    id: 'party', name: 'Birthday', from: '#F9E0E3', to: '#F3C9CF', photo: '/covers/party.jpg', pos: { x: 50, y: 38 },
    credit: { title: 'Pink cake with three candles', author: 'OpenClipart', license: 'CC0', source: 'https://freesvg.org/pink-frosted-cake-with-cream-drip-and-lit-candles' },
  },
  {
    id: 'city', name: 'Conference', from: '#EEE9E0', to: '#E0D8C9', photo: '/covers/city.jpg', pos: { x: 50, y: 48 },
    credit: { title: 'People talking', author: 'Ron_Hoekstra', license: 'Pixabay License', source: 'https://pixabay.com/vectors/people-discussion-group-talking-9191086/' },
  },
]

/** The quiet credit for a preset illustration: every source here (CC0, the
 *  Unsplash License, the Pixabay License) asks for no attribution, so this
 *  line is good practice, not a requirement. `short` drops the licence word
 *  for a tighter single line. Plain link in the dim ink, for a line under a
 *  picture or inside a small popover. */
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
