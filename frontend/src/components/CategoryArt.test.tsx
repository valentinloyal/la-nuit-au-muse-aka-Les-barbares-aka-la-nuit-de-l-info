import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CATEGORIES } from '../data/achievements'
import CategoryArt from './CategoryArt'

afterEach(cleanup)

describe('CategoryArt', () => {
  it.each(CATEGORIES)('dessine une scène pour %s', (category) => {
    const { container } = render(<CategoryArt category={category} />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('data-category')).toBe(category)
    expect(svg?.querySelectorAll('rect, circle, path').length).toBeGreaterThan(3)
  })

  it('utilise la scène Science par défaut', () => {
    const { container } = render(<CategoryArt />)
    expect(container.querySelector('svg')?.getAttribute('data-category')).toBe('Science')
  })
})
