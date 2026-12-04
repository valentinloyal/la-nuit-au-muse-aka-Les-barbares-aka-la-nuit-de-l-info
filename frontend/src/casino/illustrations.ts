import blackjack from '../assets/casino/blackjack.svg'
import coinFlip from '../assets/casino/coin-flip.svg'
import craps from '../assets/casino/craps.svg'
import crash from '../assets/casino/crash.svg'
import dice from '../assets/casino/dice.svg'
import plinko from '../assets/casino/plinko.svg'
import rockPaperScissors from '../assets/casino/rock-paper-scissors.svg'
import roulette from '../assets/casino/roulette.svg'
import slots from '../assets/casino/slots.svg'

export const illustrations = [
  { id: 'dice', title: 'Dice', caption: 'Prédisez le résultat d’un tirage.', category: 'moderne', src: dice },
  { id: 'coin-flip', title: 'Coin Flip', caption: 'Choisissez pile ou face.', category: 'moderne', src: coinFlip },
  { id: 'plinko', title: 'Plinko', caption: 'Lâchez jusqu’à dix billes à travers huit rangées.', category: 'moderne', src: plinko },
  { id: 'crash', title: 'Crash', caption: 'Encaissez avant l’arrêt de la fusée.', category: 'moderne', src: crash },
  { id: 'slots', title: 'Slots', caption: 'Alignez les symboles des trois rouleaux.', category: 'moderne', src: slots },
  { id: 'blackjack', title: 'Blackjack', caption: 'Approchez 21 face au croupier.', category: 'classique', src: blackjack },
  { id: 'roulette', title: 'Roulette', caption: 'Choisissez un numéro, une couleur ou une parité.', category: 'classique', src: roulette },
  { id: 'rock-paper-scissors', title: 'Pierre, feuille, ciseaux', caption: 'Défiez le musée avec l’un des trois choix.', category: 'moderne', src: rockPaperScissors },
  { id: 'craps', title: 'Craps', caption: 'Jouez la ligne Pass avec deux dés.', category: 'classique', src: craps },
]
