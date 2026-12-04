import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { api, ApiError } from '../api'
import { useActivityHeartbeat } from './useActivityHeartbeat'
import type { Balance } from './useWallet'
import { WalletContext } from './useWallet'
import tokens from '../assets/casino/wallet.svg'

export function WalletProvider({ client, children }: { client: SupabaseClient | null; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!client)
  const [state, setState] = useState<{ userId: string; balance: Balance }>()
  const [revision, setRevision] = useState(0)
  const token = session?.access_token
  const userId = session?.user.id
  const currentSession = useRef<Session | null>(null)
  const balanceRequest = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!client) return
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => {
      currentSession.current = next
      setSession(next)
      setReady(true)
      if (!next) {
        balanceRequest.current?.abort()
        setState(undefined)
      }
    })
    return () => subscription.unsubscribe()
  }, [client])

  const readBalance = useCallback(() => {
    const current = currentSession.current
    if (!userId || current?.user.id !== userId) return
    balanceRequest.current?.abort()
    const request = new AbortController()
    balanceRequest.current = request
    api<{ balance: Balance }>('/wallet', current.access_token, { signal: request.signal })
      .then(({ balance }) => {
        if (!request.signal.aborted) setState({ userId, balance })
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted && error instanceof ApiError && error.status === 401) setState(undefined)
      })
  }, [userId])

  const refresh = useCallback(() => {
    if (!userId || currentSession.current?.user.id !== userId) return
    readBalance()
    setRevision((value) => value + 1)
  }, [readBalance, userId])

  useEffect(() => {
    readBalance()
    window.addEventListener('focus', readBalance)
    return () => {
      balanceRequest.current?.abort()
      window.removeEventListener('focus', readBalance)
    }
  }, [readBalance, token])

  const presence = useActivityHeartbeat(userId, token, refresh)
  const balance = state?.userId === userId ? state?.balance : undefined

  return (
    <WalletContext.Provider value={{ token, userId, ready, balance, revision, refresh }}>
      {token && (
        <header className="flex flex-wrap items-center justify-between gap-2 bg-[#20172d] px-5 py-3 text-sm text-[#fff3e0]">
          <div className="flex items-center gap-2">
            <img src={tokens} alt="" width="26" height="26" />
            <strong>{balance === undefined ? 'Solde indisponible' : `Solde · ${balance} jetons fictifs`}</strong>
          </div>
          {presence.active && presence.seconds !== null && (
            <span>{presence.seconds > 0 ? `Présence validée dans ${presence.seconds} s` : 'Validation de la présence…'}</span>
          )}
          <span role="status">{presence.reward > 0 ? `+${presence.reward} jetons` : ''}</span>
        </header>
      )}
      {children}
    </WalletContext.Provider>
  )
}
