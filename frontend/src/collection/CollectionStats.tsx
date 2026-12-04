import { CATEGORIES, RARITIES, rarityLabels } from '../cases/types'
import type { CollectionStats as Stats } from '../cases/types'
import { percentFormat } from '../cases/museumFormat'
import { EventGrid } from './EventGrid'

export function CollectionStats({ stats }: { stats: Stats }) {
  return (
    <section className="museum-panel" aria-labelledby="progress-heading">
      <h3 id="progress-heading">Progression</h3>
      <p className="collection-count">{stats.unlocked} / {stats.total} événements</p>
      <p>{percentFormat.format(stats.total ? stats.unlocked / stats.total : 0)} de progression</p>
      <progress value={stats.unlocked} max={Math.max(stats.total, 1)} aria-label="Progression de la collection" />
      <dl className="collection-breakdown">
        <div><dt>Historiques</dt><dd>{stats.historical}</dd></div>
        <div><dt>Projections futures</dt><dd>{stats.future}</dd></div>
      </dl>
      <div className="collection-breakdowns">
        <section>
          <h4>Par catégorie</h4>
          <dl className="collection-breakdown">
            {CATEGORIES.map((category) => <div key={category}><dt>{category}</dt><dd>{stats.by_category[category] ?? 0}</dd></div>)}
          </dl>
        </section>
        <section>
          <h4>Par rareté</h4>
          <dl className="collection-breakdown">
            {RARITIES.map((rarity) => <div key={rarity}><dt>{rarityLabels[rarity]}</dt><dd>{stats.by_rarity[rarity] ?? 0}</dd></div>)}
          </dl>
        </section>
      </div>
      {stats.recent.length > 0 && <section><h4>Derniers événements obtenus</h4><EventGrid events={stats.recent} /></section>}
    </section>
  )
}
