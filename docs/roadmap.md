# Timeld roadmap

Updated 2026-12-01. A quick-glance view: what shipped, what's open, what's next. Longer history lives in git log and `docs/backend/`.

**What the app is for:** a better when2meet. Finding when busy people can meet comes first; places, attendance, budget and chat are secondary and optional. The audience is busy people planning with a group (friends, club members, strangers at an open event).

---

## Snapshot

| | |
|---|---|
| Version | v2.18.0 (main) |
| Name | Timeld in dev/previews, Hourelle in production (`src/lib/brand.ts`) |
| Backend | Supabase live on hourelle.com; runs on localStorage alone with no keys set. All migrations through 2026-11-23 applied. |
| Tests | 325 passing, 35 files (`npm test`) |
| Branch model | one feature/fix branch per change → Vercel preview → tested → merged to main, tagged |

---

## Shipped (since the last roadmap pass, v2.6.0 → v2.18.0)

**Answering & scheduling**
- Save/Don't save guard; Edit mine is a draft until saved (v2.10.0)
- Autosave: saves once typing pauses, says "saved" only once the database confirms it (v2.12.0)
- Week tabs on the grid, flags unmarked weeks, jumps to the next blank one (v2.13.0)
- Plans that run a stretch of days, each with its own hours; plans with no fixed length (v2.14.0)
- Repeating plans: weekly / biweekly / monthly, auto-opens the next copy once one ends (v2.15.0)
- Who's blocking the best time, with a host "Ask them" email (v2.16.0)
- Opt out of one week in a multi-week poll without opting out of the rest (v2.17.0)
- Online plans name their platform from the meeting link; link stays editable after lock-in (v2.11.0)

**Trust & accounts**
- Terms accepted before sign-up; email confirmed by code, not a link (v2.9.0, v2.10.1)
- Stale saves no longer drop participants from a plan (v2.10.2)
- Account-menu pages return to where the menu was opened (v2.17.1)
- RLS locked down: plan reads/writes scoped to plans a request actually names (v2.4.1, migration done)

**Look & feel**
- Every appearance on its own paper texture (v2.7.0)
- Each appearance redone as primary + close secondary + one highlight (v2.8.0)
- Preset covers swapped from drawn art to credited CC BY photos (v2.18.0)
- Small face edges laid on whole pixels, sharper at grid size (v2.9.1)

**Infra**
- Migrations renamed from sequential numbers to UTC-second timestamps; cross-branch clash guard added (v2.14.1, v2.14.2)

---

## Open gaps (checked 2026-12-01)

Not legal advice — worth a lawyer's look before strangers use this.

| Area | Gap | Where |
|---|---|---|
| Legal | No age gate at sign-up (Terms say 13+, form never asks) | sign-up flow |
| Legal | No email opt-out link / `List-Unsubscribe` header on any mail | `src/lib/server/mail.ts` |
| Legal | "Get Plus" doesn't state price or billing frequency next to the button | `src/content/plans.ts` (`BILLING_TERMS`) |
| Legal | No DMCA agent registered or named in Terms (users upload cover photos) | Terms page |
| Security | No captcha on sign-up or guest join | — |
| Security | No `Content-Security-Policy` script directive / nonces (only `frame-ancestors`, `base-uri`, `object-src`, `form-action`) | `next.config` headers |
| Security | Chat history and poll rules are enforced client-side only; anyone with a plan link can still read all its chat or edit its answers | messages route, poll reducer |
| Colour | Email footer grey `#98978F` on white is ~2.9:1, fails AA | `src/lib/server/mail.ts` |
| Design | ~31 files still use `rounded-[10px]` buttons instead of the pill rule (some are legitimately fields, not buttons — check each) | see `grep -rl "rounded-\[10px\]" src` |

---

## Switches outside the code

All migrations are applied; what's left is dashboard/env config, last checked 2026-11-14 — reverify before assuming any are still off:

- **Calendar feed** — `NEXT_PUBLIC_CALENDAR_FEED_ON=1` + `SUPABASE_SERVICE_ROLE_KEY` in Vercel.
- **Calendar import** — Google Calendar API + `calendar.freebusy` scope, Azure provider in Supabase, then `NEXT_PUBLIC_CALENDAR_IMPORT_ON=1`. See `docs/backend/phase-10-people-profile-calendar.md`.
- **Repeating-plan cron** — needs `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in Production (feature merged in v2.15.0; confirm the cron actually fired on a real plan).
- **Production mail** — check `MAIL_FROM_EMAIL` in Production; invites weren't arriving as of 2026-09-18.
- **Custom SMTP for Supabase auth** (Resend) — without it, sign-up confirmations/magic links only reach project members.
- **Stripe** — `STRIPE_*`, `ADMIN_SECRET`, `NEXT_PUBLIC_BILLING_ON=1` if Plus should take payments.

---

## Next up

1. **Hardening pass** — close the legal/security gaps above before opening this to strangers at an open event. Highest priority: age gate, email opt-out, chat/poll server enforcement.
2. **Itinerary reorder suggestion** — on Attendance's itinerary view, try alternate stop orders (and small start-time shifts) for short routes (≤6 stops) and surface a green note when one keeps more people through the whole route. Host-only, never applied automatically. Reuses `computeItinerary`'s cached road legs — no new network calls.
3. **Later / bigger builds** — install-to-home-screen push notifications (email covers this job today); calendar write-back via Plus (needs Google's sensitive `calendar.events` scope + app verification); propose-a-few-options flow for "quick call next week?" (day polls already cover half of it; the gap is timed slots as the ballot, à la Calendly Meeting Polls); draw-your-own cover.

---

## Housekeeping

- **Stale branches, archived 2026-12-01:** `feature/motion-principles` (duplicate of merged `feature/motion-kit`), `fix/grid-your-time` (superseded by merged `fix/grid-your-time-only`), `feature/wordmark-crossword` (parked, unmerged experiment), `fix/face-crisp` (rejected, superseded by merged `fix/face-edge-crisp`), `feature/timeld-name` and `feature/timeld-logo-marble` (merged, just untagged). All tagged (`archive/` for merged, `abandoned/` for the rest) and deleted, local and remote.
- **Leftover worktrees** under `.claude/worktrees/` for branches already merged into main (cohosts, day-hours, link-previews, meeting-source, repeating-plans, scrapbook-paper, signup-verify, start-strip, usual-week, week-out, week-tabs, autosave-status, migration-guards/names, stamp-migrations) — safe to prune once nothing is relying on them.
- Help clips / README screenshots: last refreshed from the live site 2026-10-07; due again given everything shipped above.
- Name decision (Timeld vs Hourelle) still open; flipping it means `src/lib/brand.ts`, the domain, mail sender and README.
- Small faces still look soft at grid size on 1x desktop even after the pixel-snap fix (v2.9.1) — may need simplified small-size artwork, not just a scaled-down big face.
- Preset covers (`public/covers/*`, `COVER_PRESETS` in `Cover.tsx`): shipped as credited stock illustrations baked onto a wide 1920x800 frame with a blurred ambient background filling the sides (2026-12-10). Good enough to ship, not the final look — worth a polish or redesign pass later (hand-drawn in the app's own style, or art-directed rather than stock-picked).
- React-compiler lint errors noted 2026-10-07 (setState in effects, refs read during render) — not reverified this pass; clear file-by-file as each is touched.
