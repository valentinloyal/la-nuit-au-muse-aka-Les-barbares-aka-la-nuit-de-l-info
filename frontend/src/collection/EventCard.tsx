import type { CSSProperties } from 'react'
import tech from '../assets/events/technologie.svg'
import science from '../assets/events/sciences.svg'
import culture from '../assets/events/culture.svg'
import { RARITY_COLORS, rarityLabels } from '../cases/types'
import type { EventRecord } from '../cases/types'
import { MuseumIcon } from '../cases/MuseumIcon'
import { safeUrl } from './eventLinks'

const illustrations: Record<string, string> = { Technologie: tech, Sciences: science, Culture: culture }

export function EventImage({ event }: { event: EventRecord }) {
  const fallback = illustrations[event.category] ?? culture
  const source = safeUrl(event.image_url) ?? fallback
  return <img src={source} width="400" height="180" loading="lazy" alt="" referrerPolicy="no-referrer"
    onError={({ currentTarget }) => { if (currentTarget.getAttribute('src') !== fallback) currentTarget.src = fallback }} />
}

export function EventBadges({ event }: { event: EventRecord }) {
  return (
    <span className="event-badges">
      <span className="rarity-badge" style={{ '--rarity': RARITY_COLORS[event.rarity] } as CSSProperties}><MuseumIcon name="rarity" />{rarityLabels[event.rarity] ?? event.rarity}</span>
      <span><MuseumIcon name={event.is_future ? 'future' : 'history'} />{event.is_future ? 'Projection future — scénario hypothétique' : 'Événement historique'}</span>
    </span>
  )
}

export function EventCard({ event, owned, onSelect }: {
  event: EventRecord
  owned: boolean
  onSelect: () => void
}) {
  return (
    <button type="button" className="event-card" onClick={onSelect} data-rarity={event.rarity} data-owned={owned}
      style={{ '--rarity': RARITY_COLORS[event.rarity] } as CSSProperties}>
      <EventImage event={event} />
      <span className="event-card-body">
        <span className="museum-meta">{event.year} · {event.category}</span>
        <strong>{event.title}</strong>
        <EventBadges event={event} />
        <span className="event-state">{owned ? 'Obtenu' : 'À découvrir'}</span>
      </span>
    </button>
  )
}
