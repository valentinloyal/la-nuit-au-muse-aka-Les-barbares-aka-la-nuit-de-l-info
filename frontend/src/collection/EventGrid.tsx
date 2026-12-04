import { useState } from 'react'
import type { CollectionEvent } from '../cases/types'
import { EventCard } from './EventCard'
import { EventDetails } from './EventDetails'

export function EventGrid({ events }: { events: CollectionEvent[] }) {
  const [selected, setSelected] = useState<CollectionEvent>()
  return (
    <>
      <ul className="event-grid" role="list">
        {events.map((event) => (
          <li key={event.id}>
            <EventCard event={event} owned={Boolean(event.unlocked_at)} onSelect={() => setSelected(event)} />
          </li>
        ))}
      </ul>
      {selected && <EventDetails event={selected} close={() => setSelected(undefined)} />}
    </>
  )
}
