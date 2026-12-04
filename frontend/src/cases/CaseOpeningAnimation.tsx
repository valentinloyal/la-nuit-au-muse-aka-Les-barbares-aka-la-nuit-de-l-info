import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { RARITY_COLORS } from './types'
import { EventArticle } from '../collection/EventDetails'
import { useDuck } from '../hooks/useDuck'
import { displayDate } from './museumFormat'
import { Link } from '../navigation'
import { CaseArtwork } from './CaseArtwork'
import { TokenAmount } from './MuseumControls'
import type { Opening } from './types'

export function CaseOpeningAnimation({ opening, disabled, close }: {
  opening: Opening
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
    const timer = window.setTimeout(() => setRevealed(true), 1700)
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
        <button type="button" className="museum-button subtle" onClick={() => setRevealed(true)}>
          Passer l’animation
        </button>
      </section>
    )
  }

  return (
    <section className="opened-event" data-reduced={disabled || systemReduced} aria-labelledby="case-result-title"
      style={{ '--rarity': RARITY_COLORS[opening.event.rarity] } as CSSProperties}>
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
