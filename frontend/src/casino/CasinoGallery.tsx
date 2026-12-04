import { useState } from 'react'
import { Link } from '../navigation'
import { illustrations } from './illustrations'
import './CasinoGallery.css'

export function CasinoGallery() {
  const [preview, setPreview] = useState(0)

  return (
    <main className="casino-gallery">
      <div className="casino-gallery__content">
        <Link className="casino-gallery__back" href="/">Retour au musée</Link>
        <header className="casino-gallery__header">
          <div>
            <h1>Casino du musée</h1>
            <p>Neuf jeux solo avec les jetons fictifs du musée.</p>
            <nav className="mt-4 flex flex-wrap gap-4" aria-label="Casino">
              <Link className="casino-gallery__back" href="/casino/history">Historique personnel</Link>
              <Link className="casino-gallery__back" href="/cases">Caisses du musée</Link>
              <a className="casino-gallery__back" href="#regles">Règles générales</a>
            </nav>
          </div>
          <button type="button" className="casino-gallery__play" onClick={() => setPreview((count) => count + 1)}>
            Animer les illustrations
          </button>
        </header>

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
                <span className="text-xs capitalize">{category}</span>
                <h2><Link className="casino-gallery__back" href={`/casino/${id}`}>{title}</Link></h2>
                <p>{caption}</p>
              </div>
            </li>
          ))}
        </ul>
        <section id="regles" className="mt-8 border-t border-[#554064] pt-5">
          <h2 className="mb-2 font-serif text-2xl">Règles générales</h2>
          <p>Les jeux utilisent les jetons fictifs de votre compte. Le serveur fixe les résultats et chaque fiche indique les probabilités avant la mise.</p>
        </section>
      </div>
    </main>
  )
}
