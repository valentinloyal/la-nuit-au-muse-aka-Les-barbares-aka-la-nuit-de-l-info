import { describe, expect, it } from 'vitest'
import {
  achievements,
  FIRST_YEAR,
  groupByYear,
  isFutureYear,
  LAST_YEAR,
  museumYears,
  PRESENT_YEAR,
} from './achievements'

describe('museumYears', () => {
  it('couvre toutes les années de 2006 à 2046 incluses', () => {
    const years = museumYears()
    expect(years[0]).toBe(FIRST_YEAR)
    expect(years.at(-1)).toBe(LAST_YEAR)
    expect(years).toHaveLength(LAST_YEAR - FIRST_YEAR + 1)
  })
})

describe('isFutureYear', () => {
  it('sépare le présent du futur', () => {
    expect(isFutureYear(PRESENT_YEAR)).toBe(false)
    expect(isFutureYear(PRESENT_YEAR + 1)).toBe(true)
  })
})

describe('achievements', () => {
  it('fournit au moins une réussite provisoire par année', () => {
    const groups = groupByYear(achievements)
    for (const year of museumYears()) {
      expect(groups.get(year)?.length).toBeGreaterThan(0)
    }
  })

  it('utilise des identifiants uniques', () => {
    const ids = achievements.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('groupByYear', () => {
  it('trie les groupes par ordre chronologique', () => {
    const groups = groupByYear([
      { id: 'b', year: 2010, title: 'B', description: '' },
      { id: 'a', year: 2007, title: 'A', description: '' },
      { id: 'c', year: 2010, title: 'C', description: '' },
    ])
    expect([...groups.keys()]).toEqual([2007, 2010])
    expect(groups.get(2010)?.map((item) => item.id)).toEqual(['b', 'c'])
  })
})
