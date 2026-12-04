import type { CSSProperties } from 'react'
import coinFace from '../assets/casino/coin-flip-face.svg'
import type { Round } from './casinoApi'

const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const PIPS = [
  [], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
]
const MULTIPLIERS = [8, 3, 1, 0, 0, 0, 1, 3, 8]
const BURST = [0, 45, 90, 135, 180, 225, 270, 315]
const SLOT_FILLER = ['étoile', 'gemme', 'cœur', 'étoile', 'cœur', 'gemme', 'étoile', 'gemme'].map((name, slot) => ({ name, id: `defile-${slot}` }))

function numeric(value: unknown, fallback = 0) {
  return typeof value === 'number' ? value : fallback
}

function numbers(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((item): item is number => typeof item === 'number') : []
}

function words(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function moneyMultiplier(value: number) {
  return (value / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×'
}

function DiceFace({ value }: { value: number }) {
  return <svg viewBox="0 0 56 56" width="72" height="72" aria-label={`Dé : ${value}`} role="img">
    <rect x="2" y="2" width="52" height="52" rx="10" fill="#e1c4ff" stroke="#38204e" strokeWidth="3" />
    {PIPS[value]?.map((index) => <circle key={index} cx={14 + index % 3 * 14} cy={14 + Math.floor(index / 3) * 14} r="4" fill="#45265c" />)}
  </svg>
}

function CasinoSymbol({ name }: { name: string }) {
  return <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
    {name === 'étoile' && <path d="m28 3 6 16 17 2-13 12 4 17-14-9-15 9 4-17L4 21l17-2Z" fill="#ffd484" />}
    {name === 'gemme' && <path d="M12 12h32l8 13-24 25L4 25Z M4 25h48 M19 12l9 38 9-38" fill="#79cbbb" stroke="#244b48" strokeWidth="2" />}
    {name === 'cœur' && <path d="M28 48C12 35 6 29 6 18a11 11 0 0 1 22-4 11 11 0 0 1 22 4c0 11-6 17-22 30Z" fill="#f3a5b6" />}
    {name === 'pierre' && <path d="m5 38 10-19 20-7 12 12 4 15-12 9H16Z M5 38l14-4 11-13 17 3" fill="#79cbbb" stroke="#244b48" strokeWidth="2" />}
    {name === 'feuille' && <path d="M10 5h24l12 12v34H10Z M34 5v12h12 M17 26h21m-21 8h21m-21 8h15" fill="#fff3e0" stroke="#9e76bd" strokeWidth="2" />}
    {name === 'ciseaux' && <g fill="#e88f9f" stroke="#f8d6ed" strokeWidth="3">
      <path d="m22 36 15-30-3 19-9 13M34 36 19 6l3 19 9 13" />
      <circle cx="18" cy="42" r="8" /><circle cx="38" cy="42" r="8" />
    </g>}
  </svg>
}

const PLINKO_ROW = 0.17
const PLINKO_STAGGER = 0.28
const BALL_COLORS = ['#ffd484', '#79cbbb', '#e7a3f2', '#f3a5b6']

/** Trajet d’une bille : un petit rebond en arc sur chaque rangée de clous, puis la chute dans la case. */
function plinkoTrack(path: number[]) {
  let right = 0
  let previous = { x: 132, y: 22 }
  const segments: string[] = []
  const pegs: { x: number; y: number; id: string }[] = []
  path.forEach((step, row) => {
    pegs.push({ x: 132 + (2 * right - row) * 14, y: 46 + row * 20, id: `clou-${row}` })
    right += step
    const next = { x: 132 + (2 * right - row - 1) * 14, y: 60 + row * 20 }
    const hop = row === 0 ? 4 : 9
    segments.push(`Q ${(previous.x + next.x) / 2} ${previous.y - hop} ${next.x} ${next.y}`)
    previous = next
  })
  return { d: `M 132 22 ${segments.join(' ')} L ${previous.x} 206`, pegs }
}

function Plinko({ result }: { result?: Round['result'] }) {
  const values: unknown[] = Array.isArray(result?.balls) ? result.balls : [result]
  const drops = values.flatMap((value) => {
    if (!value || typeof value !== 'object' || !('pocket' in value) || !('path' in value)) return []
    const pocket = numeric(value.pocket, -1)
    if (!Number.isInteger(pocket) || pocket < 0 || pocket >= MULTIPLIERS.length) return []
    return [{ pocket, path: numbers(value.path) }]
  })
  const hits = MULTIPLIERS.map((_, index) => drops.filter(({ pocket }) => index === pocket).length)
  const tracks = drops.map(({ path }, index) => ({
    ...plinkoTrack(path), id: `bille-${index}`, delay: index * PLINKO_STAGGER, duration: (path.length + 1) * PLINKO_ROW,
  }))
  const landing = MULTIPLIERS.map((_, pocket) => {
    const first = drops.findIndex((drop) => drop.pocket === pocket)
    return first < 0 ? 0 : tracks[first].delay + tracks[first].duration
  })

  return (
    <div className="w-full max-w-[25rem]">
      <svg viewBox="0 0 264 222" className="w-full overflow-visible" aria-hidden="true">
        {Array.from({ length: 8 }, (_, row) => (
          <g key={row}>{Array.from({ length: row + 1 }, (_, peg) => (
            <circle key={peg} cx={132 + (2 * peg - row) * 14} cy={46 + row * 20} r="3" fill="#e7a3f2" />
          ))}</g>
        ))}
        {tracks.map(({ id, pegs, delay }) => pegs.map((peg, row) => (
          <circle key={`${id}-${peg.id}`} className="plinko-peg-hit" cx={peg.x} cy={peg.y} r="3"
            style={{ animationDelay: `${delay + (row + 0.85) * PLINKO_ROW}s` }} />
        )))}
        {drops.length === 0 && <circle className="plinko-idle" cx="132" cy="22" r="7" fill="#ffd484" />}
        {tracks.map(({ id, d, delay, duration }, index) => (
          <circle key={id} className="plinko-ball" r="7"
            fill={BALL_COLORS[index % BALL_COLORS.length]}
            style={{ offsetPath: `path("${d}")`, animationDelay: `${delay}s`, animationDuration: `${duration}s` }} />
        ))}
      </svg>
      <ol className="grid grid-cols-9 gap-1 text-center text-xs">
        {MULTIPLIERS.map((value, index) => (
          <li key={index} aria-label={`Case ${index + 1}, multiplicateur ${value}, ${hits[index]} bille(s)`}
            style={hits[index] ? { animationDelay: `${landing[index]}s` } : undefined}
            className={hits[index] ? 'plinko-pocket plinko-pocket--hit rounded py-1 font-bold' : 'plinko-pocket rounded py-1'}>
            {value}×
            {drops.length > 1 && hits[index] > 0 && <span className="block" aria-hidden="true">{hits[index]}</span>}
          </li>
        ))}
      </ol>
      {drops.length === 1 && <p className="mt-3 text-center">Case {drops[0].pocket + 1} sur 9</p>}
      {drops.length > 1 && <ol className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3" aria-label="Résultats des billes">
        {drops.map(({ pocket }, index) => <li className="rounded bg-[#211730] p-2" key={index}>
          Bille {index + 1} · Case {pocket + 1} · {MULTIPLIERS[pocket]}×
        </li>)}
      </ol>}
    </div>
  )
}
function Crash({ round, rocket }: { round: Round | null; rocket: string }) {
  const value = numeric(round?.result.multiplier, 100)
  const progress = (value - 100) / 400
  const x = 24 + 230 * progress
  const y = 124 - 95 * progress ** 2
  const crashed = round?.result.cashed_out === false
  return (
    <div className="w-full max-w-[25rem]">
      <div className="relative">
        <svg viewBox="0 0 280 150" className="w-full" aria-hidden="true">
          <path d="M24 20v104h232M24 90h232M24 56h232" fill="none" stroke="#2a3a8f" strokeWidth="1.5" />
          <clipPath id="crash-progress">
            <rect className="crash-rocket" x="24" y="0" width="230" height="150"
              style={{ transform: `scaleX(${progress})`, transformOrigin: '24px 0' }} />
          </clipPath>
          <path d="M24 124 Q139 124 254 29" stroke={crashed ? '#f3a5b6' : '#9ad9c9'}
            strokeWidth="4" fill="none" clipPath="url(#crash-progress)" />
          <g className="crash-rocket" style={{ transform: `translate(${x}px, ${y}px)` }}>
            {!crashed && <circle className="crash-flame" r="7" cx="-14" cy="10" fill="#ffb347" />}
            <image className={crashed ? 'crash-ship crash-ship--down' : 'crash-ship'} href={rocket} width="36" height="36" x="-18" y="-18" />
            {crashed && <g className="crash-burst">{BURST.map((angle) => (
              <line key={angle} x1="0" y1="0" x2="0" y2="-22" stroke="#f3a5b6" strokeWidth="3" strokeLinecap="round"
                transform={`rotate(${angle})`} />
            ))}</g>}
            {round?.result.cashed_out === true && <circle className="crash-cashout" r="20" fill="none" stroke="#ffd484" strokeWidth="3" />}
          </g>
        </svg>
      </div>
      <p key={value} className="crash-multiplier text-center text-3xl tabular-nums" data-crashed={crashed}>{moneyMultiplier(value)}</p>
      {crashed && <p className="text-center">La fusée s’est arrêtée.</p>}
      {round?.result.cashed_out === true && <p className="text-center">Gain encaissé.</p>}
    </div>
  )
}

function Cards({ label, cards, score, hidden }: { label: string; cards: string[]; score: unknown; hidden?: boolean }) {
  const suits: Record<string, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' }
  const glyphs: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }
  return (
    <div>
      <p className="mb-2">{label}{typeof score === 'number' && ` · ${score}`}</p>
      <ul className="game-hand flex flex-wrap gap-2">
        {cards.map((card, index) => {
          const suit = card.slice(-1)
          const rank = card.slice(0, -1)
          return <li key={card} style={{ animationDelay: `${index * 160}ms` }} className="game-card"
            data-red={suit === 'H' || suit === 'D'} aria-label={`${rank} de ${suits[suit]}`}>
            <span aria-hidden="true" className="game-card__corner">{rank}<br />{glyphs[suit]}</span>
            <span aria-hidden="true" className="game-card__suit">{glyphs[suit]}</span>
          </li>
        })}
        {hidden && <li className="game-card game-card--hidden" aria-label="Carte du croupier masquée"><span aria-hidden="true">◆</span></li>}
      </ul>
    </div>
  )
}

function colorName(number: number) {
  if (number === 0) return 'verte'
  return RED.has(number) ? 'rouge' : 'noire'
}

function RouletteWheel({ result }: { result?: Round['result'] }) {
  const number = numeric(result?.number, -1)
  const step = 360 / WHEEL.length
  const rotation = number < 0 ? 0 : -WHEEL.indexOf(number) * step
  return (
    <div>
      <svg viewBox="0 0 240 240" width="240" height="240" className="max-w-full" aria-hidden="true">
        <circle cx="120" cy="120" r="114" fill="#d89c61" />
        <g className={number >= 0 ? 'roulette-wheel' : undefined}
          style={{ '--rotation': `${rotation}deg` } as CSSProperties}>
          {WHEEL.map((slot, index) => (
            <g key={slot} transform={`rotate(${index * step} 120 120)`}>
              <path d="M120 120 111.05 15.38 A105 105 0 0 1 128.95 15.38 Z"
                fill={slot === 0 ? '#3d8474' : RED.has(slot) ? '#9a3657' : '#241833'} stroke="#d89c61" strokeWidth=".7" />
              <text x="120" y="29" textAnchor="middle" fill="#fff3e0" fontSize="8">{slot}</text>
            </g>
          ))}
          <circle cx="120" cy="120" r="66" fill="#121f66" stroke="#d89c61" strokeWidth="4" />
          <path d="M120 75v90m-45-45h90" stroke="#d89c61" strokeWidth="4" />
          <circle cx="120" cy="120" r="12" fill="#ffd484" />
        </g>
        <path d="M112 0h16l-8 12Z" fill="#ffd484" />
        <g className={number >= 0 ? 'roulette-ball' : undefined}>
          <circle cx="120" cy="20" r="5" fill="#fff3e0" />
        </g>
      </svg>
      {number >= 0 && <p className="roulette-result text-center text-xl">Case {number} · {colorName(number)}</p>}
    </div>
  )
}

function ResultVisual({ game, round, artwork }: { game: string; round: Round | null; artwork: string }) {
  const result = round?.result
  if (!round || !result) return <img src={artwork} alt="" width="128" height="128" />
  if (game === 'dice') {
    const number = numeric(result.number)
    return <div className="w-full max-w-[22rem]">
      <div className="relative my-5 h-2 rounded-full bg-[#050a2a]" aria-hidden="true">
        <span className="dice-marker" style={{ '--position': `${(number - 1) / 99 * 100}%` } as CSSProperties} />
      </div>
      <div className="flex justify-between"><span>1</span><strong className="dice-result">Tirage {number}</strong><span>100</span></div>
    </div>
  }
  if (game === 'coin-flip') {
    return <div className="game-coin-toss text-center">
      <div className="game-coin" style={{ '--face': result.side === 'face' ? '180deg' : '0deg' } as CSSProperties}>
        <img src={artwork} alt="" width="128" height="128" />
        <img className="game-coin__reverse" src={coinFace} alt="" width="128" height="128" />
      </div>
      <span className="game-coin__shadow" aria-hidden="true" />
      <p className="game-coin__result font-bold capitalize">{String(result.side)}</p>
    </div>
  }
  if (game === 'slots') {
    return <div className="flex flex-wrap justify-center gap-2">
      {words(result.reels).map((name, index) => ({ name, id: `rouleau-${index}`, duration: 0.9 + index * 0.35 })).map(({ name, id, duration }) => (
        <div className="game-reel" key={id}>
          <div className="game-reel__strip" style={{ animationDuration: `${duration}s` }}>
            {SLOT_FILLER.map((filler) => (
              <div className="game-reel__cell" key={filler.id} aria-hidden="true"><CasinoSymbol name={filler.name} /></div>
            ))}
            <div className="game-reel__cell game-reel__symbol"><CasinoSymbol name={name} /><p className="capitalize">{name}</p></div>
          </div>
        </div>
      ))}
    </div>
  }
  if (game === 'blackjack') {
    return <div className="grid gap-5">
      <Cards label="Croupier" cards={words(result.dealer)} score={result.dealer_total} hidden={round.status === 'RUNNING'} />
      <Cards label="Votre main" cards={words(result.player)} score={result.player_total} />
    </div>
  }
  if (game === 'rock-paper-scissors') {
    return <div className="flex flex-wrap justify-center gap-6 text-center">
      <div className="game-choice"><p>Vous</p><div className="game-choice__hand"><CasinoSymbol name={String(result.player)} /></div><p>{String(result.player)}</p></div>
      <div className="game-choice game-choice--opponent"><p>Musée</p><div className="game-choice__hand"><CasinoSymbol name={String(result.opponent)} /></div><p>{String(result.opponent)}</p></div>
    </div>
  }
  const dice = numbers(result.dice).map((value, index) => ({ value, id: `de-${index}`, delay: index * 120 }))
  return <div className="text-center">
    <div className="mb-3 flex justify-center gap-3">
      {dice.map(({ value, id, delay }) => <div key={id} className="game-die" style={{ animationDelay: `${delay}ms` }}><DiceFace value={value} /></div>)}
    </div>
    <p>Total {String(result.total)}</p>
    <p>{result.point == null ? 'Premier lancer' : `Point à refaire · ${result.point}`}</p>
  </div>
}

const CONFETTI = Array.from({ length: 12 }, (_, index) => index)
/** Moment où le résultat est visible, pour lancer les confettis après l’animation du jeu. */
const REVEAL: Record<string, number> = {
  plinko: 1.6, roulette: 3.2, slots: 1.7, 'coin-flip': 1.2, dice: 1.1, 'rock-paper-scissors': 1.3, craps: 0.9, blackjack: 0.5, crash: 0.5,
}

function roundOutcome(round: Round | null) {
  if (!round || round.status === 'RUNNING') return undefined
  return round.payout > round.stake ? 'win' : 'lose'
}

export function GameVisual({ game, round, artwork, motion }: {
  game: string; round: Round | null; artwork: string; motion: boolean
}) {
  const result = round?.result
  let visual
  if (game === 'plinko') visual = <Plinko result={result} />
  else if (game === 'crash') visual = <Crash round={round} rocket={artwork} />
  else if (game === 'roulette') visual = <RouletteWheel result={result} />
  else visual = <ResultVisual game={game} round={round} artwork={artwork} />
  const outcome = roundOutcome(round)
  return (
    <div className={`game-stage casino-gallery__artwork ${motion ? '' : 'game-stage--still'}`} data-game={game} data-outcome={outcome}>
      <div key={round ? `${round.id}:${round.version}` : game} className="grid w-full place-items-center p-5">
        {visual}
        {outcome === 'win' && <div className="game-confetti" aria-hidden="true">
          {CONFETTI.map((piece) => <span key={piece} style={{ '--angle': `${piece * 30}deg`, animationDelay: `${REVEAL[game] ?? 0.5}s` } as CSSProperties} />)}
        </div>}
      </div>
    </div>
  )
}
