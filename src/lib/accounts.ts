// Switching between accounts on one device.
// Supabase keeps exactly one session per browser client, so there is no such thing
// as two accounts signed in at once here — "switching" means hot-swapping the
// client's tokens for ones saved earlier. Every account this browser has signed
// into gets a row, refreshed on every sign-in and token refresh (see startAuth in
// lib/session); switching calls setSession() with a row's tokens, which the same
// onAuthStateChange listener then turns into the usual account-changed update
// everywhere else in the app — the header, the menu, every page that reads
// useAccount() repaints on its own.

import { supabase, backendOn } from './db'
import { writeLocal } from './local'
import type { Account } from './session'

export type KnownAccount = {
  id: string
  name: string
  email?: string
  color: Account['color']
  face?: Account['face']
  accessToken: string
  refreshToken: string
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

/** Drop the device's shortcut to an account — its own sign-out, or its end. */
export function forgetKnownAccount(id: string): void {
  if (typeof window === 'undefined') return
  writeAll(readAll().filter((a) => a.id !== id))
}

/** Make a saved account the active one. Its tokens may since have been revoked —
 *  that account signed out, or ended — and then this fails and forgets it, so the
 *  caller can fall back to a plain sign-in. */
export async function switchToAccount(id: string): Promise<string | null> {
  if (!backendOn) return 'Switching accounts needs a backend.'
  const entry = readAll().find((a) => a.id === id)
  if (!entry) return 'That account is no longer on this device.'
  const { error } = await supabase!.auth.setSession({ access_token: entry.accessToken, refresh_token: entry.refreshToken })
  if (error) { forgetKnownAccount(id); return error.message }
  return null
}
