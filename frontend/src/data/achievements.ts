export type Achievement = {
  id: string
  year: number
  title: string
  description: string
  category?: string
  /** Photo de la réussite ; sans photo, la carte affiche l’illustration du thème. */
  image?: string
}

export const FIRST_YEAR = 2006
export const LAST_YEAR = 2046
export const PRESENT_YEAR = 2026

const PLACEHOLDERS_PER_YEAR = 3
/** Thèmes des réussites ; chacun a son illustration dans CategoryArt. */
export const CATEGORIES = ['Science', 'Santé', 'Espace', 'Environnement', 'Culture'] as const

/** Années couvertes par le musée, de FIRST_YEAR à LAST_YEAR incluses. */
export function museumYears(first = FIRST_YEAR, last = LAST_YEAR): number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

/** Une année postérieure à PRESENT_YEAR appartient au futur imaginé par les visiteurs. */
export function isFutureYear(year: number): boolean {
  return year > PRESENT_YEAR
}

function placeholdersFor(year: number): Achievement[] {
  return Array.from({ length: PLACEHOLDERS_PER_YEAR }, (_, index) => ({
    id: `${year}-${index + 1}`,
    year,
    title: `Réussite ${index + 1} de ${year}`,
    category: CATEGORIES[(year + index) % CATEGORIES.length],
    description: isFutureYear(year)
      ? 'Réussite à imaginer : les visiteurs proposeront la suite.'
      : 'Description à venir : la liste des événements est en cours de rédaction.',
  }))
}

/** Données provisoires en attendant l’API. */
export const achievements: Achievement[] = museumYears().flatMap(placeholdersFor)

/** Regroupe les réussites par année en conservant l’ordre chronologique. */
export function groupByYear(items: Achievement[]): Map<number, Achievement[]> {
  const groups = new Map<number, Achievement[]>()
  for (const item of [...items].sort((a, b) => a.year - b.year)) {
    const group = groups.get(item.year) ?? []
    group.push(item)
    groups.set(item.year, group)
  }
  return groups
}
