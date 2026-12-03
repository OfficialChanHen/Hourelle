'use client'

import { Suspense, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowLeft, CalendarRange, Check, Loader2, MailCheck, TriangleAlert } from 'lucide-react'
import { useGuestMode } from '@/hooks/useGuestMode'
import { backendOn, supabase } from '@/lib/db'
import { needsWelcome } from '@/lib/plan'
import { EMAIL_TAKEN, hasSession, recordLegalAcceptance, resendSignupCode, sendPasswordReset, signInWithEmail, signInWithGoogle, signInWithMicrosoft, signUpWithEmail } from '@/lib/session'
import { verifyHref } from '@/lib/verify-code'
import { LegalGate, LegalSheet } from '@/components/LegalGate'
import { LEGAL_VERSION, type LegalKey } from '@/content/legal'
import { isEmail } from '@/lib/forgiving'
import { passwordProblem } from '@/lib/password'
import { PasswordField } from '@/components/ui/PasswordField'
import { PasswordRules } from '@/components/ui/PasswordRules'
import { Wordmark } from '@/components/ui/Wordmark'
import { APP_NAME } from '@/lib/brand'
import { lastInvite } from '@/lib/nav'
import { localPath } from '@/lib/local-path'

/* ── log in, sign up, or ask for a new password ──
   Split like the sign-in pages people know: the form on the left, the pitch on the
   right in the signature green. The Timeld account leads because it finishes without
   leaving the page; Google sits under the divider. Guests never need this screen at
   all, an invite link works without an account. */

// sessionStorage has no change event within a tab; read once is enough here
const noStore = () => () => {}

const BENEFITS = [
  'Host plans and watch replies come in',
  'Keep every plan on your phone and laptop',
  'Get reminders before deadlines and the day itself',
  'Fill in when you are free straight from your calendar',
]

/* the four squares, in Microsoft's own colours: a logo, not a palette */
function MicrosoftMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 21 21" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  )
}

const GoogleG = () => (
  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

type Mode = 'in' | 'up' | 'forgot'

const COPY: Record<Mode, { title: string; sub: string; action: string }> = {
  in: { title: 'Welcome back', sub: 'Log in to keep planning together.', action: 'Log in' },
  up: { title: 'Sign up', sub: 'It takes a minute, and your plans follow you everywhere.', action: 'Continue' },
  forgot: { title: 'Reset your password', sub: 'We will email you a link to set a new one.', action: 'Send the link' },
}

// useSearchParams on a statically rendered page needs a Suspense boundary above it,
// or the whole page bails out of prerendering; the boundary is the page's only job
export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <SignInForm />
    </Suspense>
  )
}

function SignInForm() {
  const root = useRef<HTMLDivElement>(null)
  const router = useRouter()
  // ?mode=up lands straight on the create-account form — the header's door goes there
  const params = useSearchParams()
  const wanted = params.get('mode')
  // an invite page that found the email belongs to an account sends the person here
  // with the address typed and the way back; only our own paths are followed
  const rawNext = params.get('next') ?? ''
  const askedNext = localPath(rawNext)
  // a visitor who came from an invite lands back on it, whichever door they took
  const invite = useSyncExternalStore(noStore, lastInvite, () => null)
  const next = askedNext ?? invite ?? '/home'
  const [mode, setMode] = useState<Mode>(wanted === 'up' ? 'up' : 'in')
  // sign-up is two steps: account details first, then the two documents — read to
  // the end and both boxes ticked — right before the account is actually created
  const [step, setStep] = useState<'account' | 'legal'>('account')
  const [legalOk, setLegalOk] = useState(false)
  // set when Google/Microsoft was clicked before the documents were agreed to: the
  // legal step's button finishes that sign-in instead of the email one
  const [pendingOAuth, setPendingOAuth] = useState<'google' | 'microsoft' | null>(null)
  // a document opened from the "By continuing" line, over the form
  const [reading, setReading] = useState<LegalKey | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState(() => params.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  // a field's problem stays quiet until its first blur, then updates live so
  // correcting it clears the error right away instead of waiting for another blur
  const [touched, setTouched] = useState<Partial<Record<'name' | 'email' | 'password' | 'confirm', boolean>>>({})
  const [attempted, setAttempted] = useState(false) // a Continue click with something still wrong: show every error at once
  const [busy, setBusy] = useState<'google' | 'microsoft' | 'email' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null) // check your mail, in both senses
  const guestEventId = useGuestMode()
  // the way back: where they were sent from, a guest's own plan, the invite they
  // were looking at, or else the front door
  const backHref = askedNext?.startsWith('/events/') ? askedNext
    : guestEventId ? `/events/${guestEventId}`
    : invite ?? '/'
  const backLabel = backHref.includes('/join') ? 'Back to the invite' : backHref.startsWith('/events/') ? 'Back to your plan' : 'Back to the app'

  useGSAP(() => {
    gsap.fromTo(root.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out' })
  }, [])

  function go(next: Mode) {
    setMode(next); setError(null); setNote(null); setConfirm('')
    setStep('account'); setPendingOAuth(null); setTouched({}); setAttempted(false)
    if (next === 'forgot') setPassword('')
  }

  async function clickOAuth(provider: 'google' | 'microsoft') {
    // signing up: Google/Microsoft still needs the documents agreed to first, just
    // not the typed fields — jump to the legal step and finish this once it is ticked
    if (mode === 'up' && !legalOk) { setPendingOAuth(provider); setStep('legal'); return }
    if (provider === 'google') await google(); else await microsoft()
  }

  async function google() {
    setError(null); setBusy('google')
    if (mode === 'up') recordLegalAcceptance(LEGAL_VERSION)
    // on success the browser leaves for Google and never comes back to this line
    const err = await signInWithGoogle(next)
    if (err) { setError(err); setBusy(null) }
  }
  async function microsoft() {
    setError(null); setBusy('microsoft')
    if (mode === 'up') recordLegalAcceptance(LEGAL_VERSION)
    const err = await signInWithMicrosoft(next)
    if (err) { setError(err); setBusy(null) }
  }

  // the first problem with a field, or null once it is fine — the same checks
  // whether shown live, on blur, or on a Continue click
  function nameError() { return name.trim() ? null : 'Enter your name.' }
  function emailError() {
    const v = email.trim()
    if (!v) return 'Enter your email address.'
    return isEmail(v) ? null : 'Enter a valid email address.'
  }
  function confirmError() {
    if (!confirm) return 'Confirm your password.'
    return confirm === password ? null : "Both passwords need to match."
  }
  function blur(field: 'name' | 'email' | 'password' | 'confirm') {
    setTouched((t) => (t[field] ? t : { ...t, [field]: true }))
  }
  // a field's error only shows once it has been left once, or everything is showing
  // after a failed Continue/submit — never while it is still being typed the first time
  function shown(field: 'name' | 'email' | 'password' | 'confirm', err: string | null) {
    return (touched[field] || attempted) ? err : null
  }

  async function doEmailSignup() {
    setError(null); setBusy('email')
    recordLegalAcceptance(LEGAL_VERSION)
    const err = await signUpWithEmail(email.trim(), password, name)
    if (err) { setError(err); setBusy(null); return }
    // with email confirmation on, sign-up returns no session and the account is
    // only real once the link is clicked; with it off, we are already signed in
    // a fresh account goes through the welcome steps first, then on to wherever it was headed
    // with it on, the code in the mail is typed on the next page
    if (await hasSession()) router.replace(`/welcome?next=${encodeURIComponent(next)}`)
    else router.push(`${verifyHref(email.trim(), next)}&sent=1`)
  }

  // sign-up, step one: the typed fields only check once Continue is pressed (or a
  // field is left), never while a value is still being typed for the first time
  async function continueAccount(e: React.FormEvent) {
    e.preventDefault()
    setAttempted(true)
    if (nameError() || emailError() || passwordProblem(password) || confirmError()) return
    // already agreed in an earlier pass through this form (e.g. after Back): no
    // need to make them tick the same two boxes again
    if (legalOk) { await doEmailSignup(); return }
    setPendingOAuth(null)
    setStep('legal')
  }

  // sign-up, step two: the documents are ticked, so finish whichever sign-in method asked for them
  async function finishLegal() {
    if (pendingOAuth) { await clickOAuth(pendingOAuth); return }
    await doEmailSignup()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setNote(null); setBusy('email')

    if (mode === 'forgot') {
      const err = await sendPasswordReset(email.trim())
      setBusy(null)
      if (err) { setError(err); return }
      // the same answer either way, so this never reveals who has an account
      setNote(`If ${email.trim()} has an account, a link to set a new password is on its way.`)
      return
    }

    const err = await signInWithEmail(email.trim(), password)
    // an account that never finished confirming gets a fresh code and the page to type it
    if (err && /not confirmed/i.test(err)) {
      const again = await resendSignupCode(email.trim())
      router.push(`${verifyHref(email.trim(), next)}${again ? '' : '&sent=1'}`)
      return
    }
    if (err) { setError(err); setBusy(null); return }
    // an account confirmed by email and signed into here for the first time has not
    // been through the welcome steps yet; the link it was confirmed with may have been
    // opened on another device, or the steps closed half way
    const user = backendOn ? (await supabase!.auth.getUser()).data.user : null
    router.replace(user && needsWelcome(user) ? `/welcome?next=${encodeURIComponent(next)}` : next)
  }

  const canSubmit = mode === 'forgot' ? !!email.trim() : mode === 'in' ? !!email.trim() && password.length > 0 : true

  const copy = COPY[mode]
  const legalStep = mode === 'up' && step === 'legal'

  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <div ref={root} className="w-full max-w-[860px]">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-s1 shadow-soft md:grid-cols-[1.05fr_0.95fr]">
          {/* ── the form ── */}
          <div className="p-7 sm:p-9">
            <Link href={backHref} className="flex w-fit items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-accent text-on-accent">
                <CalendarRange size={16} />
              </span>
              <Wordmark className="text-[21px] tracking-[-0.01em]" />
            </Link>

            {mode === 'up' && (
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[.13em] text-faint">
                Step {legalStep ? 2 : 1} of 2 · {legalStep ? 'Privacy & terms' : 'Account details'}
              </p>
            )}
            <h1 className={`font-serif font-normal text-[31px] leading-[1.05] tracking-[-0.01em] ${mode === 'up' ? 'mt-1.5' : 'mt-7'}`}>{copy.title}</h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-dim">
              {legalStep ? 'Last step. Read each one, then create your account.' : copy.sub}
            </p>

            {legalStep ? (
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button" onClick={() => setStep('account')}
                  className="flex w-fit items-center gap-1.5 text-[12.5px] font-semibold text-dim hover:text-text"
                >
                  <ArrowLeft size={13} /> Back
                </button>
                <LegalGate onChange={setLegalOk} />
                <button
                  type="button" onClick={finishLegal} disabled={!legalOk || busy !== null}
                  className="mt-1 flex h-11 items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-semibold text-on-accent disabled:opacity-40"
                >
                  {busy && <Loader2 size={16} className="animate-spin" />}
                  {pendingOAuth ? `Continue with ${pendingOAuth === 'google' ? 'Google' : 'Microsoft'}` : 'Create account'}
                </button>
              </div>
            ) : (
            <>
              {mode === 'up' && (
                <div className="mt-6 flex flex-col gap-2.5">
                  {/* the fast path first; it still needs the documents agreed to, just not these typed fields */}
                  <button
                    type="button" onClick={() => clickOAuth('google')} disabled={busy !== null}
                    className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-border2 bg-s1 text-[14px] font-semibold hover:bg-s2 disabled:opacity-60"
                  >
                    {busy === 'google' ? <Loader2 size={16} className="animate-spin" /> : <GoogleG />}
                    Continue with Google
                  </button>
                  <button
                    type="button" onClick={() => clickOAuth('microsoft')} disabled={busy !== null}
                    className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-border2 bg-s1 text-[14px] font-semibold hover:bg-s2 disabled:opacity-60"
                  >
                    {busy === 'microsoft' ? <Loader2 size={16} className="animate-spin" /> : <MicrosoftMark />}
                    Continue with Microsoft
                  </button>
                  <div className="my-1.5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[.13em] text-faint">
                    <span className="h-px flex-1 bg-border" /> or sign up with email <span className="h-px flex-1 bg-border" />
                  </div>
                </div>
              )}
              <form onSubmit={mode === 'up' ? continueAccount : submit} className={mode === 'up' ? 'flex flex-col gap-2' : 'mt-6 flex flex-col gap-2'}>
                {mode === 'up' && (
                  <>
                    <label htmlFor="signin-name" className="text-[12.5px] font-semibold text-dim">Your name</label>
                    <input
                      id="signin-name" type="text" autoComplete="name" value={name}
                      onChange={(e) => setName(e.target.value)} onBlur={() => blur('name')}
                      aria-invalid={!!shown('name', nameError()) || undefined}
                      aria-describedby={shown('name', nameError()) ? 'signin-name-err' : undefined}
                      className={`h-11 rounded-[10px] border bg-s0 px-3.5 text-[14px] outline-none ${
                        shown('name', nameError()) ? 'border-brick focus:border-brick' : 'border-border focus:border-accent'
                      }`}
                    />
                    {shown('name', nameError()) && <p id="signin-name-err" className="text-[12px] text-brick-text">{nameError()}</p>}
                  </>
                )}

                <label htmlFor="signin-email" className={mode === 'up' ? 'mt-1 text-[12.5px] font-semibold text-dim' : 'text-[12.5px] font-semibold text-dim'}>Email</label>
                <input
                  id="signin-email" type="email" autoComplete="email" inputMode="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} onBlur={() => blur('email')} placeholder="you@example.com"
                  aria-invalid={(mode === 'up' && !!shown('email', emailError())) || undefined}
                  aria-describedby={mode === 'up' && shown('email', emailError()) ? 'signin-email-err' : undefined}
                  className={`h-11 rounded-[10px] border bg-s0 px-3.5 text-[14px] outline-none placeholder:text-faint ${
                    mode === 'up' && shown('email', emailError()) ? 'border-brick focus:border-brick' : 'border-border focus:border-accent'
                  }`}
                />
                {mode === 'up' && shown('email', emailError()) && <p id="signin-email-err" className="text-[12px] text-brick-text">{emailError()}</p>}

                {mode !== 'forgot' && (
                  <PasswordField
                    id="signin-password"
                    label="Password"
                    value={password}
                    onChange={setPassword}
                    onBlur={() => blur('password')}
                    autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                    invalid={mode === 'up' ? !!shown('password', passwordProblem(password)) : undefined}
                    right={mode === 'in' ? (
                      <button type="button" onClick={() => go('forgot')} className="text-[12.5px] font-semibold text-accent-text hover:underline">
                        Forgot password?
                      </button>
                    ) : undefined}
                    // the rule stays on screen while you type, which a placeholder cannot do
                    hint={mode === 'up' ? <PasswordRules value={password} /> : undefined}
                  />
                )}

                {mode === 'up' && (
                  <PasswordField
                    id="signin-confirm"
                    label="Confirm password"
                    value={confirm}
                    onChange={setConfirm}
                    onBlur={() => blur('confirm')}
                    autoComplete="new-password"
                    invalid={!!shown('confirm', confirmError())}
                    hint={shown('confirm', confirmError()) ? <p className="text-[12px] text-brick-text">{confirmError()}</p> : undefined}
                  />
                )}

                <button
                  type="submit" disabled={(mode !== 'up' && !canSubmit) || busy !== null}
                  className="mt-2 flex h-11 items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-semibold text-on-accent disabled:opacity-40"
                >
                  {busy === 'email' && <Loader2 size={16} className="animate-spin" />}
                  {copy.action}
                </button>
              </form>
            </>
            )}

            <p className="mt-3.5 text-[13px] text-dim">
              {mode === 'forgot' ? (
                <>Remembered it? <button type="button" onClick={() => go('in')} className="font-semibold text-accent-text hover:underline">Back to log in</button></>
              ) : mode === 'in' ? (
                <>New here? <button type="button" onClick={() => go('up')} className="font-semibold text-accent-text hover:underline">Sign up</button></>
              ) : (
                <>Already have an account? <button type="button" onClick={() => go('in')} className="font-semibold text-accent-text hover:underline">Log in</button></>
              )}
            </p>

            {mode === 'in' && (
              <>
                <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[.13em] text-faint">
                  <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                </div>

                <button
                  type="button"
                  onClick={() => clickOAuth('google')}
                  disabled={busy !== null}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-border2 bg-s1 text-[14px] font-semibold hover:bg-s2 disabled:opacity-60"
                >
                  {busy === 'google' ? <Loader2 size={16} className="animate-spin" /> : <GoogleG />}
                  Continue with Google
                </button>
                <button
                  type="button"
                  onClick={() => clickOAuth('microsoft')}
                  disabled={busy !== null}
                  className="mt-2.5 flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-border2 bg-s1 text-[14px] font-semibold hover:bg-s2 disabled:opacity-60"
                >
                  {busy === 'microsoft' ? <Loader2 size={16} className="animate-spin" /> : <MicrosoftMark />}
                  Continue with Microsoft
                </button>
              </>
            )}

            {note && (
              <div className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-teal-border bg-teal-bg px-3.5 py-3">
                <MailCheck size={15} className="mt-0.5 flex-none text-teal-text" />
                <p className="text-[12.5px] leading-[1.55] text-teal-text">{note}</p>
              </div>
            )}

            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-brick-border bg-brick-bg px-3.5 py-3">
                <TriangleAlert size={15} className="mt-0.5 flex-none text-brick-text" />
                <div className="min-w-0 text-[12.5px] leading-[1.55] text-brick-text">
                  {error === EMAIL_TAKEN ? (
                    // the address is taken: the log-in form is the answer, with the
                    // address carried over. Google is added to an account from the
                    // profile page, never by signing up a second time
                    <>
                      <p>{error} Log in with it, or ask for a new password if you have forgotten yours.</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        <button type="button" onClick={() => go('in')} className="font-semibold underline underline-offset-2">Log in with this email</button>
                        <button type="button" onClick={() => go('forgot')} className="font-semibold underline underline-offset-2">Reset the password</button>
                      </div>
                    </>
                  ) : error}
                </div>
              </div>
            )}

            {!backendOn && (
              <p className="mt-4 rounded-[10px] border border-border bg-s0 px-3.5 py-3 text-[12.5px] leading-[1.55] text-dim">
                No backend is configured, so accounts are switched off. Everything in {APP_NAME} still works without one.
              </p>
            )}

            {/* signing up ticks the boxes above; logging in agrees by continuing, with
                both documents a tap away over the form */}
            {mode !== 'up' && (
              <p className="mt-5 text-[11.5px] leading-[1.6] text-faint">
                By continuing you agree to the{' '}
                <button type="button" onClick={() => setReading('terms')} className="font-semibold text-accent-text underline underline-offset-2 hover:text-accent">Terms</button>
                {' '}and the{' '}
                <button type="button" onClick={() => setReading('privacy')} className="font-semibold text-accent-text underline underline-offset-2 hover:text-accent">Privacy Policy</button>.
              </p>
            )}
            {reading && <LegalSheet k={reading} onClose={() => setReading(null)} />}

            <Link href={backHref} className="mt-6 flex w-fit items-center gap-1.5 text-[13px] font-semibold text-accent-text hover:underline">
              <ArrowLeft size={14} /> {backLabel}
            </Link>
          </div>

          {/* ── the pitch, in the signature green ── */}
          <div className="hidden flex-col justify-between bg-accent p-9 text-on-accent md:flex">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.15em] opacity-70">Why an account</p>
              <p className="mt-3 font-serif font-normal text-[30px] leading-[1.12] tracking-[-0.01em]">
                Find the hour everyone can meet.
              </p>
            </div>
            <ul className="flex flex-col gap-3.5">
              {BENEFITS.map((b) => (
                <li key={b} className="flex items-start gap-3 text-[13.5px] leading-[1.5]">
                  <span className="mt-px grid h-[18px] w-[18px] flex-none place-items-center rounded-full border border-[rgba(248,245,236,.4)] bg-[rgba(248,245,236,.14)]">
                    <Check size={11} />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
            <p className="border-t border-[rgba(248,245,236,.25)] pt-4 text-[12.5px] leading-[1.6] opacity-80">
              Invited to something? You don&apos;t need any of this. Open the invite link and add your name.
            </p>
          </div>
        </div>

        {/* the guest path never comes through here, say so where phones can see it too */}
        <p className="mt-4 text-center text-[12.5px] leading-[1.55] text-dim md:hidden">
          {invite ? (
            <>You don&apos;t need an account for an invite. <Link href={invite} className="font-semibold text-accent-text hover:underline">Go back and add your name</Link>.</>
          ) : (
            <>Here from an invite link? You don&apos;t need an account. Open the link again and just add your name.</>
          )}
        </p>
      </div>
    </div>
  )
}
