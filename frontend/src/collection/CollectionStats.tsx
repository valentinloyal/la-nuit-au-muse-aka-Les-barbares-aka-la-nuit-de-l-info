import type { CSSProperties } from 'react'
import { CATEGORIES, RARITIES, RARITY_COLORS, rarityLabels } from '../cases/types'
import type { CollectionStats as Stats } from '../cases/types'
import { percentFormat } from '../cases/museumFormat'
import { EventGrid } from './EventGrid'

function Row({ label, value, total, color }: { label: string; value: number; total: number; color?: string }) {
  return (
    <div style={color ? { '--rarity': color } as CSSProperties : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <span className="bar" aria-hidden="true"><span style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></span>
    </div>
  )
}

export function CollectionStats({ stats }: { stats: Stats }) {
  return (
    <section className="museum-panel" aria-labelledby="progress-heading">
      <div className="collection-hero">
        <div>
          <h3 id="progress-heading">Progression</h3>
          <p className="collection-count">{stats.unlocked} / {stats.total} événements</p>
          <p className="museum-meta">{percentFormat.format(stats.total ? stats.unlocked / stats.total : 0)} de progression</p>
          <progress value={stats.unlocked} max={Math.max(stats.total, 1)} aria-label="Progression de la collection" />
        </div>
        <div className="collection-breakdowns">
          <section>
            <h4>Période</h4>
            <dl className="collection-breakdown">
              <Row label="Historiques" value={stats.historical} total={stats.unlocked} />
              <Row label="Projections futures" value={stats.future} total={stats.unlocked} />
            </dl>
          </section>
          <section>
            <h4>Par catégorie</h4>
            <dl className="collection-breakdown">
              {CATEGORIES.map((category) => (
                <Row key={category} label={category} value={stats.by_category[category] ?? 0} total={stats.unlocked} />
              ))}
            </dl>
          </section>
          <section>
            <h4>Par rareté</h4>
            <dl className="collection-breakdown">
              {RARITIES.map((rarity) => (
                <Row key={rarity} label={rarityLabels[rarity]} value={stats.by_rarity[rarity] ?? 0}
                  total={stats.unlocked} color={RARITY_COLORS[rarity]} />
              ))}
            </dl>
          </section>
        </div>
      </div>
      {stats.recent.length > 0 && <section><h4>Derniers événements obtenus</h4><EventGrid events={stats.recent} /></section>}
    </section>
  )
}
