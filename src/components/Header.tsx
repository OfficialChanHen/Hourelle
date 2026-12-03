'use client'


/* ── the app header ──
   One component, four headers, chosen by who is looking:
     visitor        the landing page's header, so the two can never drift apart
     welcome steps  the name and the mark alone, since there is nowhere to go yet
     guest          the logo, the theme, and the same two doors the landing page has
     account        the full bar: tabs, New event, alerts and the avatar menu

   On phones the bar rolls away as you read and comes back when you scroll up;
   desktop keeps it planted. Nothing account-shaped renders until `ready`, because
   the server cannot know which of the four this is. */

import { useRef, type CSSProperties } from 'react'
import { useSwingOnNew } from '@/hooks/useAttention'
import Link from 'next/link'
import { PencilHover, PencilUnderline } from '@/components/ui/Pencil'
import { usePathname } from 'next/navigation'
import { useRouter } from 'next/navigation'
import { Plus, Bell, UserRound, UserRoundPlus, LogIn, LogOut, Settings, CircleHelp, Info, Trash2 } from 'lucide-react'
import { ThemeToggle } from './ThemeToggle'
import { VisitorHeader } from './VisitorHeader'
import { Popover, PopoverItem, PopoverSep } from './ui/Popover'
import { useNotificationCount } from '@/hooks/useNotificationCount'
import { useAccess } from '@/hooks/useAccess'
import { useHideOnScroll } from '@/hooks/useHideOnScroll'
import { useKnownAccounts } from '@/hooks/useKnownAccounts'
import { initialsOf } from '@/lib/events'
import { signOut, removeAccountFromDevice } from '@/lib/session'
import { switchToAccount, type KnownAccount } from '@/lib/accounts'
import { FaceSvg } from '@/components/ui/FaceSvg'
import { defaultFace, ringGap } from '@/lib/faces'
import { Wordmark } from '@/components/ui/Wordmark'
import { APP_NAME } from '@/lib/brand'
import { noteMenuTrip } from '@/lib/nav'

const TABS = [
  { href: '/home', label: 'Home' },
  { href: '/events', label: 'Plans' },
  { href: '/templates', label: 'Templates' },
  { href: '/demos', label: 'Demos' },
]

// a page the account menu opens leads back to where it was opened, not to Profile (lib/nav)
function fromMenu(to: string, close: () => void) {
  return () => { noteMenuTrip(window.location.pathname + window.location.search, to); close() }
}

export function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const notifCount = useNotificationCount()
  const bellRef = useRef<SVGSVGElement>(null)
  useSwingOnNew(bellRef, notifCount)
  const { ready, guestEventId, visitor, account } = useAccess()
  const known = useKnownAccounts()

  // instant when the saved tokens still work; otherwise they were revoked
  // elsewhere (that account signed out, or ended) and the sign-in page is the
  // fallback, with the address already typed
  async function switchAccount(entry: KnownAccount, close: () => void) {
    close()
    const err = await switchToAccount(entry.id)
    if (err) { router.push(entry.email ? `/auth/signin?email=${encodeURIComponent(entry.email)}` : '/auth/signin'); return }
    router.push('/home')
  }
  // phones: reading scrolls the header away, scrolling back up recalls it.
  // Desktop keeps it planted (md:translate-y-0 outranks the hide).
  const hidden = useHideOnScroll()
  const chrome = `sticky top-0 z-40 border-b border-border bg-s0/90 backdrop-blur-md transition-transform duration-300 has-[:focus-visible]:translate-y-0 md:translate-y-0 ${hidden ? '-translate-y-full' : 'translate-y-0'}`

  // a visitor's header is the landing page's header — one component, so the two
  // never drift. Until the browser knows who this is, the same bar minus the doors.
  if (visitor || !ready) return <VisitorHeader ready={ready} />
  const myFace = account.face ?? defaultFace(initialsOf(account.name), account.color)

  // the welcome steps: nothing to go to yet, so the bar is the name alone
  if (pathname.startsWith('/welcome')) {
    return (
      <header data-chrome className={chrome}>
        <div className="mx-auto flex h-[54px] max-w-[1240px] items-center px-[22px]">
          <span className="flex items-center">
            <Wordmark className="text-[24.5px] tracking-[.01em]" />
          </span>
        </div>
      </header>
    )
  }

  // a guest's header: the logo goes to the front door like everyone else's (the
  // tab bar and the event page itself are the way back to their event), then the
  // theme (profile is gated) and the one action the rest of the app is asking for
  if (guestEventId) {
    return (
      <header data-chrome className={chrome}>
        <div className="mx-auto flex h-[58px] max-w-[1240px] items-center gap-3 px-[22px]">
          <Link href="/" className="flex items-center">
            <Wordmark className="text-[24.5px] tracking-[.01em]" />
          </Link>
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {/* both doors, worded and weighted exactly as the landing page words them:
                a guest has no account yet, and signing up is the one that keeps their
                answers. Both show at every width, a phone included. */}
            <Link href="/auth/signin" className="flex h-[34px] items-center whitespace-nowrap rounded-full px-[13px] text-[14px] font-medium text-dim hover:bg-s3 hover:text-text">
              Log in
            </Link>
            <Link href="/auth/signin?mode=up" className="flex h-[34px] items-center whitespace-nowrap rounded-full bg-accent px-[14px] text-[14px] font-semibold text-on-accent">
              Sign up
            </Link>
          </div>
        </div>
      </header>
    )
  }

  return (
    <header data-chrome className={chrome}>
      <div className="mx-auto flex h-[54px] max-w-[1240px] items-center gap-[22px] px-[22px]">
        {/* logo — the serif wordmark, on its own */}
        <Link href="/home" className="flex items-center">
          <Wordmark className="text-[24.5px] tracking-[.01em]" />
        </Link>

        {/* nav: the page you are on gets a pencil underline and darker, heavier words */}
        <nav className="hidden items-center gap-[3px] text-[14px] md:flex">
          {TABS.map((t) => {
            const active = pathname === t.href || pathname.startsWith(t.href + '/')
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-[13px] py-2 ${active ? 'font-semibold text-text' : 'font-medium text-dim hover:text-text'}`}
              >
                {active ? <PencilUnderline>{t.label}</PencilUnderline> : <PencilHover>{t.label}</PencilHover>}
              </Link>
            )
          })}
        </nav>

        <div className="flex-1" />

        {/* actions duplicate the mobile bottom tab bar, so on mobile the header is just the logo.
            Always the full form, home included — someone scrolled deep into their list wants a
            new event, not a smooth ride back to the top composer */}
        <Link
          href="/create"
          data-tour="create"
          className="hidden h-[34px] items-center gap-[7px] rounded-full bg-accent px-[14px] text-[14px] font-semibold text-on-accent md:flex"
        >
          <Plus size={17} />
          <span>New plan</span>
        </Link>

        {/* two icons, each meaning what it shows: the bell is alerts, the avatar is you.
            Theme moved into the avatar menu — a header row of icon buttons is noise */}
        {/* wide enough apart that the avatar's hover ring never crowds the bell */}
        <div className="hidden items-center gap-4 md:flex">
          <Link
            href="/notifications"
            aria-label={notifCount > 0 ? `Notifications, ${notifCount} unread` : 'Notifications'}
            title="Notifications"
            className={`relative grid h-[30px] w-[30px] place-items-center rounded-full border ${
              pathname.startsWith('/notifications')
                ? 'border-accent-border bg-accent-bg text-accent-text'
                : 'border-border text-dim hover:text-text'
            }`}
          >
            {/* the bell itself swings when a notification is added; the badge holds still */}
            <Bell ref={bellRef} size={17} />
            {/* how many you haven't looked at — opening the page clears it */}
            {notifCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-on-accent ring-2 ring-s0">
                {notifCount > 9 ? '9+' : notifCount}
              </span>
            )}
          </Link>

          {/* the avatar opens the account menu — the pattern every app trains */}
          {/* the hover and open rings are outlines set out far enough to clear the face's
              shape (an arch's corners reach past a plain circle); the focus ring matches */}
          <span className="contents" style={{ '--ring-gap': `${ringGap(30, 1.5)}px` } as CSSProperties}>
          <Popover
            align="end"
            width={236}
            label="Account menu"
            className="face-ring grid place-items-center rounded-full [-webkit-tap-highlight-color:transparent]"
            trigger={(open) => (
              <span
                title="Account"
                style={{ outlineOffset: 'var(--ring-gap)' }}
                className={`grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full outline-2 ${open ? 'outline-accent-border' : 'outline-transparent hover:outline-border2'}`}
              >
                <FaceSvg face={myFace} color={account.color} size={30} />
              </span>
            )}
          >
            {(close) => {
              const others = known.filter((a) => a.id !== account.id)
              return (
              <>
                {/* identity leads — the menu is "you", everything under it acts as you */}
                <div className="mb-1 border-b border-border px-2.5 pb-2.5 pt-1.5">
                  <div className="text-[13.5px] font-semibold">{account.name}</div>
                  <div className="truncate text-[12px] text-dim">
                    {account.signedIn ? account.email : 'Not logged in'}
                  </div>
                </div>
                {/* every other account this browser has signed into — a quick way back
                    that never touches this account's own session */}
                {others.map((a) => (
                  <PopoverItem
                    key={a.id}
                    onClick={() => { void switchAccount(a, close) }}
                    icon={<FaceSvg face={a.face ?? defaultFace(initialsOf(a.name), a.color)} color={a.color} size={20} />}
                    trailing={a.accessToken ? undefined : 'Signed out'}
                  >
                    <span className="block truncate">{a.name}</span>
                    {a.email && <span className="block truncate text-[11px] text-faint">{a.email}</span>}
                  </PopoverItem>
                ))}
                {account.signedIn && (
                  <PopoverItem href="/auth/signin" onClick={close} icon={<UserRoundPlus size={15} />}>Add another account</PopoverItem>
                )}
                {(others.length > 0 || account.signedIn) && <PopoverSep />}
                <PopoverItem href="/profile" onClick={fromMenu('/profile', close)} icon={<UserRound size={15} />}>Profile</PopoverItem>
                <PopoverItem href="/settings" onClick={fromMenu('/settings', close)} icon={<Settings size={15} />}>Settings</PopoverItem>
                <PopoverSep />
                <PopoverItem href="/help" onClick={fromMenu('/help', close)} icon={<CircleHelp size={15} />}>Help &amp; contact</PopoverItem>
                <PopoverItem href="/about" onClick={fromMenu('/about', close)} icon={<Info size={15} />}>About {APP_NAME}</PopoverItem>
                <PopoverSep />
                {account.signedIn ? (
                  <>
                    <PopoverItem
                      onClick={() => { close(); void signOut().then(() => router.push('/')) }}
                      icon={<LogOut size={15} />}
                      tone="brick"
                    >
                      Log out
                    </PopoverItem>
                    {/* erases it from the switcher too, rather than leaving it signed
                        out there — only offered with another account to fall back to */}
                    {others.length > 0 && (
                      <PopoverItem
                        onClick={() => { close(); void removeAccountFromDevice().then(() => router.push('/')) }}
                        icon={<Trash2 size={15} />}
                        tone="brick"
                      >
                        Remove this account from this device
                      </PopoverItem>
                    )}
                  </>
                ) : (
                  <PopoverItem href="/auth/signin" onClick={close} icon={<LogIn size={15} />}>Log in</PopoverItem>
                )}
              </>
              )
            }}
          </Popover>
          </span>
        </div>
      </div>
    </header>
  )
}
