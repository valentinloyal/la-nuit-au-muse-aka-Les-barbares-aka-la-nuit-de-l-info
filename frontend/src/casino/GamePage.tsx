import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api'
import { useDuck } from '../hooks/useDuck'
import { Link } from '../navigation'
import { useWallet } from '../wallet/useWallet'
import { gameDetails } from './casinoApi'
import type { Bet, GameAction, GameDetails } from './casinoApi'
import { GameVisual } from './GameVisual'
import { gameError, useCasinoGame } from './useCasinoGame'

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
    <main className="casino-gallery">
      <div className="casino-gallery__content">
        <Link className="casino-gallery__back" href="/casino">Retour au casino</Link>
        <header className="casino-gallery__header">
          <div>
            <h1>{artwork.title}</h1>
            {details && <p>{details.description}</p>}
          </div>
          <Link className="casino-gallery__back" href={artwork.id === 'plinko' ? '/casino/plinko/history' : '/casino/history'}>
            {artwork.id === 'plinko' ? 'Mes parties de Plinko' : 'Historique personnel'}
          </Link>
        </header>
        {error && <p role="alert">{error} <button type="button" className="casino-gallery__back"
          onClick={() => { setError(''); setRetry((count) => count + 1) }}>Réessayer</button></p>}
        {!details && !error && <p role="status">Chargement des règles…</p>}
        {details && (
          <>
            <section className="mb-6" aria-labelledby="rules-title">
              <h2 id="rules-title" className="mb-2 font-serif text-2xl">Règles et probabilités</h2>
              <p>{details.rules}</p>
              {details.combinations && (
                <table className="mt-3 w-full max-w-lg text-left text-sm">
                  <thead><tr className="border-b border-[#a68ab1]">
                    <th scope="col" className="p-2">Combinaison</th>
                    <th scope="col" className="p-2">Probabilité</th>
                    <th scope="col" className="p-2">Retour brut</th>
                  </tr></thead>
                  <tbody>{details.combinations.map((row) => (
                    <tr className="border-b border-[#554064]" key={row.label}>
                      <th scope="row" className="p-2 font-normal">{row.label}</th>
                      <td className="p-2">{row.probability}</td>
                      <td className="p-2">{row.return}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </section>
            {!ready && <p>Chargement de la session…</p>}
            {ready && !token && <p className="mb-4"><Link className="casino-gallery__back" href="/">Se connecter au musée</Link> pour miser.</p>}
            <GameTable key={userId} artwork={artwork} details={details} />
          </>
        )}
      </div>
    </main>
  )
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
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="game-controls">
        <form className="grid gap-4" onSubmit={submit}>
          <fieldset className="grid gap-3" disabled={!token || model.busy || model.checking || !!model.pending || playing}>
            <label className="grid gap-1">
              {isPlinko ? 'Mise par bille en jetons' : 'Mise en jetons'}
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
              <p>Mise totale · {valid ? `${amount.toLocaleString('fr-FR')} jetons` : 'maximum 1 000 000 de jetons'}</p>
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
          <button type="submit" className="game-button" disabled={disabled}>{isPlinko ? (balls === 1 ? 'Lancer la bille' : `Lancer ${balls} billes`) : details.persistent ? 'Démarrer la partie' : 'Jouer la mise'}</button>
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
          <button type="button" className="casino-gallery__back mt-2" onClick={model.retry}>Réessayer la même opération</button>
        )}
        {model.error && details.persistent && !model.pending && (
          <button type="button" className="casino-gallery__back mt-2" onClick={model.reload}>Recharger l’état de la partie</button>
        )}
        <label className="game-motion-control mt-4 flex items-center gap-2">
          <input type="checkbox" checked={motion} onChange={(event) => setMotion(event.target.checked)} /> Animations
        </label>
        {model.round && (
          <p className="mt-4 border-t border-[#554064] pt-3" role="status">
            {playing ? 'Partie en cours.' : model.round.status === 'EXPIRED' ? 'Partie expirée.' : 'Partie terminée.'}
            {' '}{playing ? `Mise débitée · ${model.round.stake} jetons` : `Variation du solde · ${model.round.payout - model.round.stake} jetons`}
          </p>
        )}
      </div>
      <GameVisual game={artwork.id} round={model.round} artwork={artwork.src} motion={motion} />
    </div>
  )
}
