import { act, cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Timeline from './Timeline'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Timeline', () => {
  it('affiche une section par année dans l’ordre', () => {
    render(
      <Timeline
        years={[2006, 2007, 2008]}
        items={[
          { id: 'a', year: 2007, title: 'Réussite 2007', description: '' },
          { id: 'b', year: 2006, title: 'Réussite 2006', description: '' },
        ]}
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['2006', '2007', '2008'])
    expect(screen.getByText('Réussite 2006')).toBeTruthy()
    expect(screen.getByText('Aucune réussite pour 2008 pour l’instant.')).toBeTruthy()
  })

  it('couvre 2006 à 2046 par défaut', () => {
    render(<Timeline items={[]} />)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(41)
  })

  it('met en avant l’année visible dans le repère des années', () => {
    let notify: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {}
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof notify) {
          notify = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    render(<Timeline years={[2006, 2007]} items={[]} />)
    const nav = screen.getByRole('navigation', { name: 'Années' })
    act(() => notify([{ isIntersecting: true, target: document.getElementById('annee-2007')! }]))
    expect(within(nav).getByRole('link', { name: '2007' }).getAttribute('aria-current')).toBe('true')
    expect(within(nav).getByRole('link', { name: '2006' }).getAttribute('aria-current')).toBeNull()
    act(() => notify([{ isIntersecting: false, target: document.getElementById('annee-2006')! }]))
    expect(within(nav).getByRole('link', { name: '2007' }).getAttribute('aria-current')).toBe('true')
  })
})
