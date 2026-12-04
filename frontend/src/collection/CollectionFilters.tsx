import { useId } from 'react'
import { MuseumIcon } from '../cases/MuseumIcon'
import { CATEGORIES, RARITIES, rarityLabels } from '../cases/types'

const sortChoices = {
  obtained_desc: 'Obtention, plus récente',
  obtained_asc: 'Obtention, plus ancienne',
  year_asc: 'Année, croissante',
  year_desc: 'Année, décroissante',
  rarity_asc: 'Rareté, croissante',
  rarity_desc: 'Rareté, décroissante',
  title: 'Titre, ordre alphabétique',
}

export function CollectionFilters({ catalogue, search, update }: {
  catalogue: boolean
  search: Record<string, string>
  update: (name: string, value: string) => void
}) {
  const labelId = useId()
  const options = (name: string, label: string, choices: Record<string, string>, placeholder?: string) => (
    <label className="museum-field"><span className="museum-icon-label" id={`${labelId}-${name}`}><MuseumIcon name="filter" />{label}</span>
      <select aria-labelledby={`${labelId}-${name}`} value={search[name] ?? (placeholder ? '' : Object.keys(choices)[0])}
        onChange={(event) => update(name, event.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {Object.entries(choices).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  )
  const year = (name: string, label: string) => (
    <label className="museum-field">{label}
      <input type="number" min="1" max="9999" value={search[name] ?? ''}
        onChange={(event) => update(name, event.target.value)} />
    </label>
  )
  return (
    <div className="collection-filters">
      <label className="museum-field"><span className="museum-icon-label"><MuseumIcon name="search" />Rechercher par titre</span>
        <input type="search" maxLength={120} value={search.search ?? ''}
          onChange={(event) => update('search', event.target.value)} />
      </label>
      {options('sort', 'Trier par', sortChoices)}
      {options('category', 'Catégorie', Object.fromEntries(CATEGORIES.map((category) => [category, category])), 'Toutes')}
      {options('rarity', 'Rareté', Object.fromEntries(RARITIES.map((rarity) => [rarity, rarityLabels[rarity]])), 'Toutes')}
      {options('is_future', 'Période', { false: 'Historique', true: 'Projection future' }, 'Toutes')}
      {catalogue && options('owned', 'Obtention', { true: 'Obtenu', false: 'À découvrir' }, 'Tous les états')}
      {year('year', 'Année')}
      {year('year_from', 'Depuis l’année')}
      {year('year_to', 'Jusqu’à l’année')}
    </div>
  )
}
