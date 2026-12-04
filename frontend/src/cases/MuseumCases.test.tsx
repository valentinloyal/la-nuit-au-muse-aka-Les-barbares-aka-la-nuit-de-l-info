import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import sciences from '../assets/events/sciences.svg'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CasesPage from './CasesPage'
import CaseDetailPage from './CaseDetailPage'
import { CaseOpeningAnimation } from './CaseOpeningAnimation'
import { buildReel, REEL_LENGTH, REEL_STOP, REVEAL_DELAY, seededRandom } from './reel'
import { WalletContext } from '../wallet/useWallet'
import { ApiError } from '../api'
import { museumError } from './useMuseumData'
import { EventImage } from '../collection/EventCard'
import { resourceEntries, safeUrl } from '../collection/eventLinks'
import CollectionTab from '../collection/CollectionTab'
import CaseHistoryTab from '../collection/CaseHistoryTab'
import type { CollectionEvent, MuseumCase, Opening } from './types'
import { DuckProvider } from '../contexts/DuckProvider'
import { duckDialogues } from '../data/duckDialogues'

const event: CollectionEvent = {
  id: 'mars', title: 'Archives de Mars', year: 2035, category: 'Sciences', rarity: 'rare',
  image_url: null, is_future: true, description: 'Un récit de science-fiction.', impact: 'Un scénario pour le musée.',
  sources: [{ title: 'Archives', url: 'https://museum.example/source' }, 'Notice du musée'],
  additional_info: { video: 'https://museum.example/video', unsafe: 'javascript:alert(1)' },
  unlocked_at: '2026-12-04T10:00:00Z', obtained_from: 'discovery', origin_name: 'Discovery Case',
}
const unlocked = { ...event, is_future: false, title: 'Inauguration des archives', year: 2006, id: 'archives' }
const locked = { ...event, unlocked_at: null, obtained_from: null, origin_name: null }
const status: MuseumCase = {
  id: 'discovery', name: 'Discovery Case', description: 'La salle des archives.', price: 100,
  image_url: null, accent_color: '#60A5FA', is_active: true, remaining: 1, total: 2, unlocked: 1,
  quote: 'a'.repeat(64), effective_total: 1000, odds: [
    { rarity: 'common', weight: 9000, available: 0, unlocked: 1, total: 1, probability: 0 },
    { rarity: 'rare', weight: 1000, available: 1, unlocked: 0, total: 1, probability: 1 },
  ],
}
const opening: Opening = {
  opening_id: 'f9f567a9-4165-413c-975e-b1945c9a989e', case_id: 'discovery', case: status, event,
  rarity_at_opening: 'rare', price_paid: 100, balance: 350, created_at: '2026-12-04T10:00:00Z',
  collection: { total: 2, unlocked: 2 },
}
const refresh = vi.fn()
const user = { ready: true, token: 'verified', userId: 'museum-user', balance: 450, revision: 0, refresh }

function wrap(page: ReactNode, wallet: Partial<typeof user> = {}) {
  return <WalletContext.Provider value={{ ...user, ...wallet }}>{page}</WalletContext.Provider>
}

function mockFetch(handler: (url: string, request: RequestInit) => Response | Promise<Response>) {
  const mock = vi.fn((url: string, request: RequestInit) => Promise.resolve(handler(url, request)))
  vi.stubGlobal('fetch', mock)
  return mock
}

function setupCase(onOpen: (request: RequestInit) => Response | Promise<Response> = () => Response.json(opening),
  item = status) {
  return mockFetch((url, request) => {
    if (url.endsWith('/contents')) return Response.json([locked, unlocked])
    if (url.endsWith('/open')) return onOpen(request)
    return Response.json(item)
  })
}

async function startOpening() {
  fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir la caisse' }))
  fireEvent.click(screen.getByRole('button', { name: /Confirmer.*100/ }))
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', '/api')
  sessionStorage.clear()
  refresh.mockClear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Caisses', () => {
  it('affiche les trois caisses, leurs prix, les accès au compte et le solde', async () => {
    const fetch = mockFetch(() => Response.json([status,
      { ...status, id: 'history', name: 'History Case', price: 300 },
      { ...status, id: 'time-capsule', name: 'Time Capsule', price: 750 }]))
    render(wrap(<CasesPage />))
    expect(screen.getByRole('status').textContent).toContain('Chargement')
    for (const [name, price] of [['Discovery Case', '100'], ['History Case', '300'], ['Time Capsule', '750']]) {
      const row = (await screen.findByRole('heading', { name })).closest('li')!
      expect(within(row).getByText(`${price} tepicoins`)).toBeTruthy()
      expect(within(row).getByText('1 événement accessible')).toBeTruthy()
    }
    expect(screen.getByRole('complementary', { name: 'Portefeuille' }).textContent).toContain('Solde · 450 tepicoins')
    expect(screen.getByRole('link', { name: 'Ma collection' }).getAttribute('href')).toBe('/account/collection')
    expect(screen.getByRole('link', { name: 'Historique des ouvertures' })).toBeTruthy()
    expect(new Headers(fetch.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer verified')
  })

  it('permet de relancer le chargement public et affiche une liste vide', async () => {
    let calls = 0
    mockFetch(() => ++calls === 1 ? Response.json({ detail: 'case_schema_unavailable' }, { status: 503 }) : Response.json([]))
    render(wrap(<CasesPage />, { token: undefined, userId: undefined, balance: undefined }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/ne sont pas encore disponibles/)
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    await screen.findByText(/Aucune caisse/)
    expect(screen.getByRole('link', { name: /Connectez-vous/ })).toBeTruthy()
  })

  it('affiche les chances effectives et permet de consulter les événements obtenus et publics', async () => {
    setupCase()
    render(wrap(<CaseDetailPage caseId="discovery" />, { token: undefined, userId: undefined, balance: undefined }))
    const table = await screen.findByRole('table')
    expect(within(table).getByText('100 %')).toBeTruthy()
    expect(within(table).getByText('0 %')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Ouvrir la caisse' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Afficher'), { target: { value: 'owned' } })
    await screen.findByText(unlocked.title)
    expect(screen.queryByText(event.title)).toBeNull()
    fireEvent.change(screen.getByLabelText('Afficher'), { target: { value: 'missing' } })
    fireEvent.click(await screen.findByRole('button', { name: /Archives de Mars/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Projection future — scénario hypothétique')).toBeTruthy()
    expect(within(dialog).getByText(event.description!)).toBeTruthy()
    expect(within(dialog).getByRole('link', { name: 'Archives' }).getAttribute('rel')).toBe('noopener noreferrer')
    expect(within(dialog).queryByRole('link', { name: /javascript/ })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each([
    [status, 50, 'Votre solde est insuffisant.'],
    [{ ...status, remaining: 0 }, 450, 'Vous avez terminé la collection de cette caisse.'],
    [{ ...status, is_active: false }, 450, 'Cette caisse est désactivée.'],
  ])('désactive l’ouverture quand la caisse ou le solde l’exige', async (item, balance, message) => {
    setupCase(undefined, item)
    render(wrap(<CaseDetailPage caseId="discovery" />, { balance }))
    await screen.findByText(message)
    expect((screen.getByRole('button', { name: 'Ouvrir la caisse' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('attend le résultat du serveur, actualise le portefeuille et permet de passer la révélation', async () => {
    let respond!: (value: Response) => void
    const fetch = setupCase(() => new Promise((resolve) => { respond = resolve }))
    render(wrap(<CaseDetailPage caseId="discovery" />))
    fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir la caisse' }))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/open'))).toBe(false)
    await startOpening()
    expect(screen.getByText('Ouverture en cours…')).toBeTruthy()
    expect(screen.queryByText('Nouvel événement obtenu')).toBeNull()
    const request = fetch.mock.calls.find(([url]) => url.endsWith('/open'))![1]
    expect(Object.keys(JSON.parse(String(request.body)))).toEqual(['idempotency_key'])
    expect(new Headers(request.headers).get('If-Match')).toBe(`"${status.quote}"`)
    respond(Response.json(opening))
    fireEvent.click(await screen.findByRole('button', { name: 'Passer l’animation' }))
    expect(screen.getByRole('heading', { name: 'Nouvel événement obtenu' })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Nouvel événement obtenu' })).getByText(event.title)).toBeTruthy()
    expect(refresh).toHaveBeenCalledOnce()
    await waitFor(() => expect(fetch.mock.calls.filter(([url]) => url.endsWith('/contents')).length).toBe(2))
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le résultat' }))
    expect(screen.queryByRole('heading', { name: 'Nouvel événement obtenu' })).toBeNull()
  })

  it('reprend la demande avec la même clé et les mêmes chances après une coupure et une actualisation', async () => {
    let attempts = 0
    const fetch = setupCase(() => {
      if (++attempts === 1) return Promise.reject(new Error('offline'))
      return Response.json(opening)
    })
    const page = wrap(<CaseDetailPage caseId="discovery" />)
    const first = render(page)
    fireEvent.click(await screen.findByLabelText('Afficher l’animation d’ouverture'))
    await startOpening()
    expect((await screen.findByRole('alert')).textContent).toContain('connexion a été interrompue')
    const original = fetch.mock.calls.find(([url]) => url.endsWith('/open'))![1]
    first.unmount()
    render(page)
    expect((await screen.findByLabelText('Afficher l’animation d’ouverture') as HTMLInputElement).checked).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre l’ouverture précédente' }))
    await screen.findByRole('heading', { name: 'Nouvel événement obtenu' })
    expect(screen.queryByRole('button', { name: 'Passer l’animation' })).toBeNull()
    const requests = fetch.mock.calls.filter(([url]) => url.endsWith('/open'))
    expect(requests[1][1].body).toBe(original.body)
    expect(new Headers(requests[1][1].headers).get('If-Match')).toBe(new Headers(original.headers).get('If-Match'))
    expect(sessionStorage.getItem('museum-opening:museum-user:discovery')).toBeNull()
  })

  it('actualise le prix après un conflit et demande une nouvelle confirmation', async () => {
    let conflict = false
    const fetch = mockFetch((url) => {
      if (url.endsWith('/contents')) return Response.json([locked])
      if (url.endsWith('/open')) {
        conflict = true
        return Response.json({ detail: 'case_quote_changed' }, { status: 409 })
      }
      return Response.json(conflict ? { ...status, price: 110, quote: 'b'.repeat(64) } : status)
    })
    render(wrap(<CaseDetailPage caseId="discovery" />))
    await startOpening()
    expect((await screen.findByRole('alert')).textContent).toContain('prix ou le contenu a changé')
    await screen.findByText('110 tepicoins')
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/open'))).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Confirmer/ })).toBeNull()
  })

  it('révèle directement avec la préférence système de réduction du mouvement', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    render(<CaseOpeningAnimation opening={opening} disabled={false} close={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Nouvel événement obtenu' })).toBeTruthy()
  })

  it('construit une bande stable qui s’arrête sur l’événement obtenu', () => {
    const reel = buildReel(opening, [event, unlocked])
    expect(reel.tiles).toHaveLength(REEL_LENGTH)
    expect(reel.tiles.filter(({ won }) => won)).toEqual([expect.objectContaining({ title: 'Archives de Mars', rarity: 'rare' })])
    expect(reel.tiles[REEL_STOP].won).toBe(true)
    expect(reel.tiles.filter(({ won }) => !won).every(({ title }) => title === 'Inauguration des archives')).toBe(true)
    expect(reel.offset).toBeGreaterThanOrEqual(0.2)
    expect(reel.offset).toBeLessThanOrEqual(0.8)
    expect(buildReel(opening, [event, unlocked])).toEqual(reel)

    const mystery = buildReel(opening)
    expect(mystery.tiles.filter(({ title }) => !title)).toHaveLength(REEL_LENGTH - 1)
    expect(new Set(mystery.tiles.map(({ rarity }) => rarity)).size).toBeGreaterThan(1)
    const random = seededRandom('graine')
    expect(Array.from({ length: 50 }, random).every((value) => value >= 0 && value < 1)).toBe(true)
  })

  it('affiche la bande d’ouverture avec le contenu de la caisse', () => {
    const view = render(<CaseOpeningAnimation opening={opening} pool={[event, unlocked]} disabled={false} close={() => {}} />)
    const tiles = view.container.querySelectorAll('.case-reel__tile')
    expect(tiles).toHaveLength(REEL_LENGTH)
    expect(tiles[REEL_STOP].getAttribute('data-won')).toBe('true')
    expect(tiles[0].textContent).toBe('2006Inauguration des archives')
  })

  it('révèle aussi le résultat après le délai normal', async () => {
    vi.useFakeTimers()
    render(<CaseOpeningAnimation opening={opening} disabled={false} close={() => {}} />)
    expect(screen.getByText(/Découverte de votre événement/)).toBeTruthy()
    await act(() => vi.advanceTimersByTimeAsync(REVEAL_DELAY))
    expect(screen.getByRole('heading', { name: 'Nouvel événement obtenu' })).toBeTruthy()
  })

  it.each([
    ['common', 'case_opened'],
    ['rare', 'rare_event_unlocked'],
  ] as const)('le canard réagit au tirage %s au moment de la révélation', async (rarity_at_opening, reaction) => {
    vi.useFakeTimers()
    localStorage.clear()
    const view = render(<DuckProvider route="/cases/discovery">
      <CaseOpeningAnimation opening={{ ...opening, rarity_at_opening }} disabled={false} close={() => {}} />
    </DuckProvider>)
    const spoken = () => view.container.querySelector('.duck-announcement')?.textContent
    expect(spoken()).toBe('')
    await act(() => vi.advanceTimersByTimeAsync(REVEAL_DELAY))
    expect(duckDialogues[reaction]).toContain(spoken())
    expect(screen.getByRole('heading', { name: 'Le canard des collections' })).toBeTruthy()
  })
})

describe('Compte', () => {
  it('affiche les statistiques et applique le catalogue, les filtres, le tri et la pagination', async () => {
    const fetch = mockFetch((url) => url.endsWith('/stats')
      ? Response.json({ unlocked: 1, total: 2, historical: 1, future: 0,
        by_category: { Sciences: 1 }, by_rarity: { rare: 1 }, recent: [unlocked] })
      : Response.json({ total: 25, items: url.includes('catalogue=true') ? [locked] : [unlocked] }))
    render(<CollectionTab token="verified" />)
    await screen.findByText('1 / 2 événements')
    expect(screen.getByLabelText('Progression de la collection').getAttribute('value')).toBe('1')
    expect(screen.getByText(/50 % de progression/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Derniers événements obtenus' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Catalogue complet' }))
    await screen.findByRole('button', { name: /Archives de Mars/ })
    fireEvent.change(screen.getByLabelText('Rechercher par titre'), { target: { value: 'Mars' } })
    fireEvent.change(screen.getByLabelText('Depuis l’année'), { target: { value: '2027' } })
    fireEvent.change(screen.getByLabelText('Jusqu’à l’année'), { target: { value: '2046' } })
    fireEvent.change(screen.getByLabelText('Année', { exact: true }), { target: { value: '2035' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: 'Sciences' } })
    fireEvent.change(screen.getByLabelText('Rareté'), { target: { value: 'rare' } })
    fireEvent.change(screen.getByLabelText('Période'), { target: { value: 'true' } })
    fireEvent.change(screen.getByLabelText('Obtention'), { target: { value: 'false' } })
    fireEvent.change(screen.getByLabelText('Trier par'), { target: { value: 'rarity_desc' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Suivante' }))
    await screen.findByText('Page 2 / 3')
    const query = new URLSearchParams(fetch.mock.calls.at(-1)![0].split('?')[1])
    expect(Object.fromEntries(query)).toEqual({
      page: '2', limit: '12', catalogue: 'true', search: 'Mars', year: '2035', year_from: '2027',
      year_to: '2046', category: 'Sciences', rarity: 'rare', is_future: 'true', owned: 'false', sort: 'rarity_desc',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Précédente' }))
    await screen.findByText('Page 1 / 3')
    fireEvent.click(screen.getByRole('button', { name: 'Mes événements' }))
    await waitFor(() => expect(fetch.mock.calls.at(-1)?.[0]).not.toContain('owned='))
  })

  it('affiche les états vides et ne révèle aucun inventaire privé pendant le changement de compte', async () => {
    let finish!: (value: Response) => void
    mockFetch((url, req) => {
      if (new Headers(req.headers).get('Authorization') === 'Bearer another') {
        return new Promise((resolve) => { finish = resolve })
      }
      return url.endsWith('/stats')
        ? Response.json({ unlocked: 0, total: 0, future: 0, historical: 0, by_rarity: {}, by_category: {}, recent: [] })
        : Response.json({ total: 0, items: [] })
    })
    const view = render(<CollectionTab token="verified" />)
    await screen.findByText(/première découverte/)
    expect(screen.getByText('0 % de progression')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Catalogue complet' }))
    await screen.findByText(/Aucun événement ne correspond/)
    view.rerender(<CollectionTab token="another" />)
    expect(screen.queryByText(/Aucun événement ne correspond/)).toBeNull()
    finish(Response.json({ total: 0, items: [] }))
  })

  it('présente l’historique, filtre et ouvre le détail de l’événement avec sa provenance', async () => {
    const fetch = mockFetch((url) => Response.json({
      total: url.includes('rarity=mythic') ? 0 : 11,
      items: url.includes('rarity=mythic') ? [] : [opening],
      cases: [{ id: 'discovery', name: 'Discovery Case' }],
    }))
    render(<CaseHistoryTab token="verified" />)
    expect(await screen.findByText('100 tepicoins')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: event.title }))
    expect(within(await screen.findByRole('dialog')).getByText(/Obtenu le .* avec Discovery Case/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    fireEvent.change(screen.getByLabelText('Caisse'), { target: { value: 'discovery' } })
    fireEvent.change(screen.getByLabelText('Date d’ouverture'), { target: { value: 'oldest' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Suivante' }))
    await screen.findByText('Page 2 / 2')
    expect(fetch.mock.calls.at(-1)?.[0]).toContain('sort=oldest&case_id=discovery')
    fireEvent.change(screen.getByLabelText('Rareté'), { target: { value: 'mythic' } })
    await screen.findByText(/Aucune ouverture/)
    expect(fetch.mock.calls.at(-1)?.[0]).toContain('page=1')
  })
})

it('valide les liens externes et conserve une illustration locale si une image distante échoue', () => {
  expect(safeUrl('/relative')).toBeUndefined()
  expect(safeUrl('ftp://museum.example/')).toBeUndefined()
  expect(safeUrl('https://user:pass@museum.example/')).toBeUndefined()
  expect(safeUrl('http://museum.example/')).toBe('http://museum.example/')
  expect(resourceEntries(null)).toEqual([])
  expect(resourceEntries({ href: 'https://museum.example/' })).toEqual([{ url: 'https://museum.example/', label: 'museum.example' }])
  const view = render(<EventImage event={{ ...event, image_url: 'https://museum.example/mars.png' }} />)
  const image = view.container.querySelector('img')!
  fireEvent.error(image)
  expect(image.getAttribute('src')).toBe(sciences)
  fireEvent.error(image)
  expect(image.getAttribute('src')).toBe(sciences)
})

it('fournit un message pour un code d’erreur API inconnu', () => {
  expect(museumError(new ApiError(400, 'unknown'))).toContain('demande a échoué')
})
