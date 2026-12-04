import type { Session } from '@supabase/supabase-js'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import team from './data/team.json'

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
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Casino' }).getAttribute('href')).toBe('/casino')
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
    expect(fetchHealth).toHaveBeenCalledWith('/api/health', expect.objectContaining({ headers: new Headers() }))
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
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Casino' }))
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
  expect(screen.getByRole('link', { name: 'Ouverture de caisses' }).getAttribute('href')).toBe('/cases')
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

  expect(await screen.findByRole('link', { name: label, current: 'page' })).toBeTruthy()
  expect(await screen.findByRole('heading', { name: label })).toBeDefined()
})

it('garde le footer sur les pages du projet et rejoint la frise sans recharger MARVIN', async () => {
  await Promise.all([import('./pages/TeamPage'), import('./pages/ChallengesPage')])
  const { container } = render(<App />)
  const footer = screen.getByRole('contentinfo')
  const avatar = container.querySelector('.duck-avatar')
  expect(avatar).toBeTruthy()
  expect(within(footer).getByRole('region', { name: 'La Nuit au Musée' })).toBeTruthy()
  for (const name of ['Navigation', 'Le projet', 'Informations']) {
    expect(within(footer).getByRole('navigation', { name })).toBeTruthy()
  }
  const github = within(footer).getByRole('link', { name: 'Code source GitHub' })
  expect(github.getAttribute('href')).toMatch(/^https:\/\/github\.com\//)
  expect(github.getAttribute('target')).toBe('_blank')
  expect(github.getAttribute('rel')).toBe('noopener noreferrer')

  fireEvent.click(within(footer).getByRole('link', { name: 'Notre équipe' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Notre équipe' })).toBeTruthy()
  expect(within(screen.getByRole('main')).queryAllByRole('article')).toHaveLength(team.members.length)
  expect(screen.getByRole('contentinfo')).toBeTruthy()
  expect(container.querySelector('.duck-avatar')).toBe(avatar)
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Défis réalisés' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Nos défis' })).toBeTruthy()
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Frise chronologique' }))
  expect(window.location.pathname + window.location.hash).toBe('/#frise')
  expect(screen.getByRole('main').id).toBe('frise')
  expect(container.querySelector('.duck-avatar')).toBe(avatar)
})

it('donne accès au footer du musée depuis l’accueil et après la dernière année', async () => {
  render(<App />)
  const shortcut = screen.getByRole('link', { name: 'Pied de page' })
  const footer = screen.getByRole('contentinfo')
  expect(shortcut.getAttribute('href')).toBe(`#${footer.id}`)
  const lastYear = await screen.findByRole('region', { name: '2046' })
  expect(lastYear.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(lastYear.closest('main')?.nextElementSibling).toBe(footer)
  expect(footer.parentElement?.lastElementChild).toBe(footer)
})

it('ouvre l’Agora depuis le footer et affiche le footer après les propositions', async () => {
  await import('./agora/AgoraPage')
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url === '/api/predictions' ? {
    round: {
      year: 2047, starts_at: new Date().toISOString(), ends_at: new Date(Date.now() + 3600_000).toISOString(),
    },
    predictions: [], themes: [], winners: [],
  } : [])))
  render(<App />)
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Agora du futur' }))
  expect(window.location.pathname).toBe('/agora')
  expect(await screen.findByRole('heading', { level: 1, name: 'Pariez sur 2047' })).toBeTruthy()
  const footer = screen.getByRole('contentinfo')
  expect(screen.getByRole('main').closest('.salon')?.nextElementSibling).toBe(footer)
})

it('ouvre le formulaire de connexion existant depuis Ma collection en tant que visiteur', async () => {
  render(<App />)
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Ma collection' }))
  expect(window.location.pathname).toBe('/account/collection')
  expect(await screen.findByRole('heading', { level: 1, name: 'Mon compte' })).toBeTruthy()
  expect(screen.getByLabelText('Adresse e-mail')).toBeTruthy()
})

it('revient en haut et donne le focus au titre de la page', () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Retour en haut de page' }))
  expect(scroll).toHaveBeenCalledWith({ top: 0 })
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'La Nuit au Musée' }))
  scroll.mockRestore()
})

it.each([
  ['Mentions légales', '/legal', 'Mentions légales'],
  ['Politique de confidentialité', '/privacy', 'Politique de confidentialité'],
  ['Gestion des cookies', '/cookies', 'Gestion des cookies'],
  ['Accessibilité', '/accessibility', 'Accessibilité'],
  ['Conditions d’utilisation', '/terms', 'Conditions d’utilisation'],
  ['Contact', '/contact', 'Contact'],
  ['Crédits et sources', '/credits', 'Crédits et sources'],
  ['Remerciements', '/acknowledgements', 'Remerciements'],
])('ouvre %s depuis le footer', async (link, path, title) => {
  render(<App />)
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: link }))
  expect(window.location.pathname).toBe(path)
  expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
})
