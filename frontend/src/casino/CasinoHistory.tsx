import { useEffect, useState } from 'react'
import { Link } from '../navigation'
import { useWallet } from '../wallet/useWallet'
import { illustrations } from './illustrations'
import { gameHistory } from './casinoApi'
import type { Round } from './casinoApi'
import { gameError } from './useCasinoGame'

export default function CasinoHistory({ game }: { game?: string }) {
  const { token, userId, ready } = useWallet()

  return (
    <main className="casino-gallery">
      <div className="casino-gallery__content">
        <Link className="casino-gallery__back" href="/casino">Retour au casino</Link>
        <header className="casino-gallery__header"><h1>{game ? `Historique · ${game}` : 'Historique personnel'}</h1></header>
        {!ready && <p>Chargement de la session…</p>}
        {ready && (token ? <RoundHistory key={`${userId}:${game}`} token={token} game={game} /> : <Link className="casino-gallery__back" href="/">Se connecter au musée</Link>)}
      </div>
    </main>
  )
}

function RoundHistory({ token, game }: { token: string; game?: string }) {
  const [items, setItems] = useState<Round[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [request, setRequest] = useState<{ cursor: string | null }>({ cursor: null })
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    gameHistory(token, request.cursor, controller.signal, game).then((history) => {
      if (controller.signal.aborted) return
      setItems((current) => request.cursor ? [...current, ...history.items] : history.items)
      setNext(history.next_cursor)
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(gameError(failure))
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false)
    })
    return () => controller.abort()
  }, [game, request, token])

  function load(cursor: string | null) {
    setBusy(true)
    setError('')
    setRequest({ cursor })
  }

  return (
    <>
      {busy && <p role="status">Chargement des parties…</p>}
      {error && <p role="alert">{error} <button type="button" className="casino-gallery__back"
        onClick={() => load(request.cursor)}>Réessayer</button></p>}
      {!busy && !error && !items.length && <p>Aucune partie enregistrée.</p>}
      {items.length > 0 && (
        <ul className="divide-y divide-[#554064]">
          {items.map((round) => (
            <li className="flex flex-wrap justify-between gap-3 py-3" key={round.id}>
              <Link className="casino-gallery__back" href={`/casino/${round.game}`}>
                {illustrations.find(({ id }) => id === round.game)?.title ?? round.game}
              </Link>
              <span>{round.status === 'RUNNING' ? 'En cours' : round.status === 'EXPIRED' ? 'Expirée' : 'Terminée'} · {round.payout - round.stake} jetons</span>
              <time dateTime={round.created_at}>{new Date(round.created_at).toLocaleString('fr-FR')}</time>
            </li>
          ))}
        </ul>
      )}
      {next && !error && <button className="casino-gallery__back mt-4" type="button" disabled={busy}
        onClick={() => load(next)}>Voir plus de parties</button>}
    </>
  )
}
