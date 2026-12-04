import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api'
import { useDuck } from '../hooks/useDuck'
import { tabStorage } from '../storage'
import { useWallet } from '../wallet/useWallet'
import { activeRound, placeBet, readRound, sendAction } from './casinoApi'
import type { Bet, GameAction, Round } from './casinoApi'

const messages: Record<string, string> = {
  insufficient_balance: 'Solde insuffisant pour cette mise.',
  game_already_running: 'Une partie est déjà en cours. Rechargez son état.',
  game_finished: 'Cette partie est terminée. Rechargez son résultat.',
  game_state_changed: 'La partie a évolué. Rechargez son état.',
  game_rate_limited: 'Patientez un instant avant cette action.',
  invalid_game_options: 'Vérifiez les options de jeu.',
  invalid_plinko_stake: 'La mise totale doit se répartir en tepicoins entiers entre les billes.',
}

export function gameError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Session expirée. Reconnectez-vous au musée.'
    if (messages[error.detail]) return messages[error.detail]
  }
  return 'Le casino est temporairement inaccessible.'
}

type Pending = { bet: Bet } | { id: string; action: GameAction; operationId: string }

export function useCasinoGame(game: string, persistent: boolean) {
  const { token, userId, refresh } = useWallet()
  const { react } = useDuck()
  const key = `museum-casino:${userId}:${game}`
  const [round, setRound] = useState<Round | null>(null)
  const [pending, setPending] = useState<Pending | null>(() => {
    const saved = tabStorage.get(key)
    try {
      return saved ? JSON.parse(saved) as Pending : null
    } catch {
      return null
    }
  })
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(persistent && !!token)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [syncError, setSyncError] = useState('')
  const inFlight = useRef(false)
  const epoch = useRef(0)
  const mounted = useRef(false)
  const refreshWallet = useRef(refresh)
  const startedOperation = useRef<string>(undefined)
  const reportedRound = useRef<string>(undefined)
  const reportResult = useCallback((result: Round) => {
    if (result.status === 'RUNNING' || reportedRound.current === result.id) return
    reportedRound.current = result.id
    const net = result.payout - result.stake
    react(net > 0 ? 'game_won' : net < 0 ? 'game_lost' : 'game_draw')
  }, [react])

  useEffect(() => {
    refreshWallet.current = refresh
  }, [refresh])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const runningId = round?.status === 'RUNNING' ? round.id : null

  useEffect(() => {
    if (!token || !persistent) return
    const controller = new AbortController()
    const version = epoch.current
    const savedId = tabStorage.get(`${key}:round`)
    const request = activeRound(game, token, controller.signal).then((active) => {
      if (active || !savedId) return active
      return readRound(savedId, token, controller.signal).catch((failure: unknown) => {
        if (!(failure instanceof ApiError) || failure.status !== 404) throw failure
        tabStorage.remove(`${key}:round`)
        return null
      })
    })
    request.then((current) => {
      if (controller.signal.aborted || version !== epoch.current) return
      setError('')
      if (current) {
        setRound(current)
        if (current.status === 'RUNNING') tabStorage.set(`${key}:round`, current.id)
        if (reload > 0) reportResult(current)
      }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && version === epoch.current) setError(gameError(failure))
    }).finally(() => {
      if (!controller.signal.aborted) setChecking(false)
    })
    return () => controller.abort()
  }, [game, key, persistent, reload, reportResult, token])

  useEffect(() => {
    if (game !== 'crash' || !token || !runningId) return
    const controller = new AbortController()
    const id = runningId
    const accessToken = token
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      const currentEpoch = epoch.current
      try {
        const next = await readRound(id, accessToken, controller.signal)
        if (controller.signal.aborted || currentEpoch !== epoch.current || inFlight.current) return
        setSyncError('')
        setRound(next)
        if (next.status !== 'RUNNING') {
          reportResult(next)
          return
        }
      } catch (failure) {
        if (!controller.signal.aborted) setSyncError(gameError(failure))
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(() => void poll(), 500)
      }
    }
    timer = setTimeout(() => void poll(), 500)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [game, reportResult, runningId, token])

  async function submit(request: Pending) {
    if (!token || inFlight.current) return
    inFlight.current = true
    epoch.current += 1
    setBusy(true)
    setError('')
    setPending(request)
    tabStorage.set(key, JSON.stringify(request))
    if ('bet' in request && startedOperation.current !== request.bet.operation_id) {
      startedOperation.current = request.bet.operation_id
      react('game_started')
    }
    try {
      const next = 'bet' in request
        ? await placeBet(game, persistent, token, request.bet)
        : await sendAction(request.id, token, request.action, request.operationId)
      if (persistent) tabStorage.set(`${key}:round`, next.id)
      tabStorage.remove(key)
      if (mounted.current) {
        setRound((previous) => previous?.id === next.id && previous.version > next.version ? previous : next)
        setPending(null)
        reportResult(next)
      }
      refreshWallet.current()
    } catch (failure) {
      if (mounted.current) {
        setError(gameError(failure))
        if (failure instanceof ApiError && failure.detail === 'insufficient_balance') react('insufficient_balance')
      }
      if (failure instanceof ApiError && failure.status < 500 && failure.status !== 401 && failure.status !== 429) {
        if (mounted.current) setPending(null)
        tabStorage.remove(key)
      }
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return {
    round, busy, pending, checking, error: error || syncError,
    reload: () => {
      setChecking(true)
      setReload((count) => count + 1)
    },
    retry: () => pending && void submit(pending),
    bet: (stake: number, options: Bet['options']) =>
      void submit({ bet: { operation_id: crypto.randomUUID(), stake, options } }),
    act: (action: GameAction) => {
      if (runningId) void submit({ id: runningId, action, operationId: crypto.randomUUID() })
    },
  }
}
