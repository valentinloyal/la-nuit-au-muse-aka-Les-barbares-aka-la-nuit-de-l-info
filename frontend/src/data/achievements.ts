export type Achievement = {
  id: string
  year: number
  title: string
  description: string
  category?: string
  image?: string
  isFuture?: boolean
  impact?: string | null
}

export const FIRST_YEAR = 2006
export const LAST_YEAR = 2046
export const PRESENT_YEAR = 2026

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
