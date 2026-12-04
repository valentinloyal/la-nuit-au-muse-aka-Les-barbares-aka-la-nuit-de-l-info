import { api, post } from '../api'

export type Round = {
  id: string
  game: string
  stake: number
  status: 'RUNNING' | 'COMPLETED' | 'EXPIRED'
  result: Record<string, unknown>
  payout: number
  created_at: string
  finished_at: string | null
  version: number
}

export type GameDetails = {
  id: string
  name: string
  category: 'moderne' | 'classique'
  description: string
  rules: string
  persistent: boolean
  combinations?: { label: string; probability: string; return: string }[]
}

export type GameAction = 'cashout' | 'hit' | 'stand' | 'roll'
export type Bet = { operation_id: string; stake: number; options: Record<string, string | number> }
type History = { items: Round[]; next_cursor: string | null }

export const gameDetails = (game: string, signal: AbortSignal) =>
  api<GameDetails>(`/casino/games/${game}`, undefined, { signal })

export const activeRound = (game: string, token: string, signal: AbortSignal) =>
  api<Round | null>(`/casino/games/${game}/active`, token, { signal })

export const readRound = (id: string, token: string, signal: AbortSignal) =>
  api<Round>(`/casino/sessions/${id}`, token, { signal })

export const placeBet = (game: string, persistent: boolean, token: string, bet: Bet) =>
  post<Round>(`/casino/games/${game}/${persistent ? 'start' : 'play'}`, token, bet)

export const sendAction = (id: string, token: string, action: GameAction, operation_id: string) =>
  post<Round>(`/casino/sessions/${id}/action`, token, { action, operation_id })

export function gameHistory(token: string, cursor: string | null, signal: AbortSignal, game?: string) {
  const params = new URLSearchParams()
  if (cursor) params.set('cursor', cursor)
  if (game) params.set('game', game)
  return api<History>(`/casino/history${params.size ? `?${params}` : ''}`, token, { signal })
}
