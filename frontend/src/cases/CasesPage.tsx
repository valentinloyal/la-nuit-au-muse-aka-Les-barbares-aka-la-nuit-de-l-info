import type { CSSProperties } from 'react'
import { Link } from '../navigation'
import { rarityLabels } from './types'
import { useWallet } from '../wallet/useWallet'
import { MuseumIcon } from './MuseumIcon'
import { CaseArtwork } from './CaseArtwork'
import { LoadState, TokenAmount, WalletAmount } from './MuseumControls'
import type { MuseumCase } from './types'
import { useMuseumData } from './useMuseumData'
import './MuseumCases.css'

export default function CasesPage() {
  const { token, ready } = useWallet()
  const { data, error, retry } = useMuseumData<MuseumCase[]>(ready ? '/cases' : null, token)
  return (
    <main className="museum-theme museum-page">
      <div className="museum-shell">
        <Link className="museum-back" href="/">Retour au musée</Link>
        <header className="museum-heading">
          <div>
            <h1>Les caisses du musée</h1>
            <p>Retrouvez les événements qui ont marqué notre époque et explorez les futurs possibles.</p>
          </div>
          <WalletAmount />
        </header>
        <nav className="museum-actions" aria-label="Collection">
          <Link className="museum-button" href="/account/collection"><MuseumIcon name="collection" />Ma collection</Link>
          <Link className="museum-button subtle" href="/account/openings">Historique des ouvertures</Link>
        </nav>
        {!data && <LoadState error={error} retry={retry} />}
        {data?.length === 0 && <p>Aucune caisse n’est disponible pour le moment.</p>}
        {data && (
          <ul className="case-grid" role="list">
            {data.map((item) => (
              <li className="case-card" key={item.id} style={{ '--case-accent': item.accent_color } as CSSProperties}>
                <CaseArtwork item={item} />
                <div className="case-card-body">
                  <h2>{item.name}</h2>
                  <p>{item.description}</p>
                  <strong><TokenAmount amount={item.price} /></strong>
                  <p className="museum-meta">{item.remaining} {item.remaining === 1 ? 'événement accessible' : 'événements accessibles'}</p>
                  <ul className="available-rarities" aria-label="Raretés disponibles">
                    {item.odds.filter(({ probability }) => probability > 0).map(({ rarity }) => (
                      <li key={rarity}>{rarityLabels[rarity]}</li>
                    ))}
                  </ul>
                  <Link className="museum-button" href={`/cases/${encodeURIComponent(item.id)}`}>Voir {item.name}</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
