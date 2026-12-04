import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Achievement } from '../data/achievements'
import { clampIndex } from '../lib/carousel'
import YearSection from './YearSection'

const items: Achievement[] = [
  { id: '2006-1', year: 2006, title: 'Première', description: 'Desc 1', category: 'Espace' },
  { id: '2006-2', year: 2006, title: 'Deuxième', description: 'Desc 2', category: 'Santé' },
  { id: '2006-3', year: 2006, title: 'Troisième', description: 'Desc 3' },
]

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function currentTitle() {
  const current = screen.getAllByRole('article').find((card) => card.getAttribute('aria-current') === 'true')
  return current?.querySelector('h3')?.textContent
}

const next = () => screen.getByRole('button', { name: 'Réussite suivante de 2006' }) as HTMLButtonElement
const prev = () => screen.getByRole('button', { name: 'Réussite précédente de 2006' }) as HTMLButtonElement

describe('clampIndex', () => {
  it('reste entre la première et la dernière carte', () => {
    expect(clampIndex(-1, 3)).toBe(0)
    expect(clampIndex(5, 3)).toBe(2)
    expect(clampIndex(1, 3)).toBe(1)
  })
})

describe('YearSection', () => {
  it('affiche l’année, le nombre de réussites et toutes les cartes', () => {
    render(<YearSection year={2006} items={items} />)
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('2006')
    expect(screen.getByText('3 réussites')).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(currentTitle()).toBe('Première')
  })

  it('avance et recule avec les flèches, sans dépasser les bords', () => {
    render(<YearSection year={2006} items={items} />)
    expect(prev().disabled).toBe(true)
    fireEvent.click(next())
    expect(currentTitle()).toBe('Deuxième')
    fireEvent.click(next())
    expect(currentTitle()).toBe('Troisième')
    expect(next().disabled).toBe(true)
    fireEvent.click(prev())
    expect(currentTitle()).toBe('Deuxième')
  })

  it('fait défiler la carte choisie jusqu’à l’écran', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    render(<YearSection year={2006} items={items} />)
    fireEvent.click(next())
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', inline: 'start', block: 'nearest' })
  })

  it('navigue avec les flèches du clavier', () => {
    render(<YearSection year={2006} items={items} />)
    const section = screen.getByRole('region')
    fireEvent.keyDown(section, { key: 'ArrowRight' })
    expect(currentTitle()).toBe('Deuxième')
    fireEvent.keyDown(section, { key: 'ArrowLeft' })
    expect(currentTitle()).toBe('Première')
    fireEvent.keyDown(section, { key: 'Enter' })
    expect(currentTitle()).toBe('Première')
  })

  it('va directement à une réussite avec les points', () => {
    render(<YearSection year={2006} items={items} />)
    const third = screen.getByRole('button', { name: 'Aller à la réussite 3 de 2006' })
    fireEvent.click(third)
    expect(currentTitle()).toBe('Troisième')
    expect(third.getAttribute('aria-pressed')).toBe('true')
  })

  it('suit la carte la plus proche quand on glisse à la main', () => {
    const { container } = render(<YearSection year={2006} items={items} />)
    const track = container.querySelector('.snap-x') as HTMLDivElement
    Object.defineProperty(track.children[0], 'offsetWidth', { value: 300 })
    track.scrollLeft = 610
    fireEvent.scroll(track)
    expect(currentTitle()).toBe('Troisième')
  })

  it('ignore le défilement tant que les cartes n’ont pas de taille', () => {
    const { container } = render(<YearSection year={2006} items={items} />)
    const track = container.querySelector('.snap-x') as HTMLDivElement
    track.scrollLeft = 900
    fireEvent.scroll(track)
    expect(currentTitle()).toBe('Première')
  })

  it('affiche la photo quand elle existe, sinon l’illustration du thème', () => {
    const { container } = render(
      <YearSection year={2006} items={[{ ...items[0], image: '/photo.jpg' }, items[1]]} />,
    )
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/photo.jpg')
    expect(container.querySelector('svg[data-category="Santé"]')).toBeTruthy()
  })

  it('n’affiche ni flèches ni points pour une seule réussite', () => {
    render(<YearSection year={2006} items={[items[0]]} />)
    expect(screen.getByText('1 réussite')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('signale une année sans réussite et les années futures', () => {
    render(<YearSection year={2040} items={[]} />)
    expect(screen.getByText('Aucune réussite pour 2040 pour l’instant.')).toBeTruthy()
    expect(screen.getByText('Futur à imaginer')).toBeTruthy()
  })
})
