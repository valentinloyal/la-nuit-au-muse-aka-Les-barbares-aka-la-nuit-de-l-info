import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, post } from '../api'
import { LoadState, TokenAmount } from '../cases/MuseumControls'
import { numberFormat } from '../cases/museumFormat'
import { museumError, useMuseumData } from '../cases/useMuseumData'
import { Footer } from '../components/layout/Footer'
import { Link } from '../navigation'
import { SalonLayout } from '../salon/SalonLayout'
import { useWallet } from '../wallet/useWallet'
import { formatCountdown, useCountdown } from './useCountdown'
import { isLeading, KEPT_PER_THEME, PROPOSALS_PER_ROUND, ranked } from './types'
import type { BidResult, Board, Prediction } from './types'
import './agora.css'

const RULES = [
  { title: 'Proposez', text: `Imaginez jusqu’à ${PROPOSALS_PER_ROUND} événements par an, dans l’un des trois thèmes.` },
  { title: 'Misez', text: 'Soutenez les propositions qui vous semblent les plus probables avec vos tepicoins.' },
  { title: 'Clôture chaque lundi', text: `Les ${KEPT_PER_THEME} propositions les plus soutenues de chaque thème sont retenues, puis l’année suivante s’ouvre.` },
]

/** Une demande garde la même clé tant qu’elle n’a pas reçu de réponse du serveur, pour ne jamais débiter deux fois. */
function useIdempotencyKey() {
  const key = useRef<string | null>(null)
  return {
    next: () => (key.current ??= crypto.randomUUID()),
    settle: (failure?: unknown) => {
      if (!failure || failure instanceof ApiError) key.current = null
    },
    reset: () => { key.current = null },
  }
}

/** Garde la version la plus récente d’une proposition entre le tableau chargé et les réponses reçues depuis. */
function merge(loaded: Prediction[], local: Record<string, Prediction>) {
  const merged = loaded.map((prediction) => {
    const update = local[prediction.id]
    return update && update.total_bid >= prediction.total_bid ? update : prediction
  })
  const known = new Set(loaded.map(({ id }) => id))
  return [...merged, ...Object.values(local).filter(({ id }) => !known.has(id))]
}

export default function AgoraPage() {
  const { token, ready } = useWallet()
  const { data, error, retry } = useMuseumData<Board>(ready ? '/predictions' : null, token)
  const [local, setLocal] = useState<Record<string, Prediction>>({})
  const remaining = useCountdown(data?.round.ends_at)
  const reloadedYear = useRef<number>(undefined)
  const year = data?.round.year

  useEffect(() => {
    if (remaining === 0 && year !== undefined && reloadedYear.current !== year) {
      reloadedYear.current = year
      retry()
    }
  }, [remaining, retry, year])

  const update = (prediction: Prediction) => setLocal((current) => ({ ...current, [prediction.id]: prediction }))
  const predictions = data ? merge(data.predictions, local).filter((p) => p.year === data.round.year) : []

  const salon = (
    <SalonLayout
      back={{ href: '/', label: 'Retour au musée' }}
      eyebrow="Web 2.0 · L’agora du futur"
      title={year ? `Pariez sur ${year}` : 'L’agora du futur'}
      intro={<p>Proposez les événements de l’année prochaine et misez vos tepicoins sur ceux qui vous semblent les plus probables. Les tepicoins misés sont définitivement dépensés.</p>}
      aside={data && remaining !== undefined && (
        <div className="agora-clock" role="timer" aria-label={`Clôture de l’année ${data.round.year}`}>
          <span>Clôture de {data.round.year} dans</span>
          <strong>{remaining > 0 ? formatCountdown(remaining) : 'Clôture en cours…'}</strong>
        </div>
      )}
    >
      <ol className="salon-flow agora-rules" aria-label="Règles de l’agora">
        {RULES.map((rule, index) => (
          <li key={rule.title} className="salon-flow__step">
            <span className="salon-flow__number" aria-hidden="true">{index + 1}</span>
            <div><h2 className="salon-flow__title">{rule.title}</h2><p>{rule.text}</p></div>
          </li>
        ))}
      </ol>
      {!data && <LoadState error={error} retry={retry} />}
      {data && (
        <>
          <ProposalForm board={data} mine={predictions.filter(({ mine }) => mine).length} created={update} />
          <div className="agora-themes">
            {data.themes.map((theme) => (
              <ThemeColumn key={theme.id} label={theme.label} predictions={ranked(predictions, theme.id)} updated={update} />
            ))}
          </div>
          <Winners winners={data.winners} />
        </>
      )}
    </SalonLayout>
  )
  return <>{salon}<Footer /></>
}

function ProposalForm({ board, mine, created }: { board: Board; mine: number; created: (prediction: Prediction) => void }) {
  const { token } = useWallet()
  const [theme, setTheme] = useState(board.themes[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean }>()
  const key = useIdempotencyKey()

  if (!token) {
    return (
      <section className="salon-panel agora-propose" aria-labelledby="agora-propose">
        <h2 id="agora-propose">Proposer un événement</h2>
        <p><Link className="salon-link" href="/account">Connectez-vous pour proposer et miser</Link></p>
      </section>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || busy) return
    setBusy(true)
    setMessage(undefined)
    try {
      const prediction = await post<Prediction>('/predictions', token, {
        theme, title: title.trim(), description: description.trim(), idempotency_key: key.next(),
      })
      key.settle()
      created(prediction)
      setTitle('')
      setDescription('')
      setMessage({ text: `« ${prediction.title} » rejoint les propositions pour ${prediction.year}.`, error: false })
    } catch (failure) {
      key.settle(failure)
      setMessage({ text: museumError(failure), error: true })
    } finally {
      setBusy(false)
    }
  }

  const full = mine >= PROPOSALS_PER_ROUND
  return (
    <section className="salon-panel agora-propose" aria-labelledby="agora-propose">
      <div className="agora-propose__heading">
        <h2 id="agora-propose">Proposer un événement pour {board.round.year}</h2>
        <p className="museum-meta">{mine} / {PROPOSALS_PER_ROUND} propositions cette année</p>
      </div>
      {full
        ? <p>Vous avez fait vos {PROPOSALS_PER_ROUND} propositions pour {board.round.year}. Misez sur celles des autres visiteurs.</p>
        : (
          <form className="agora-form" onSubmit={(event) => void submit(event)} onChange={key.reset}>
            <label className="salon-field">Thème
              <select className="salon-input" value={theme} onChange={(event) => setTheme(event.target.value)}>
                {board.themes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="salon-field">Titre
              <input className="salon-input" value={title} required minLength={4} maxLength={120}
                placeholder="Premier vol habité vers Mars" onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="salon-field agora-form__wide">Description
              <textarea className="salon-input" value={description} required minLength={10} maxLength={600} rows={3}
                placeholder="Ce qui se passerait, et pourquoi vous y croyez." onChange={(event) => setDescription(event.target.value)} />
            </label>
            <button className="salon-button gold" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Proposer'}</button>
          </form>
        )}
      {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </section>
  )
}

function ThemeColumn({ label, predictions, updated }: {
  label: string
  predictions: Prediction[]
  updated: (prediction: Prediction) => void
}) {
  return (
    <section className="agora-theme" aria-label={label}>
      <header>
        <h2>{label}</h2>
        <span className="museum-meta">{predictions.length} {predictions.length === 1 ? 'proposition' : 'propositions'}</span>
      </header>
      {predictions.length === 0 && <p className="agora-empty">Aucune proposition pour l’instant. Lancez la première !</p>}
      <ol>
        {predictions.map((prediction, position) => (
          <PredictionCard key={prediction.id} prediction={prediction} position={position} updated={updated} />
        ))}
      </ol>
    </section>
  )
}

function PredictionCard({ prediction, position, updated }: {
  prediction: Prediction
  position: number
  updated: (prediction: Prediction) => void
}) {
  const leading = isLeading(prediction, position)
  return (
    <li className="agora-card" data-leading={leading}>
      <div className="agora-card__top">
        <span className="agora-rank" aria-label={`Rang ${position + 1}`}>{position + 1}</span>
        {leading && <span className="agora-badge">En tête</span>}
        {prediction.mine && <span className="agora-badge mine">Votre proposition</span>}
      </div>
      <h3>{prediction.title}</h3>
      <p>{prediction.description}</p>
      <p className="museum-meta">Proposé par {prediction.author}</p>
      <dl className="agora-stats">
        <div><dt>Mises</dt><dd><TokenAmount amount={prediction.total_bid} /></dd></div>
        <div><dt>Soutiens</dt><dd>{prediction.supporters}</dd></div>
        {prediction.my_bid > 0 && <div><dt>Votre mise</dt><dd>{numberFormat.format(prediction.my_bid)}</dd></div>}
      </dl>
      <BidForm prediction={prediction} updated={updated} />
    </li>
  )
}

function BidForm({ prediction, updated }: { prediction: Prediction; updated: (prediction: Prediction) => void }) {
  const { token, balance, refresh } = useWallet()
  const [amount, setAmount] = useState('10')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const key = useIdempotencyKey()
  if (!token || prediction.status !== 'open') return null
  const value = Number(amount)
  const valid = Number.isInteger(value) && value >= 1 && value <= 1_000_000
  const short = valid && balance !== undefined && BigInt(balance) < BigInt(value)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || busy || !valid) return
    setBusy(true)
    setError('')
    try {
      const result = await post<BidResult>(`/predictions/${prediction.id}/bids`, token,
        { amount: value, idempotency_key: key.next() })
      key.settle()
      updated(result.prediction)
    } catch (failure) {
      key.settle(failure)
      setError(museumError(failure))
    } finally {
      setBusy(false)
      refresh()
    }
  }

  return (
    <form className="agora-bid" onSubmit={(event) => void submit(event)}>
      <label className="sr-only" htmlFor={`bid-${prediction.id}`}>Mise sur « {prediction.title} »</label>
      <input id={`bid-${prediction.id}`} className="salon-input" type="number" inputMode="numeric" min={1} max={1_000_000}
        step={1} value={amount} onChange={(event) => { setAmount(event.target.value); key.reset() }} />
      <button className="salon-button gold" type="submit" disabled={busy || !valid || short}>
        {busy ? 'Mise…' : 'Miser'}
      </button>
      {short && <p className="agora-bid__note">Votre solde est insuffisant.</p>}
      {error && <p className="agora-bid__note" role="alert">{error}</p>}
    </form>
  )
}

function Winners({ winners }: { winners: Prediction[] }) {
  const years = [...new Set(winners.map(({ year }) => year))].sort((a, b) => b - a)
  return (
    <section className="salon-panel agora-winners" aria-labelledby="agora-winners">
      <h2 id="agora-winners">Le futur retenu</h2>
      {years.length === 0 && <p>Aucune année n’est encore close. Les premières propositions retenues apparaîtront ici lundi.</p>}
      {years.map((year) => (
        <div key={year} className="agora-winners__year">
          <h3>{year}</h3>
          <ul>
            {winners.filter((winner) => winner.year === year).map((winner) => (
              <li key={winner.id}>
                <span className="agora-badge">{winner.theme}</span>
                <strong>{winner.title}</strong>
                <span className="museum-meta">{winner.author} · <TokenAmount amount={winner.total_bid} /></span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
