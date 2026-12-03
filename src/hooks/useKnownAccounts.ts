'use client'

// Re-render a component whenever the device's remembered-account list changes,
// or the active account does (switching changes who counts as "the others").

import { useEffect, useState } from 'react'
import { KNOWN_ACCOUNTS_CHANGED, knownAccounts, type KnownAccount } from '@/lib/accounts'
import { ACCOUNT_CHANGED } from '@/lib/session'

export function useKnownAccounts(): KnownAccount[] {
  const [list, setList] = useState<KnownAccount[]>([])
  useEffect(() => {
    const sync = () => setList(knownAccounts())
    sync()
    window.addEventListener(KNOWN_ACCOUNTS_CHANGED, sync)
    window.addEventListener(ACCOUNT_CHANGED, sync)
    return () => {
      window.removeEventListener(KNOWN_ACCOUNTS_CHANGED, sync)
      window.removeEventListener(ACCOUNT_CHANGED, sync)
    }
  }, [])
  return list
}
