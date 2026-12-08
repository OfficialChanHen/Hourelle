import { describe, expect, it } from 'vitest'
import { idleState } from '@/lib/idle'

describe('idleState', () => {
  const warn = 1000, out = 500 // small numbers, easy to reason about

  it('is active before the warn threshold, counting down to the ask', () => {
    expect(idleState(0, warn, out)).toEqual({ phase: 'active', remainingMs: 1000 })
    expect(idleState(999, warn, out)).toEqual({ phase: 'active', remainingMs: 1 })
  })

  it('switches to warning right at the threshold, counting down to sign-out', () => {
    expect(idleState(1000, warn, out)).toEqual({ phase: 'warning', remainingMs: 500 })
    expect(idleState(1499, warn, out)).toEqual({ phase: 'warning', remainingMs: 1 })
  })

  it('expires once the warning window runs out, and stays expired after', () => {
    expect(idleState(1500, warn, out)).toEqual({ phase: 'expired', remainingMs: 0 })
    expect(idleState(100_000, warn, out)).toEqual({ phase: 'expired', remainingMs: 0 })
  })
})
