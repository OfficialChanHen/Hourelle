/* ── signed out for being away ──
   A signed-in account left untouched for a while is asked if it is still there before
   it is signed out, so a shared or unlocked device does not stay open indefinitely.
   The state machine is the pure part (tested below); <IdleTimeout> only wires it to
   real time and real activity. A guest is device-local and never signed in, so this
   never applies to one. */

export const IDLE_WARN_AFTER_MS = 15 * 60_000 // quiet time before the "still there?" ask
export const IDLE_SIGNOUT_AFTER_MS = 60_000 // how long the ask waits for an answer

export type IdlePhase = 'active' | 'warning' | 'expired'
export type IdleState = { phase: IdlePhase; remainingMs: number }

/** Where the idle clock stands, from how long it has been since the last activity.
 *  `remainingMs` is the time left until the next change: until the ask appears while
 *  active, until sign-out while it is up, zero once expired. */
export function idleState(
  idleMs: number,
  warnAfter = IDLE_WARN_AFTER_MS,
  signOutAfter = IDLE_SIGNOUT_AFTER_MS,
): IdleState {
  if (idleMs < warnAfter) return { phase: 'active', remainingMs: warnAfter - idleMs }
  const expireAt = warnAfter + signOutAfter
  if (idleMs < expireAt) return { phase: 'warning', remainingMs: expireAt - idleMs }
  return { phase: 'expired', remainingMs: 0 }
}
