import { useRef, useState } from 'react'
import { api, ApiError } from '../api'
import { useDuck } from '../hooks/useDuck'
import { tabStorage } from '../storage'
import { useWallet } from '../wallet/useWallet'
import { museumError } from './useMuseumData'
import type { Opening } from './types'

interface Attempt {
  id: string
  quote: string
}

function savedAttempt(key: string): Attempt | null {
  const value = tabStorage.get(key)
  if (!value) return null
  const [id, quote] = value.split(':')
  return /^[\da-f-]{36}$/i.test(id) && /^[\da-f]{64}$/.test(quote) ? { id, quote } : null
}

export function useCaseOpening(caseId: string, updateCase: () => void) {
  const { token, userId, refresh } = useWallet()
  const { react } = useDuck()
  const key = `museum-opening:${userId}:${caseId}`
  const [attempt, setAttempt] = useState(() => savedAttempt(key))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Opening>()
  const requestInFlight = useRef(false)

  async function open(quote: string) {
    if (!token || requestInFlight.current) return
    const next = attempt ?? { id: crypto.randomUUID(), quote }
    requestInFlight.current = true
    setAttempt(next)
    tabStorage.set(key, `${next.id}:${next.quote}`)
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      const opening = await api<Opening>(`/cases/${encodeURIComponent(caseId)}/open`, token, {
        method: 'POST',
        signal: AbortSignal.timeout(10_000),
        headers: { 'Content-Type': 'application/json', 'If-Match': `"${next.quote}"` },
        body: JSON.stringify({ idempotency_key: next.id }),
      })
      tabStorage.remove(key)
      setAttempt(null)
      setResult(opening)
      refresh()
      updateCase()
    } catch (failure) {
      setError(museumError(failure))
      if (failure instanceof ApiError && failure.detail === 'insufficient_balance') react('insufficient_balance')
      if (failure instanceof ApiError && failure.status < 500 && failure.status !== 401
          && failure.detail !== 'transaction_conflict') {
        tabStorage.remove(key)
        setAttempt(null)
        updateCase()
        refresh()
      }
    } finally {
      requestInFlight.current = false
      setBusy(false)
    }
  }

  return { open, pending: Boolean(attempt), busy, error, result, dismiss: () => setResult(undefined) }
}
