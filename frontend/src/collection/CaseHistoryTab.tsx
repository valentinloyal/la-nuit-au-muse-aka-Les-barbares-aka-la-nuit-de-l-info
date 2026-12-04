import { useId, useState } from 'react'
import { Link } from '../navigation'
import { CaseArtwork } from '../cases/CaseArtwork'
import { LoadState, Pagination, TokenAmount } from '../cases/MuseumControls'
import { useMuseumData } from '../cases/useMuseumData'
import { RARITIES, rarityLabels } from '../cases/types'
import type { CollectionEvent, Opening, Page } from '../cases/types'
import { EventDetails } from './EventDetails'
import { displayDate } from '../cases/museumFormat'

import '../cases/MuseumCases.css'

const limit = 10

interface HistoryPage extends Page<Opening> {
  cases: { id: string; name: string }[]
}

export default function CaseHistoryTab({ token }: { token: string }) {
  const labelId = useId()
  const [filters, setFilters] = useState({ case_id: '', rarity: '', sort: 'newest' })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<CollectionEvent>()
  const query = new URLSearchParams({ page: String(page), limit: String(limit), sort: filters.sort })
  if (filters.case_id) query.set('case_id', filters.case_id)
  if (filters.rarity) query.set('rarity', filters.rarity)
  const openings = useMuseumData<HistoryPage>(`/cases/openings?${query}`, token)

  function filter(field: keyof typeof filters, value: string) {
    setFilters((previous) => ({ ...previous, [field]: value }))
    setPage(1)
  }

  return (
    <section className="museum-theme account-collection">
      <h2>Historique des ouvertures</h2>
      <div className="museum-panel">
        <div className="collection-filters">
          <label className="museum-field"><span id={`${labelId}-case`}>Caisse</span>
            <select aria-labelledby={`${labelId}-case`} value={filters.case_id} onChange={(event) => filter('case_id', event.target.value)}>
              <option value="">Toutes</option>
              {openings.previousData?.cases.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="museum-field"><span id={`${labelId}-rarity`}>Rareté</span>
            <select aria-labelledby={`${labelId}-rarity`} value={filters.rarity} onChange={(event) => filter('rarity', event.target.value)}>
              <option value="">Toutes</option>
              {RARITIES.map((rarity) => <option value={rarity} key={rarity}>{rarityLabels[rarity]}</option>)}
            </select>
          </label>
          <label className="museum-field"><span id={`${labelId}-sort`}>Date d’ouverture</span>
            <select aria-labelledby={`${labelId}-sort`} value={filters.sort} onChange={(event) => filter('sort', event.target.value)}>
              <option value="newest">Plus récente d’abord</option>
              <option value="oldest">Plus ancienne d’abord</option>
            </select>
          </label>
        </div>
        {!openings.data && <LoadState error={openings.error} retry={openings.retry} />}
        {openings.data?.total === 0 && (
          <div className="museum-empty"><p>Aucune ouverture dans cette sélection.</p><Link href="/cases">Voir les caisses</Link></div>
        )}
        {openings.data && (
          <>
            <ul className="history-list" role="list">
              {openings.data.items.map((opening) => (
                <li key={opening.opening_id}>
                  <CaseArtwork item={opening.case} />
                  <div>
                    <p className="museum-meta">{opening.case.name} · <time dateTime={opening.created_at}>{displayDate.format(new Date(opening.created_at))}</time></p>
                    <button className="history-event" type="button" onClick={() => setSelected({
                      ...opening.event, unlocked_at: opening.created_at,
                      obtained_from: opening.case_id, origin_name: opening.case.name,
                    })}>{opening.event.title}</button>
                    <p>{rarityLabels[opening.rarity_at_opening]} · <TokenAmount amount={opening.price_paid} /></p>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={page} total={openings.data.total} limit={limit} change={setPage} />
          </>
        )}
      </div>
      {selected && <EventDetails event={selected} close={() => setSelected(undefined)} />}
    </section>
  )
}
