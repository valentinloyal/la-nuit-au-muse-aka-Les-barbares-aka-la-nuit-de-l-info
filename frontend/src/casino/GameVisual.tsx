import type { CSSProperties } from 'react'
import coinFace from '../assets/casino/coin-flip-face.svg'
import type { Round } from './casinoApi'

const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const PIPS = [
  [], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
]
const MULTIPLIERS = [8, 3, 1, 0, 0, 0, 1, 3, 8]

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

function Plinko({ result }: { result?: Round['result'] }) {
  const values: unknown[] = Array.isArray(result?.balls) ? result.balls : [result]
  const drops = values.flatMap((value) => {
    if (!value || typeof value !== 'object' || !('pocket' in value) || !('path' in value)) return []
    const pocket = numeric(value.pocket, -1)
    if (!Number.isInteger(pocket) || pocket < 0 || pocket >= MULTIPLIERS.length) return []
    return [{ pocket, path: numbers(value.path) }]
  })
  const hits = MULTIPLIERS.map((_, index) => drops.filter(({ pocket }) => index === pocket).length)

  return (
    <div className="w-full max-w-[25rem]">
      <svg viewBox="0 0 264 222" className="w-full" aria-hidden="true">
        {Array.from({ length: 8 }, (_, row) => (
          <g key={row}>{Array.from({ length: row + 1 }, (_, peg) => (
            <circle key={peg} cx={132 + (2 * peg - row) * 14} cy={46 + row * 20} r="3" fill="#dbc2ff" />
          ))}</g>
        ))}
        {drops.length === 0 && <circle cx="132" cy="28" r="7" fill="#ffd484" />}
        {drops.map(({ path }, index) => {
          const coordinates = path.map((_direction, row) => {
            const right = path.slice(0, row + 1).reduce((sum, step) => sum + step, 0)
            return `L ${132 + (2 * right - row - 1) * 14} ${40 + (row + 1) * 20}`
          })
          return <circle key={index} className="plinko-ball" r="7"
            fill={['#ffd484', '#79cbbb', '#dbc2ff', '#f3a5b6'][index % 4]}
            style={{
              offsetPath: `path("M 132 28 ${coordinates.join(' ')}")`,
              animationDelay: `${index * 100}ms`,
            }} />
        })}
      </svg>
      <ol className="grid grid-cols-9 gap-1 text-center text-xs">
        {MULTIPLIERS.map((value, index) => (
          <li key={index} aria-label={`Case ${index + 1}, multiplicateur ${value}, ${hits[index]} bille(s)`}
            className={hits[index] ? 'rounded bg-[#ffd484] py-1 font-bold text-[#211730]' : 'rounded bg-[#211730] py-1'}>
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
          <path d="M24 20v104h232M24 90h232M24 56h232" fill="none" stroke="#715589" strokeWidth="1.5" />
          <clipPath id="crash-progress">
            <rect className="crash-rocket" x="24" y="0" width="230" height="150"
              style={{ transform: `scaleX(${progress})`, transformOrigin: '24px 0' }} />
          </clipPath>
          <path d="M24 124 Q139 124 254 29" stroke={crashed ? '#f3a5b6' : '#9ad9c9'}
            strokeWidth="4" fill="none" clipPath="url(#crash-progress)" />
          <image className="crash-rocket" href={rocket} width="36" height="36" x="-18" y="-18"
            style={{ transform: `translate(${x}px, ${y}px)` }} />
        </svg>
      </div>
      <p className="text-center text-3xl tabular-nums">{moneyMultiplier(value)}</p>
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
      <ul className="flex flex-wrap gap-2">
        {cards.map((card, index) => {
          const suit = card.slice(-1)
          const rank = card.slice(0, -1)
          return <li key={card} style={{ animationDelay: `${index * 80}ms` }} className="game-card"
            aria-label={`${rank} de ${suits[suit]}`}>
            <span aria-hidden="true">{rank} {glyphs[suit]}</span>
          </li>
        })}
        {hidden && <li className="game-card game-card--hidden" aria-label="Carte du croupier masquée"><span aria-hidden="true">◆</span></li>}
      </ul>
    </div>
  )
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
          <circle cx="120" cy="120" r="66" fill="#513466" stroke="#d89c61" strokeWidth="4" />
          <path d="M120 75v90m-45-45h90" stroke="#d89c61" strokeWidth="4" />
          <circle cx="120" cy="120" r="12" fill="#ffd484" />
        </g>
        <circle className={number >= 0 ? 'roulette-ball' : undefined} cx="120" cy="11" r="5" fill="#fff3e0" />
      </svg>
      {number >= 0 && <p className="text-center text-xl">Case {number} · {number === 0 ? 'verte' : RED.has(number) ? 'rouge' : 'noire'}</p>}
    </div>
  )
}

export function GameVisual({ game, round, artwork, motion }: {
  game: string; round: Round | null; artwork: string; motion: boolean
}) {
  const result = round?.result
  let visual
  if (game === 'plinko') visual = <Plinko result={result} />
  else if (game === 'crash') visual = <Crash round={round} rocket={artwork} />
  else if (game === 'roulette') visual = <RouletteWheel result={result} />
  else if (!result) visual = <img src={artwork} alt="" width="128" height="128" />
  else if (game === 'dice') {
    const number = numeric(result.number)
    visual = <div className="w-full max-w-[22rem]">
      <div className="relative my-5 h-2 rounded-full bg-[#211730]" aria-hidden="true">
        <span className="dice-marker" style={{ '--position': `${(number - 1) / 99 * 100}%` } as CSSProperties} />
      </div>
      <div className="flex justify-between"><span>1</span><strong>Tirage {number}</strong><span>100</span></div>
    </div>
  } else if (game === 'coin-flip') {
    visual = <div className="text-center">
      <div className="game-coin" style={{ '--face': result.side === 'face' ? '180deg' : '0deg' } as CSSProperties}>
        <img src={artwork} alt="" width="128" height="128" />
        <img className="game-coin__reverse" src={coinFace} alt="" width="128" height="128" />
      </div>
      <p className="font-bold capitalize">{String(result.side)}</p>
    </div>
  } else if (game === 'slots') {
    visual = <div className="flex flex-wrap justify-center gap-2">
      {words(result.reels).map((name, index) => (
        <div className="game-reel" key={index}>
          <div className="game-reel__symbol" style={{ animationDelay: `${index * 130}ms` }}>
            <CasinoSymbol name={name} /><p className="capitalize">{name}</p>
          </div>
        </div>
      ))}
    </div>
  } else if (game === 'blackjack') {
    visual = <div className="grid gap-5">
      <Cards label="Croupier" cards={words(result.dealer)} score={result.dealer_total} hidden={round.status === 'RUNNING'} />
      <Cards label="Votre main" cards={words(result.player)} score={result.player_total} />
    </div>
  } else if (game === 'rock-paper-scissors') {
    visual = <div className="flex flex-wrap justify-center gap-6 text-center">
      <div className="game-choice"><p>Vous</p><CasinoSymbol name={String(result.player)} /><p>{String(result.player)}</p></div>
      <div className="game-choice"><p>Musée</p><CasinoSymbol name={String(result.opponent)} /><p>{String(result.opponent)}</p></div>
    </div>
  } else {
    visual = <div className="text-center">
      <div className="mb-3 flex justify-center gap-3">
        {numbers(result.dice).map((value, index) => <div key={index} className="casino-gallery__animated"><DiceFace value={value} /></div>)}
      </div>
      <p>Total {String(result.total)}</p>
      <p>{result.point == null ? 'Premier lancer' : `Point à refaire · ${result.point}`}</p>
    </div>
  }
  return (
    <div className={`game-stage casino-gallery__artwork ${motion ? '' : 'game-stage--still'}`} data-game={game}>
      <div key={round ? `${round.id}:${round.version}` : game} className="grid w-full place-items-center p-5">{visual}</div>
    </div>
  )
}
