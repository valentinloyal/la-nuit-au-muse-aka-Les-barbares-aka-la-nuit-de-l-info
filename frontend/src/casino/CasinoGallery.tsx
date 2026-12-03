import { useState } from 'react'
import blackjack from '../assets/casino/blackjack.svg'
import coinFlip from '../assets/casino/coin-flip.svg'
import craps from '../assets/casino/craps.svg'
import crash from '../assets/casino/crash.svg'
import dice from '../assets/casino/dice.svg'
import plinko from '../assets/casino/plinko.svg'
import rockPaperScissors from '../assets/casino/rock-paper-scissors.svg'
import roulette from '../assets/casino/roulette.svg'
import slots from '../assets/casino/slots.svg'
import './CasinoGallery.css'

const illustrations = [
  { id: 'dice', title: 'Dice', caption: 'Dé à six faces', src: dice },
  { id: 'coin-flip', title: 'Coin Flip', caption: 'Pièce de monnaie', src: coinFlip },
  { id: 'plinko', title: 'Plinko', caption: 'Bille et plateau à picots', src: plinko },
  { id: 'crash', title: 'Crash', caption: 'Fusée', src: crash },
  { id: 'slots', title: 'Slots', caption: 'Étoile, gemme et cœur', src: slots },
  { id: 'blackjack', title: 'Blackjack', caption: 'Cartes à jouer', src: blackjack },
  { id: 'roulette', title: 'Roulette', caption: 'Roue et bille', src: roulette },
  { id: 'rock-paper-scissors', title: 'Pierre, feuille, ciseaux', caption: 'Pierre, feuille et paire de ciseaux', src: rockPaperScissors },
  { id: 'craps', title: 'Craps', caption: 'Paire de dés de casino', src: craps },
]

export function CasinoGallery() {
  const [preview, setPreview] = useState(0)

  return (
    <main className="casino-gallery">
      <div className="casino-gallery__content">
        <a className="casino-gallery__back" href="/">Retour au musée</a>
        <header className="casino-gallery__header">
          <div>
            <h1>Casino du musée</h1>
            <p>Galerie des illustrations des neuf jeux</p>
          </div>
          <button type="button" className="casino-gallery__play" onClick={() => setPreview((count) => count + 1)}>
            Animer les illustrations
          </button>
        </header>

        <ul className="casino-gallery__grid" role="list">
          {illustrations.map(({ id, title, caption, src }) => (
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
                <h2>{title}</h2>
                <p>{caption}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
