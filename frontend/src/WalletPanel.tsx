import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from './api'
import { useWallet } from './wallet/useWallet'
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

export function WalletPanel({ accessToken }: { accessToken: string }) {
  const { balance, revision } = useWallet()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [username, setUsername] = useState('')
  const [loadError, setLoadError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!revision) return
    const controller = new AbortController()
    api<History>('/wallet/transactions', accessToken, { signal: controller.signal })
      .then((page) => {
        if (!controller.signal.aborted) setHistory(page)
      })
      .catch(() => {
        // Keep the transaction history currently visible.
      })
    return () => controller.abort()
  }, [accessToken, revision])

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      api<Profile>('/users/me', accessToken, { signal: controller.signal }),
      api<History>('/wallet/transactions', accessToken, { signal: controller.signal }),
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
      const account = await api<Profile>('/users/me', accessToken, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim() || null }),
      })
      setProfile(account)
      setUsername(account.username ?? '')
      setActionMessage('Pseudo enregistré.')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setActionMessage('Ce pseudo est déjà pris.')
      } else if (error instanceof ApiError && error.status === 422) {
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
      const page = await api<History>(`/wallet/transactions?${query}`, accessToken)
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
          <button type="button" onClick={() => setReload((count) => count + 1)} className="salon-text-button">Réessayer</button>
        </p>
      )}
      {!profile && !loadError && <p>Chargement du compte…</p>}
      {profile && (
        <section className="salon-panel">
          {profile.email && <p className="museum-meta">{profile.email}</p>}
          <p className="group wallet-balance">
            <img
              src={wallet}
              alt=""
              width="48"
              height="48"
              className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5"
            />
            Solde · {balance ?? profile.wallet.balance} jetons fictifs
          </p>
          <form className="flex flex-wrap items-end gap-3" onSubmit={saveUsername}>
            <label className="salon-field">
              Pseudo
              <input className="salon-input" value={username}
                maxLength={24} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <button className="salon-button subtle" type="submit" disabled={saving}>Enregistrer le pseudo</button>
          </form>
        </section>
      )}
      {history && (
        <section className="salon-panel mt-6">
          <h3>Historique des transactions</h3>
          {history.items.length === 0 && <p>Aucune transaction.</p>}
          <ul className="salon-list">
            {history.items.map((entry) => (
              <li key={entry.id}>
                <span>{transactionLabels[entry.type] ?? entry.type}</span>
                <span className="salon-amount" data-sign={String(entry.amount).startsWith('-') ? 'minus' : 'plus'}>
                  {String(entry.amount).startsWith('-') ? '' : '+'}{entry.amount}
                </span>
                <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString('fr-FR')}</time>
              </li>
            ))}
          </ul>
          {history.next_cursor && (
            <button className="salon-button subtle mt-3" type="button" disabled={loadingMore} onClick={showMore}>
              Voir plus de transactions
            </button>
          )}
        </section>
      )}
      {actionMessage && <p className="mt-3" role="status">{actionMessage}</p>}
    </>
  )
}
