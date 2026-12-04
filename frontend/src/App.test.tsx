import type { Session } from '@supabase/supabase-js'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const auth = vi.hoisted(() => ({ session: null as Session | null }))

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: (event: 'INITIAL_SESSION', session: Session | null) => void) => {
        callback('INITIAL_SESSION', auth.session)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
    },
  },
}))

beforeEach(() => {
  auth.session = null
  vi.stubEnv('VITE_API_URL', '/api')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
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
    const steps = within(screen.getByRole('list', { name: 'Comment obtenir des événements' })).getAllByRole('listitem')
    expect(steps[0].getAttribute('aria-current')).toBe('step')
    const grid = document.querySelector('.casino-gallery__grid') as HTMLElement
    const cards = within(grid).getAllByRole('listitem')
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
    const fetchHealth = vi.fn(async (url: string) => Response.json(url === '/api/health' ? { status: 'ok' } : []))
    vi.stubGlobal('fetch', fetchHealth)

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Tester l’API' }))

    expect(await screen.findByText('API : ok')).toBeTruthy()
    expect(fetchHealth).toHaveBeenCalledWith('/api/health')
  })

  it('signale une réponse HTTP en erreur', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Tester l’API' }))

    expect(await screen.findByText('API inaccessible')).toBeTruthy()
  })
})

it('charge les événements publics après avoir relancé une requête en erreur', async () => {
  const impact = 'Une nouvelle mission scientifique pour le musée.'
  let reportVisibility!: (entries: Partial<IntersectionObserverEntry>[]) => void
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof reportVisibility) { reportVisibility = callback }
    observe() {}
    disconnect() {}
  })
  const fetchEvents = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json([
      {
        id: 'station', year: 2040, title: 'Station orbitale', category: 'Sciences',
        description: 'Une ville en orbite.', image_url: 'https://example.com/station.jpg', is_future: true, impact,
      },
    ]))
  vi.stubGlobal('fetch', fetchEvents)
  render(<App />)

  expect(screen.getByText('Chargement des événements…')).toBeTruthy()
  expect(await screen.findByRole('alert')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

  const title = await screen.findByRole('heading', { name: 'Station orbitale' })
  expect(title.closest('section')?.id).toBe('annee-2040')
  expect(title.closest('article')?.querySelector('img')?.src).toBe('https://example.com/station.jpg')
  expect(screen.getByText('Une ville en orbite.')).toBeTruthy()
  expect(screen.getByText('Sciences')).toBeTruthy()
  expect(screen.getByText('Projection future')).toBeTruthy()
  expect(screen.getByText('Aucune réussite pour 2006 pour l’instant.')).toBeTruthy()
  expect(fetchEvents).toHaveBeenCalledWith('/api/events', expect.objectContaining({ headers: new Headers() }))
  act(() => reportVisibility([{ isIntersecting: true, target: title.closest('section')! }]))
  expect(await screen.findByText(`Hypothèse. ${impact}`)).toBeTruthy()
  expect(fetchEvents).toHaveBeenCalledTimes(2)
})

it('navigue vers la galerie puis revient au musée via l’historique avec le même canard', async () => {
  const { container } = render(<App />)
  const duck = container.querySelector('svg.duck-avatar')
  expect(duck).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'Galerie du casino' }))
  expect(window.location.pathname).toBe('/casino')
  expect(screen.getByRole('heading', { name: 'Casino du musée' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Le canard du casino' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'Plinko' }).getAttribute('href')).toBe('/casino/plinko')
  window.history.replaceState(null, '', '/')
  fireEvent(window, new PopStateEvent('popstate'))
  expect(screen.getByRole('heading', { name: 'La Nuit au Musée' })).toBeDefined()
  expect(container.querySelector('svg.duck-avatar')).toBe(duck)
  expect(screen.queryByRole('heading', { name: 'Le canard du casino' })).toBeNull()
})

it('ouvre le compte depuis le bouton de la barre du haut', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('link', { name: 'Mon compte' }))
  expect(window.location.pathname).toBe('/account')
  expect(await screen.findByRole('heading', { level: 1, name: 'Mon compte' })).toBeDefined()
})

it('donne accès aux caisses depuis le musée', () => {
  render(<App />)
  expect(screen.getByRole('link', { name: 'Caisses du musée' }).getAttribute('href')).toBe('/cases')
})

it.each([
  ['/account/collection', 'Ma collection'],
  ['/account/openings', 'Historique des ouvertures'],
])('affiche l’onglet du compte demandé sur %s', async (path, label) => {
  auth.session = { user: { id: 'visitor' }, access_token: 'fixture-token' } as Session
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/collection/stats') {
      return Response.json({
        unlocked: 0, total: 0, historical: 0, future: 0, by_category: {}, by_rarity: {}, recent: [],
      })
    }
    if (url.startsWith('/api/collection?') || url.startsWith('/api/cases/openings?')) {
      return Response.json({ total: 0, items: [], cases: [] })
    }
    return Response.json({ balance: 0, active: false })
  }))
  window.history.replaceState(null, '', path)
  render(<App />)

  expect((await screen.findByRole('link', { name: label })).getAttribute('aria-current')).toBe('page')
  expect(await screen.findByRole('heading', { name: label })).toBeDefined()
})
