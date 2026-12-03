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
  credit: { title: string; author: string; year: string; museum: string; source: string }
}

/* Each preset is a museum painting, old enough (or openly released by its museum)
   to be public domain, picked so the scene matches what the template becomes: a
   card game for game night, a dinner table for dinner. Not stock, not drawn for
   this app — a painting reads as made by a person in a way a generic vector scene
   never did. Trimmed to the canvas and lightly toned in public/covers to sit
   together as one set; the artist and museum still get a quiet credit, on the
   cover itself (a small mark in its corner) and in the cover editor, rather than
   a list (CoverCredit). The ids are stored on events, so they stay; the names
   follow the templates, and from/to are the colours drawn while the photo loads. */
export const COVER_PRESETS: CoverPreset[] = [
  {
    // a cart and cattle on a country road under a big sky
    id: 'meadow', name: 'Weekend trip', from: '#E6F0D6', to: '#D3E6B5', photo: '/covers/meadow.jpg', pos: { x: 50, y: 70 },
    credit: { title: 'A Country Road', author: 'Salomon van Ruysdael', year: '1648', museum: 'The Met', source: 'https://www.metmuseum.org/art/collection/search/437586' },
  },
  {
    // two people over wine and bread at the end of a meal
    id: 'dusk', name: 'Dinner', from: '#FBE3D6', to: '#F5CDB8', photo: '/covers/dusk.jpg', pos: { x: 42, y: 38 },
    credit: { title: 'Luncheon (Le Déjeuner)', author: 'Pierre-Auguste Renoir', year: '1875', museum: 'The Barnes Foundation', source: 'https://prints.barnesfoundation.org/detail/490307/renoir-luncheon-le-déjeuner-1875' },
  },
  {
    // fishing boats run up on the sand, cliffs down the shore
    id: 'coast', name: 'Team offsite', from: '#DCEAF6', to: '#C6DCF0', photo: '/covers/coast.jpg', pos: { x: 38, y: 45 },
    credit: { title: 'Fishing Boats', author: 'Eugène Isabey', year: '1862', museum: 'The Walters Art Museum', source: 'https://art.thewalters.org/detail/8871' },
  },
  {
    // four people gathering apples under one tree
    id: 'harvest', name: 'Potluck', from: '#F9EBC8', to: '#F4DFA5', photo: '/covers/harvest.jpg', pos: { x: 48, y: 62 },
    credit: { title: 'Apple Harvest', author: 'Camille Pissarro', year: '1888', museum: 'Dallas Museum of Art', source: 'https://blog.dma.org/?p=8062' },
  },
  {
    // four men around a card table
    id: 'evening', name: 'Game night', from: '#EADFF2', to: '#DCCBEA', photo: '/covers/evening.jpg', pos: { x: 48, y: 55 },
    credit: { title: 'The Card Players', author: 'Paul Cézanne', year: '1890–92', museum: 'The Barnes Foundation', source: 'https://prints.barnesfoundation.org/detail/455016/cezanne-the-card-players-les-joueurs-de-cartes-1890-1892' },
  },
  {
    // a mother and child on the grass, a garden around them
    id: 'garden', name: 'Coffee catch-up', from: '#D9EEE5', to: '#BFE0CF', photo: '/covers/garden.jpg', pos: { x: 62, y: 60 },
    credit: { title: 'The Monet Family in Their Garden at Argenteuil', author: 'Édouard Manet', year: '1874', museum: 'The Met', source: 'https://www.metmuseum.org/art/collection/search/436965' },
  },
  {
    // a sparkler held out over a courtyard pool, friends looking on
    id: 'party', name: 'Birthday', from: '#F9E0E3', to: '#F3C9CF', photo: '/covers/party.jpg', pos: { x: 45, y: 32 },
    credit: { title: 'Lady Holding a Sparkler', author: 'Unidentified artist, Kangra', year: 'ca. 1800', museum: 'The Met', source: 'https://www.metmuseum.org/art/collection/search/37993' },
  },
  {
    // a crowd of scholars gathered under a great hall
    id: 'city', name: 'Conference', from: '#EEE9E0', to: '#E0D8C9', photo: '/covers/city.jpg', pos: { x: 50, y: 55 },
    credit: { title: 'The School of Athens', author: 'Raphael', year: '1509–11', museum: 'Vatican Museums', source: 'https://en.wikipedia.org/wiki/The_School_of_Athens' },
  },
]

/** The quiet credit for a preset painting: its title, artist and museum, public
 *  domain throughout, so no licence line is owed — this is good practice, not a
 *  requirement. `short` drops the museum for a tighter single line. Plain links
 *  in the dim ink, for a line under a picture or inside a small popover. */
export function CoverCredit({ preset, lead = 'Painting', short = false }: { preset: CoverPreset; lead?: string; short?: boolean }) {
  const { title, author, year, museum, source } = preset.credit
  return (
    <span>
      {lead}: <a href={source} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK}>{title}</a> ({year}), {author}
      {!short && <>, {museum}, public domain</>}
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
