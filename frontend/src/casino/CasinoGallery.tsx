import { useState } from 'react'
import { Link } from '../navigation'
import { FlowSteps } from '../salon/FlowSteps'
import { SalonLayout } from '../salon/SalonLayout'
import { WalletAmount } from '../cases/MuseumControls'
import tokens from '../assets/casino/wallet.svg'
import { illustrations } from './illustrations'

export function CasinoGallery() {
  const [preview, setPreview] = useState(0)

  return (
    <SalonLayout
      back={{ href: '/', label: 'Retour au musée' }}
      eyebrow="Étape 1 · Gagner des jetons"
      title="Casino du musée"
      intro={<p>Neuf jeux solo avec les jetons fictifs du musée. Gagnez-en assez pour ouvrir les caisses et compléter votre collection.</p>}
      aside={<>
        <WalletAmount />
        <nav className="museum-actions" aria-label="Casino">
          <Link className="museum-button subtle" href="/casino/history">Historique personnel</Link>
          <Link className="museum-button" href="/cases">Caisses du musée</Link>
        </nav>
      </>}
    >
      <FlowSteps current="earn" />

      <section className="salon-presence" aria-labelledby="presence-title">
        <img src={tokens} alt="" width="56" height="56" />
        <div>
          <h2 id="presence-title">Des jetons sans miser</h2>
          <p>Restez sur le site : chaque minute de visite active crédite 10 jetons sur votre compte, sans rien jouer.</p>
        </div>
      </section>

      <div className="salon-section-title">
        <h2>Les jeux</h2>
        <button type="button" className="casino-gallery__play" onClick={() => setPreview((count) => count + 1)}>
          Animer les illustrations
        </button>
      </div>

      <ul className="casino-gallery__grid" role="list">
        {illustrations.map(({ id, title, caption, category, src }) => (
          <li className="casino-gallery__card" key={id}>
            <div className="casino-gallery__artwork" data-game={id}>
              <img
                key={preview}
                className={preview > 0 ? 'casino-gallery__animated' : undefined}
                src={src}
                alt=""
                width="128"
                height="128"
              />
            </div>
            <div className="casino-gallery__caption">
              <span className="salon-chip">{category}</span>
              <h2><Link href={`/casino/${id}`}>{title}</Link></h2>
              <p>{caption}</p>
            </div>
          </li>
        ))}
      </ul>

      <section id="regles" className="salon-panel mt-10">
        <h2>Règles générales</h2>
        <p>Les jeux utilisent les jetons fictifs de votre compte. Le serveur fixe les résultats et chaque fiche indique les probabilités avant la mise.</p>
      </section>
    </SalonLayout>
  )
}
