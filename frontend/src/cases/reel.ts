import type { EventRecord, Opening, Rarity } from './types'

/** Durée du défilement de la bande, puis délai avant l’affichage du résultat. */
export const REEL_DURATION = 5200
export const REVEAL_DELAY = 6000
/** Nombre de cases de la bande et position de l’événement obtenu. */
export const REEL_LENGTH = 44
export const REEL_STOP = 38

export interface ReelTile {
  key: string
  rarity: Rarity
  title?: string
  year?: number
  won: boolean
}

/** Raretés des cases mystère quand le contenu de la caisse est inconnu : surtout des communes. */
const FILLER_RARITIES: [Rarity, number][] = [
  ['common', 55], ['uncommon', 25], ['rare', 12], ['epic', 5], ['legendary', 2], ['mythic', 1],
]

/** Générateur pseudo-aléatoire déterministe : la même ouverture donne toujours la même bande. */
export function seededRandom(seed: string) {
  let state = 2166136261
  for (const character of seed) state = Math.imul(state ^ (character.codePointAt(0) ?? 0), 16777619)
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507)
    state = Math.imul(state ^ (state >>> 13), 3266489909)
    state ^= state >>> 16
    return (state >>> 0) / 4294967296
  }
}

function fillerRarity(random: () => number): Rarity {
  let roll = random() * 100
  for (const [rarity, weight] of FILLER_RARITIES) {
    roll -= weight
    if (roll < 0) return rarity
  }
  return 'common'
}

/**
 * Bande de l’animation d’ouverture : des événements de la caisse tirés au hasard, puis l’événement obtenu
 * à la position `REEL_STOP`. Sans contenu connu, les autres cases sont des cases mystère.
 */
export function buildReel(opening: Pick<Opening, 'opening_id' | 'event'>, pool: EventRecord[] = []) {
  const random = seededRandom(opening.opening_id)
  const others = pool.filter(({ id }) => id !== opening.event.id)
  const tiles: ReelTile[] = Array.from({ length: REEL_LENGTH }, (_, index) => {
    if (index === REEL_STOP) {
      return { key: `gagne-${index}`, rarity: opening.event.rarity, title: opening.event.title, year: opening.event.year, won: true }
    }
    if (others.length === 0) return { key: `mystere-${index}`, rarity: fillerRarity(random), won: false }
    const event = others[Math.floor(random() * others.length)]
    return { key: `${event.id}-${index}`, rarity: event.rarity, title: event.title, year: event.year, won: false }
  })
  /** Point d’arrêt dans la case gagnante, entre 20 % et 80 % de sa largeur, pour un arrêt moins mécanique. */
  const offset = 0.2 + random() * 0.6
  return { tiles, offset }
}
