import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api'
import { useDuck } from '../hooks/useDuck'
import { Link } from '../navigation'
import { useWallet } from '../wallet/useWallet'
import { gameDetails } from './casinoApi'
import type { Bet, GameAction, GameDetails, Round } from './casinoApi'
import { GameVisual } from './GameVisual'
import { gameError, useCasinoGame } from './useCasinoGame'
import { WalletAmount } from '../cases/MuseumControls'
import { SalonLayout } from '../salon/SalonLayout'

type Artwork = { id: string; title: string; src: string }
const actions: Record<string, { id: GameAction; label: string }[]> = {
  crash: [{ id: 'cashout', label: 'Encaisser' }],
  blackjack: [{ id: 'hit', label: 'Tirer une carte' }, { id: 'stand', label: 'Rester' }],
  craps: [{ id: 'roll', label: 'Relancer les dés' }],
}

export default function GamePage({ artwork }: { artwork: Artwork }) {
  const { token, userId, ready } = useWallet()
  const [details, setDetails] = useState<GameDetails | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    gameDetails(artwork.id, controller.signal).then((next) => {
      if (!controller.signal.aborted) setDetails(next)
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) {
        setError(failure instanceof ApiError && failure.status === 422 ? 'Jeu inconnu.' : gameError(failure))
      }
    })
    return () => controller.abort()
  }, [artwork.id, retry])

  return (
    <SalonLayout
      back={{ href: '/casino', label: 'Retour au casino' }}
      eyebrow="Casino du musée"
      title={artwork.title}
      intro={details && <p>{details.description}</p>}
      aside={<>
        <WalletAmount />
        <Link className="museum-button subtle" href={artwork.id === 'plinko' ? '/casino/plinko/history' : '/casino/history'}>
          {artwork.id === 'plinko' ? 'Mes parties de Plinko' : 'Historique personnel'}
        </Link>
      </>}
    >
      {error && <p role="alert">{error} <button type="button" className="casino-gallery__back"
        onClick={() => { setError(''); setRetry((count) => count + 1) }}>Réessayer</button></p>}
      {!details && !error && <p role="status">Chargement des règles…</p>}
      {details && (
        <>
          {!ready && <p>Chargement de la session…</p>}
          {ready && !token && <p className="mb-4"><Link className="casino-gallery__back" href="/account">Se connecter au musée</Link> pour miser.</p>}
          <GameTable key={userId} artwork={artwork} details={details} />
          <section className="salon-panel game-rules mt-6" aria-labelledby="rules-title">
            <h2 id="rules-title">Règles et probabilités</h2>
            <p>{details.rules}</p>
            {details.combinations && (
              <table>
                <thead><tr>
                  <th scope="col">Combinaison</th>
                  <th scope="col">Probabilité</th>
                  <th scope="col">Retour brut</th>
                </tr></thead>
                <tbody>{details.combinations.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="font-normal">{row.label}</th>
                    <td>{row.probability}</td>
                    <td>{row.return}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </>
      )}
    </SalonLayout>
  )
}

function submitLabel(isPlinko: boolean, balls: number, persistent: boolean) {
  if (isPlinko) return balls === 1 ? 'Lancer la bille' : `Lancer ${balls} billes`
  return persistent ? 'Démarrer la partie' : 'Jouer la mise'
}

function roundState(status: Round['status']) {
  if (status === 'RUNNING') return 'Partie en cours.'
  return status === 'EXPIRED' ? 'Partie expirée.' : 'Partie terminée.'
}

function GameTable({ artwork, details }: { artwork: Artwork; details: GameDetails }) {
  const { token, balance } = useWallet()
  const { react } = useDuck()
  const model = useCasinoGame(artwork.id, details.persistent)
  const [stake, setStake] = useState('10')
  const [balls, setBalls] = useState(1)
  const isPlinko = artwork.id === 'plinko'
  const maxStake = Math.floor(1_000_000 / balls)
  const [threshold, setThreshold] = useState(50)
  const [diceSide, setDiceSide] = useState('under')
  const [rouletteBet, setRouletteBet] = useState('number')
  const [rouletteNumber, setRouletteNumber] = useState(0)
  const [motion, setMotion] = useState(true)
  const perBall = Number(stake)
  const amount = perBall * balls
  const valid = Number.isSafeInteger(perBall) && perBall >= 1 && perBall <= maxStake
  const insufficient = valid && balance !== undefined && BigInt(amount) > BigInt(balance)
  const playing = model.round?.status === 'RUNNING'
  const disabled = !token || !valid || insufficient || model.busy || model.checking || !!model.pending || playing

  useEffect(() => {
    if (token && insufficient) react('insufficient_balance')
  }, [token, insufficient, react])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    const values = new FormData(event.currentTarget)
    const options: Bet['options'] = {}
    if (isPlinko) {
      options.balls = balls
    } else if (artwork.id === 'dice') {
      options.side = diceSide
      options.threshold = threshold
    } else if (artwork.id === 'coin-flip') {
      options.side = String(values.get('side'))
    } else if (artwork.id === 'roulette') {
      options.bet = rouletteBet
      if (rouletteBet === 'number') options.number = rouletteNumber
    } else if (artwork.id === 'rock-paper-scissors') {
      options.choice = String(values.get('choice'))
    }
    model.bet(amount, options)
  }

  return (
    <div className="game-layout">
      <div className="game-controls">
        <form className="grid gap-5" onSubmit={submit}>
          <fieldset className="grid gap-3" disabled={!token || model.busy || model.checking || !!model.pending || playing}>
            <label className="grid gap-1">
              {isPlinko ? 'Mise par bille en tepicoins' : 'Mise en tepicoins'}
              <input className="game-input" type="number" required min="1" max={maxStake} step="1" value={stake}
                onChange={(event) => setStake(event.target.value)} />
            </label>
            {isPlinko && <>
              <label className="grid gap-1">
                Nombre de billes
                <select className="game-input" value={balls} onChange={(event) => setBalls(Number(event.target.value))}>
                  {Array.from({ length: 10 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
                </select>
              </label>
              <p>Mise totale · {valid ? `${amount.toLocaleString('fr-FR')} tepicoins` : 'maximum 1 000 000 de tepicoins'}</p>
            </>}
            {artwork.id === 'dice' && <>
              <label className="grid gap-1">Prédiction
                <select className="game-input" value={diceSide} onChange={(event) => setDiceSide(event.target.value)}><option value="under">Sous le seuil</option><option value="over">Au-dessus du seuil</option></select>
              </label>
              <label className="grid gap-1">Seuil · {threshold}
                <input type="range" min="2" max="99" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
              </label>
              <p>{diceSide === 'under' ? threshold - 1 : 100 - threshold} % de chances de gagner</p>
            </>}
            {artwork.id === 'coin-flip' && <label className="grid gap-1">Face choisie
              <select className="game-input" name="side"><option value="pile">Pile</option><option value="face">Face</option></select>
            </label>}
            {artwork.id === 'rock-paper-scissors' && <label className="grid gap-1">Votre choix
              <select className="game-input" name="choice"><option value="pierre">Pierre</option><option value="feuille">Feuille</option><option value="ciseaux">Ciseaux</option></select>
            </label>}
            {artwork.id === 'roulette' && <>
              <label className="grid gap-1">Type de pari
                <select className="game-input" value={rouletteBet} onChange={(event) => setRouletteBet(event.target.value)}>
                  <option value="number">Plein</option><option value="red">Rouge</option><option value="black">Noir</option>
                  <option value="even">Pair</option><option value="odd">Impair</option>
                </select>
              </label>
              {rouletteBet === 'number' && (
                <fieldset>
                  <legend className="mb-1">Numéro · {rouletteNumber}</legend>
                  <div className="grid grid-cols-6 gap-1 text-sm">
                    {Array.from({ length: 37 }, (_, number) => (
                      <button key={number} className="game-pocket" type="button" aria-pressed={rouletteNumber === number}
                        onClick={() => setRouletteNumber(number)}>{number}</button>
                    ))}
                  </div>
                </fieldset>
              )}
            </>}
          </fieldset>
          <button type="submit" className="game-button" disabled={disabled}>{submitLabel(isPlinko, balls, details.persistent)}</button>
        </form>
        {insufficient && <p className="mt-2">Solde insuffisant pour cette mise.</p>}
        {playing && <div className="mt-4 flex flex-wrap gap-2">
          {actions[artwork.id]?.map(({ id, label }) => (
            <button type="button" className="game-button" key={id} disabled={!token || model.busy || model.checking || !!model.pending}
              onClick={() => model.act(id)}>{label}</button>
          ))}
        </div>}
        {(model.checking || model.busy) && <p className="mt-2" role="status">Vérification de la partie…</p>}
        {model.error && <p className="mt-2" role="alert">{model.error}</p>}
        {model.pending && !model.busy && (
          <button type="button" className="salon-text-button" onClick={model.retry}>Réessayer la même opération</button>
        )}
        {model.error && details.persistent && !model.pending && (
          <button type="button" className="salon-text-button" onClick={model.reload}>Recharger l’état de la partie</button>
        )}
        <label className="game-motion-control motion-option">
          <input type="checkbox" checked={motion} onChange={(event) => setMotion(event.target.checked)} /> Animations
        </label>
        {model.round && (
          <p className="game-result" role="status">
            {roundState(model.round.status)}
            {' '}{playing ? `Mise débitée · ${model.round.stake} tepicoins` : `Variation du solde · ${model.round.payout - model.round.stake} tepicoins`}
          </p>
        )}
      </div>
      <GameVisual game={artwork.id} round={model.round} artwork={artwork.src} motion={motion} />
    </div>
  )
}
