// Switching between accounts on one device.
// Supabase keeps exactly one session per browser client, so there is no such thing
// as two accounts signed in at once here — "switching" means hot-swapping the
// client's tokens for ones saved earlier. Every account this browser has signed
// into gets a row, refreshed on every sign-in and token refresh (see startAuth in
// lib/session); switching calls setSession() with a row's tokens, which the same
// onAuthStateChange listener then turns into the usual account-changed update
// everywhere else in the app — the header, the menu, every page that reads
// useAccount() repaints on its own.
//
// Signing out of an account (lib/session's signOut, signOutEverywhere) clears its
// tokens but keeps its row — the way Google's switcher leaves a signed-out profile
// in the picker rather than erasing it. It shows up here with no accessToken, and
// switching to it falls straight through to a plain, pre-filled sign-in. The device's
// memory of it is separate from the account itself: nothing here ever reaches another
// device, and removing it (forgetKnownAccount) only ever touches this browser.

import { supabase, backendOn } from './db'
import { writeLocal } from './local'
import type { Account } from './session'

export type KnownAccount = {
  id: string
  name: string
  email?: string
  color: Account['color']
  face?: Account['face']
  // present only while this account can be switched to instantly; absent once it
  // has signed out (here, or everywhere) until it signs in again
  accessToken?: string
  refreshToken?: string
  lastUsed: number
}

const KEY = 'hourelle.known-accounts'
// a pile, not a list: more than a handful of doors on one device is its own kind
// of clutter, and the least recently used one is the one nobody would miss
const MAX_ACCOUNTS = 5
export const KNOWN_ACCOUNTS_CHANGED = 'hourelle:known-accounts-changed'

function readAll(): KnownAccount[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as KnownAccount[]) : []
  } catch {
    return []
  }
}

function writeAll(list: KnownAccount[]): void {
  writeLocal(KEY, JSON.stringify(list))
  window.dispatchEvent(new Event(KNOWN_ACCOUNTS_CHANGED))
}

/** Every account this browser has signed into, most recently used first. */
export function knownAccounts(): KnownAccount[] {
  return readAll().sort((a, b) => b.lastUsed - a.lastUsed)
}

/** Keep this account's place in the list current. Called on every sign-in and
 *  token refresh, so its tokens are never more than an hour stale. */
export function rememberKnownAccount(acc: Account, accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return
  const list = readAll().filter((a) => a.id !== acc.id)
  list.unshift({
    id: acc.id, name: acc.name, email: acc.email, color: acc.color, face: acc.face,
    accessToken, refreshToken, lastUsed: Date.now(),
  })
  writeAll(list.slice(0, MAX_ACCOUNTS))
}

/** This account just signed out — drop its tokens but keep it in the picker, signed
 *  out, so it is still there to switch back to (a fresh sign-in, not an instant one). */
export function clearKnownAccountSession(id: string): void {
  if (typeof window === 'undefined') return
  const list = readAll()
  const i = list.findIndex((a) => a.id === id)
  if (i === -1) return
  list[i] = { ...list[i], accessToken: undefined, refreshToken: undefined }
  writeAll(list)
}

/** Erase an account from this device's picker entirely — its own ask ("Remove this
 *  account"), or the account itself ending. Unlike signing out, there is nothing
 *  left to switch back to; it would need to be signed into again from scratch. */
export function forgetKnownAccount(id: string): void {
  if (typeof window === 'undefined') return
  writeAll(readAll().filter((a) => a.id !== id))
}

/** Make a saved account the active one. Fails when it has no tokens (signed out) or
 *  they were revoked elsewhere (that account signed out, or ended) — the second case
 *  clears them the same way a sign-out would, rather than erasing the account from
 *  the picker. Either way the caller falls back to a plain, pre-filled sign-in. */
export async function switchToAccount(id: string): Promise<string | null> {
  if (!backendOn) return 'Switching accounts needs a backend.'
  const entry = readAll().find((a) => a.id === id)
  if (!entry) return 'That account is no longer on this device.'
  if (!entry.accessToken || !entry.refreshToken) return 'Log in again to switch to this account.'
  const { error } = await supabase!.auth.setSession({ access_token: entry.accessToken, refresh_token: entry.refreshToken })
  if (error) { clearKnownAccountSession(id); return error.message }
  return null
}

/** After the current account ends here — removed from this device, or deleted
 *  outright — fall into whichever other account on this device can still be
 *  switched to instantly, most recently used first, rather than landing as a
 *  visitor when there is no need to. The account that just ended is never a
 *  candidate: by the time this runs it has already lost its tokens, or its row
 *  entirely. True once a switch actually lands. */
export async function switchToNextAccount(): Promise<boolean> {
  const next = knownAccounts().find((a) => a.accessToken)
  if (!next) return false
  return (await switchToAccount(next.id)) === null
}
