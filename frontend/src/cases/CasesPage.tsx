import type { CSSProperties } from 'react'
import { Link } from '../navigation'
import { FlowSteps } from '../salon/FlowSteps'
import { SalonLayout } from '../salon/SalonLayout'
import { RARITY_COLORS, rarityLabels } from './types'
import { useWallet } from '../wallet/useWallet'
import { MuseumIcon } from './MuseumIcon'
import { CaseArtwork } from './CaseArtwork'
import { LoadState, TokenAmount, WalletAmount } from './MuseumControls'
import { percentFormat } from './museumFormat'
import type { MuseumCase } from './types'
import { useMuseumData } from './useMuseumData'

function accessibleLabel(remaining: number) {
  return remaining === 1 ? 'événement accessible' : 'événements accessibles'
}

/** Répartition des raretés encore possibles, en une barre de couleurs. */
function OddsStrip({ item }: { item: MuseumCase }) {
  const odds = item.odds.filter(({ probability }) => probability > 0)
  return (
    <div className="case-strip">
      <ul aria-label="Raretés disponibles">
        {odds.map(({ rarity, probability }) => (
          <li key={rarity} title={`${rarityLabels[rarity]} · ${percentFormat.format(probability)}`}
            style={{ flexGrow: probability, '--rarity': RARITY_COLORS[rarity] } as CSSProperties}>
            <span className="sr-only">{rarityLabels[rarity]} · {percentFormat.format(probability)}</span>
          </li>
        ))}
      </ul>
      {odds.length > 0 && <p aria-hidden="true"><span>{rarityLabels[odds[0].rarity]}</span><span>{rarityLabels[odds.at(-1)!.rarity]}</span></p>}
    </div>
  )
}

export default function CasesPage() {
  const { token, ready } = useWallet()
  const { data, error, retry } = useMuseumData<MuseumCase[]>(ready ? '/cases' : null, token)
  return (
    <SalonLayout
      back={{ href: '/', label: 'Retour au musée' }}
      eyebrow="Étape 2 · Dépenser ses tepicoins"
      title="Les caisses du musée"
      intro={<p>Chaque caisse tire un événement que vous ne possédez pas encore. Plus il est rare, plus il est précieux pour votre collection.</p>}
      aside={<>
        {!token && <WalletAmount />}
        <nav className="museum-actions" aria-label="Collection">
          <Link className="museum-button" href="/account/collection"><MuseumIcon name="collection" />Ma collection</Link>
          <Link className="museum-button subtle" href="/account/openings">Historique des ouvertures</Link>
        </nav>
      </>}
    >
      <FlowSteps current="open" />
      {!data && <LoadState error={error} retry={retry} />}
      {data?.length === 0 && <p>Aucune caisse n’est disponible pour le moment.</p>}
      {data && (
        <ul className="case-grid">
          {data.map((item, index) => (
            <li className="case-card" key={item.id} data-complete={item.remaining === 0}
              style={{ '--case-accent': item.accent_color } as CSSProperties}>
              <div className="case-card-stage">
                <span className="case-serial" aria-hidden="true">N° {String(index + 1).padStart(3, '0')}</span>
                <CaseArtwork item={item} />
                <strong className="case-price"><TokenAmount amount={item.price} /></strong>
                <span className="case-card-count" aria-hidden="true">{item.unlocked} / {item.total}</span>
              </div>
              <div className="case-card-body">
                <h2><Link className="case-card-link" href={`/cases/${encodeURIComponent(item.id)}`}>{item.name}</Link></h2>
                <p>{item.description}</p>
                <div className="salon-progress">
                  <span><span>Progression</span><span>{item.unlocked} / {item.total}</span></span>
                  <progress max={Math.max(item.total, 1)} value={item.unlocked} aria-label={`Progression de ${item.name}`} />
                </div>
                <OddsStrip item={item} />
                <div className="case-card-footer">
                  <p className="museum-meta">{item.remaining} {accessibleLabel(item.remaining)}</p>
                  <span className="case-card-cta" aria-hidden="true">Voir la caisse →</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SalonLayout>
  )
}
