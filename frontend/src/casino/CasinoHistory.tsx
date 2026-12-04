import { useEffect, useState } from 'react'
import { Link } from '../navigation'
import { useWallet } from '../wallet/useWallet'
import { illustrations } from './illustrations'
import { gameHistory } from './casinoApi'
import type { Round } from './casinoApi'
import { gameError } from './useCasinoGame'
import { SalonLayout } from '../salon/SalonLayout'

function roundLabel(status: Round['status']) {
  if (status === 'RUNNING') return 'En cours'
  return status === 'EXPIRED' ? 'Expirée' : 'Terminée'
}

export default function CasinoHistory({ game }: { game?: string }) {
  const { token, userId, ready } = useWallet()

  return (
    <SalonLayout
      back={{ href: '/casino', label: 'Retour au casino' }}
      eyebrow="Casino du musée"
      title={game ? `Historique · ${game}` : 'Historique personnel'}
      intro={<p>Vos parties, de la plus récente à la plus ancienne, avec la variation de solde de chacune.</p>}
    >
      <section className="salon-panel">
        {!ready && <p>Chargement de la session…</p>}
        {ready && (token ? <RoundHistory key={`${userId}:${game}`} token={token} game={game} /> : <Link className="casino-gallery__back" href="/account">Se connecter au musée</Link>)}
      </section>
    </SalonLayout>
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
        <ul className="salon-list">
          {items.map((round) => (
            <li key={round.id}>
              <Link className="casino-gallery__back" href={`/casino/${round.game}`}>
                {illustrations.find(({ id }) => id === round.game)?.title ?? round.game}
              </Link>
              <span className="salon-amount" data-sign={round.payout - round.stake < 0 ? 'minus' : 'plus'}>{roundLabel(round.status)} · {round.payout - round.stake} tepicoins</span>
              <time dateTime={round.created_at}>{new Date(round.created_at).toLocaleString('fr-FR')}</time>
            </li>
          ))}
        </ul>
      )}
      {next && !error && <button className="museum-button subtle mt-4" type="button" disabled={busy}
        onClick={() => load(next)}>Voir plus de parties</button>}
    </>
  )
}
