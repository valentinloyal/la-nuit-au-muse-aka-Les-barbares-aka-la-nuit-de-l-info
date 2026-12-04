import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { RARITY_COLORS, rarityLabels } from './types'
import { EventArticle } from '../collection/EventDetails'
import { useDuck } from '../hooks/useDuck'
import { displayDate } from './museumFormat'
import { Link } from '../navigation'
import { CaseArtwork } from './CaseArtwork'
import { TokenAmount } from './MuseumControls'
import { buildReel, REEL_DURATION, REEL_STOP, REVEAL_DELAY } from './reel'
import type { EventRecord, Opening } from './types'

/** Bande d’événements qui défile puis ralentit jusqu’à s’arrêter sur l’événement obtenu, sous le repère central. */
function Reel({ opening, pool }: { opening: Opening; pool?: EventRecord[] }) {
  const [{ tiles, offset }] = useState(() => buildReel(opening, pool))
  return (
    <div className="case-reel" aria-hidden="true">
      <div className="case-reel__track" style={{
        '--reel-stop': REEL_STOP, '--reel-offset': offset, '--reel-duration': `${REEL_DURATION}ms`,
      } as CSSProperties}>
        {tiles.map((tile) => (
          <div key={tile.key} className="case-reel__tile" data-won={tile.won}
            style={{ '--rarity': RARITY_COLORS[tile.rarity] } as CSSProperties}>
            {tile.title
              ? <><strong>{tile.year}</strong><span>{tile.title}</span></>
              : <><strong>?</strong><span>{rarityLabels[tile.rarity]}</span></>}
          </div>
        ))}
      </div>
      <span className="case-reel__marker" />
    </div>
  )
}

export function CaseOpeningAnimation({ opening, pool, disabled, close }: {
  opening: Opening
  pool?: EventRecord[]
  disabled: boolean
  close: () => void
}) {
  const [systemReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const { react } = useDuck()
  const [revealed, setRevealed] = useState(false)
  const showResult = revealed || disabled || systemReduced
  const title = useRef<HTMLHeadingElement>(null)
  const announced = useRef(false)
  const rarity = opening.rarity_at_opening

  useEffect(() => {
    if (showResult) {
      title.current?.focus()
      if (!announced.current) {
        announced.current = true
        react(rarity === 'common' || rarity === 'uncommon' ? 'case_opened' : 'rare_event_unlocked')
      }
      return
    }
    const timer = window.setTimeout(() => setRevealed(true), REVEAL_DELAY)
    return () => window.clearTimeout(timer)
  }, [rarity, react, showResult])

  if (!showResult) {
    return (
      <section className="case-reveal" data-case={opening.case_id} aria-label="Animation d’ouverture">
        <p role="status">Découverte de votre événement…</p>
        <div className="case-stage" aria-hidden="true">
          <div className="case-aura" />
          <CaseArtwork item={opening.case} lazy={false} layered />
        </div>
        <Reel opening={opening} pool={pool} />
        <button type="button" className="museum-button subtle" onClick={() => setRevealed(true)}>
          Passer l’animation
        </button>
      </section>
    )
  }

  return (
    <section className="opened-event" data-reduced={disabled || systemReduced} aria-labelledby="case-result-title"
      style={{ '--rarity': RARITY_COLORS[opening.event.rarity] } as CSSProperties}>
      <p className="opened-event__rarity">{rarityLabels[opening.event.rarity]}</p>
      <h2 id="case-result-title" ref={title} tabIndex={-1}>Nouvel événement obtenu</h2>
      <EventArticle event={opening.event} />
      <p>Obtenu le {displayDate.format(new Date(opening.created_at))} avec {opening.case.name}.</p>
      <p>Ouverture · <TokenAmount amount={opening.price_paid} /></p>
      <div className="museum-actions">
        <Link className="museum-button" href="/account/collection">Ma collection</Link>
        <button className="museum-button subtle" type="button" onClick={close}>Fermer le résultat</button>
      </div>
    </section>
  )
}
