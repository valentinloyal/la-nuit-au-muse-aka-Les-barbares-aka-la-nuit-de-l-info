import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import wallet from './assets/casino/wallet.svg'

type TokenCount = number | string

type Profile = {
  email: string | null
  username: string | null
  wallet: { balance: TokenCount }
}

type Transaction = {
  id: string
  amount: TokenCount
  type: string
  created_at: string
}

type History = {
  items: Transaction[]
  next_cursor: string | null
}

const transactionLabels: Record<string, string> = {
  activity_reward: 'Temps passé au musée',
  game_reward: 'Gain au casino',
  game_stake: 'Mise au casino',
  collection_purchase: 'Objet de collection',
  event_vote: 'Vote pour un événement',
}

class AccountRequestError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

async function accountRequest<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${import.meta.env.VITE_API_URL || '/api'}${path}`, { ...options, headers })
  if (!response.ok) throw new AccountRequestError(response.status)
  return JSON.parse(await response.text(), (key, value: unknown, context?: { source?: string }) => {
    if ((key === 'amount' || key === 'balance') && typeof value === 'number' && !Number.isSafeInteger(value)) {
      return context?.source ?? value
    }
    return value
  }) as T
}

export function WalletPanel({ accessToken }: { accessToken: string }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [username, setUsername] = useState('')
  const [loadError, setLoadError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      accountRequest<Profile>('/users/me', accessToken, { signal: controller.signal }),
      accountRequest<History>('/wallet/transactions', accessToken, { signal: controller.signal }),
    ]).then(([account, transactions]) => {
      if (controller.signal.aborted) return
      setProfile(account)
      setUsername(account.username ?? '')
      setHistory(transactions)
      setLoadError('')
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError('Le compte est temporairement inaccessible.')
    })

    return () => controller.abort()
  }, [accessToken, reload])

  async function saveUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setActionMessage('')
    try {
      const account = await accountRequest<Profile>('/users/me', accessToken, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim() || null }),
      })
      setProfile(account)
      setUsername(account.username ?? '')
      setActionMessage('Pseudo enregistré.')
    } catch (error) {
      if (error instanceof AccountRequestError && error.status === 409) {
        setActionMessage('Ce pseudo est déjà pris.')
      } else if (error instanceof AccountRequestError && error.status === 422) {
        setActionMessage('Le pseudo doit comporter 3 à 24 lettres, chiffres, tirets ou underscores.')
      } else {
        setActionMessage('Le pseudo n’a pas pu être enregistré.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function showMore() {
    if (!history?.next_cursor) return
    setLoadingMore(true)
    setActionMessage('')
    try {
      const query = new URLSearchParams({ cursor: history.next_cursor })
      const page = await accountRequest<History>(`/wallet/transactions?${query}`, accessToken)
      setHistory((current) => current?.next_cursor === history.next_cursor
        ? { items: [...current.items, ...page.items], next_cursor: page.next_cursor } : current)
    } catch {
      setActionMessage('La suite de l’historique est temporairement inaccessible.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      {loadError && (
        <p role="status">{loadError}{' '}
          <button onClick={() => setReload((count) => count + 1)} className="underline">Réessayer</button>
        </p>
      )}
      {!profile && !loadError && <p>Chargement du compte…</p>}
      {profile && (
        <>
          {profile.email && <p>{profile.email}</p>}
          <p className="group my-3 flex items-center gap-2 font-semibold">
            <img
              src={wallet}
              alt=""
              width="32"
              height="32"
              className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5"
            />
            Solde · {profile.wallet.balance} jetons fictifs
          </p>
          <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={saveUsername}>
            <label className="grid gap-1">
              Pseudo
              <input className="rounded border border-slate-400 px-3 py-2" value={username}
                maxLength={24} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <button className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
              type="submit" disabled={saving}>Enregistrer le pseudo</button>
          </form>
        </>
      )}
      {history && (
        <>
          <h3 className="font-semibold">Historique des transactions</h3>
          {history.items.length === 0 && <p>Aucune transaction.</p>}
          <ul className="divide-y divide-slate-200">
            {history.items.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{transactionLabels[entry.type] ?? entry.type}</span>
                <span>{String(entry.amount).startsWith('-') ? '' : '+'}{entry.amount}</span>
                <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString('fr-FR')}</time>
              </li>
            ))}
          </ul>
          {history.next_cursor && (
            <button className="mt-3 underline" type="button" disabled={loadingMore} onClick={showMore}>
              Voir plus de transactions
            </button>
          )}
        </>
      )}
      {actionMessage && <p className="mt-3" role="status">{actionMessage}</p>}
    </>
  )
}
