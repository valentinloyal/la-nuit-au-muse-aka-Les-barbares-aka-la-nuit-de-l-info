import { useEffect, useRef } from 'react'
import { EventBadges, EventImage } from './EventCard'
import { resourceEntries } from './eventLinks'
import type { CollectionEvent, EventRecord, Json } from '../cases/types'

import { displayDate } from '../cases/museumFormat'

function Resources({ title, data }: { title: string; data: Json }) {
  const resources = resourceEntries(data)
  if (!resources.length) return null
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {resources.map(({ label, url }, index) => (
          <li key={index}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{label}</a> : label}</li>
        ))}
      </ul>
    </section>
  )
}

export function EventArticle({ event }: { event: EventRecord }) {
  return (
    <article className="event-detail">
      <EventImage event={event} />
      <p className="museum-meta">{event.year} · {event.category}</p>
      <h2>{event.title}</h2>
      <EventBadges event={event} />
      {event.description && <p>{event.description}</p>}
      {event.impact && <section><h3>Réussite et impact</h3><p>{event.impact}</p></section>}
      <Resources title="Sources bibliographiques" data={event.sources} />
      <Resources title="Ressources complémentaires et vidéos" data={event.additional_info} />
    </article>
  )
}

export function EventDetails({ event, close }: { event: CollectionEvent; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog ref={dialog} className="event-dialog museum-theme" aria-label={event.title} onCancel={close}>
      <button className="museum-button subtle" type="button" onClick={close}>Fermer</button>
      <EventArticle event={event} />
      {event.unlocked_at && (
        <p>Obtenu le {displayDate.format(new Date(event.unlocked_at))}
          {event.origin_name && ` avec ${event.origin_name}`}</p>
      )}
    </dialog>
  )
}
