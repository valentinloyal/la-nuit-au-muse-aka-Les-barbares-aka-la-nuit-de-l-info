import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', '/api')
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('Galerie du casino', () => {
  it('donne accès à la galerie depuis le musée', () => {
    render(<App />)
    expect(screen.getByRole('link', { name: 'Galerie du casino' }).getAttribute('href')).toBe('/casino')
  })

  it.each(['/casino', '/casino/'])('affiche et anime les neuf illustrations sur %s', (path) => {
    window.history.replaceState(null, '', path)
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Casino du musée' })).toBeDefined()
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(9)
    expect(screen.getByRole('link', { name: 'Retour au musée' }).getAttribute('href')).toBe('/')

    const original = cards.map((card) => card.querySelector('img'))
    expect(original.every((img) => img?.getAttribute('src') && img.alt === '')).toBe(true)

    const play = screen.getByText('Animer les illustrations')
    fireEvent.click(play)
    const animated = cards.map((card) => card.querySelector('.casino-gallery__animated'))
    expect(animated.every(Boolean)).toBe(true)

    fireEvent.click(play)
    expect(cards.every((card, index) => card.querySelector('img') !== animated[index])).toBe(true)
  })
})

describe('Tester l’API', () => {
  it('affiche le statut renvoyé par le backend', async () => {
    const fetchHealth = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' })),
    )
    vi.stubGlobal('fetch', fetchHealth)

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Tester l’API' }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('API : ok'))
    expect(fetchHealth).toHaveBeenCalledWith('/api/health')
  })

  it('signale une réponse HTTP en erreur', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Tester l’API' }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('API inaccessible'))
  })
})

it('navigue vers la galerie puis revient au musée via l’historique', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('link', { name: 'Galerie du casino' }))
  expect(window.location.pathname).toBe('/casino')
  expect(screen.getByRole('heading', { name: 'Casino du musée' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'Plinko' }).getAttribute('href')).toBe('/casino/plinko')
  window.history.replaceState(null, '', '/')
  fireEvent(window, new PopStateEvent('popstate'))
  expect(screen.getByRole('heading', { name: 'La Nuit au Musée' })).toBeDefined()
})
