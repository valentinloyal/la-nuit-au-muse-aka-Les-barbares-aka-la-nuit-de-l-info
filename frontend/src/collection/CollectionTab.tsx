import { useState } from 'react'
import { Link } from '../navigation'
import { LoadState, Pagination } from '../cases/MuseumControls'
import { useMuseumData } from '../cases/useMuseumData'
import type { CollectionEvent, CollectionStats as Stats, Page } from '../cases/types'
import { CollectionFilters } from './CollectionFilters'
import { CollectionStats } from './CollectionStats'
import { EventGrid } from './EventGrid'

import '../cases/MuseumCases.css'

const limit = 12

export default function CollectionTab({ token }: { token: string }) {
  const [catalogue, setCatalogue] = useState(false)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const query = new URLSearchParams({ page: String(page), limit: String(limit), catalogue: String(catalogue) })
  for (const [field, value] of Object.entries(filters)) {
    if (value.trim() && (catalogue || field !== 'owned')) query.set(field, value.trim())
  }
  const stats = useMuseumData<Stats>('/collection/stats', token)
  const inventory = useMuseumData<Page<CollectionEvent>>(`/collection?${query}`, token)

  function setMode(next: boolean) {
    setCatalogue(next)
    setPage(1)
  }

  return (
    <div className="museum-theme account-collection">
      <h2>Ma collection</h2>
      {stats.data ? <CollectionStats stats={stats.data} /> : <LoadState error={stats.error} retry={stats.retry} />}
      <section className="museum-panel" aria-label="Inventaire">
        <div className="museum-actions" role="group" aria-label="Mode de collection">
          <button type="button" className="museum-button subtle" onClick={() => setMode(false)}
            aria-pressed={!catalogue}>Mes événements</button>
          <button type="button" className="museum-button subtle" onClick={() => setMode(true)}
            aria-pressed={catalogue}>Catalogue complet</button>
        </div>
        <CollectionFilters catalogue={catalogue} search={filters} update={(field, value) => {
          setFilters((previous) => ({ ...previous, [field]: value }))
          setPage(1)
        }} />
        {!inventory.data && <LoadState error={inventory.error} retry={inventory.retry} />}
        {inventory.data?.total === 0 && (
          <div className="museum-empty">
            {stats.data?.unlocked === 0 && !catalogue
              ? <><p>Votre collection commence avec votre première découverte.</p><Link href="/cases">Explorer les caisses</Link></>
              : <p>Aucun événement ne correspond à ces filtres.</p>}
          </div>
        )}
        {inventory.data && (
          <>
            <EventGrid events={inventory.data.items} />
            <Pagination page={page} total={inventory.data.total} limit={limit} change={setPage} />
          </>
        )}
      </section>
    </div>
  )
}
