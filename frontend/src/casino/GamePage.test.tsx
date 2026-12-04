import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GamePage from './GamePage'
import CasinoHistory from './CasinoHistory'
import { illustrations } from './illustrations'
import type { Round } from './casinoApi'
import { DuckContext } from '../contexts/duckContext'

const wallet = vi.hoisted(() => ({ token: 'token' as string | undefined, userId: 'player', balance: 100, ready: true, refresh: vi.fn() }))
vi.mock('../wallet/useWallet', () => ({ useWallet: () => wallet }))

const games = [
  ['dice', { number: 31 }, 'Tirage 31', { side: 'under', threshold: 50 }],
  ['coin-flip', { side: 'face' }, 'Face', { side: 'pile' }],
  ['plinko', { path: [1, 0, 0, 0, 0, 0, 0, 0], pocket: 1 }, 'Case 2 sur 9', { balls: 1 }],
  ['slots', { reels: ['étoile', 'gemme', 'cœur'] }, 'gemme', {}],
  ['roulette', { number: 0, color: 'green' }, 'Case 0 · verte', { bet: 'number', number: 0 }],
  ['rock-paper-scissors', { player: 'pierre', opponent: 'ciseaux' }, 'ciseaux', { choice: 'pierre' }],
] as const

const buttons = {
  cashout: 'Encaisser', hit: 'Tirer une carte', stand: 'Rester', roll: 'Relancer les dés',
}
const emptyHistory = { items: [], next_cursor: null }
const duck = { speak: vi.fn(), stop: vi.fn(), react: vi.fn(), setFocusedEvent: vi.fn(), setVisible: vi.fn() }

function gameWithDuck(game: string) {
  return <DuckContext.Provider value={duck}><GamePage artwork={artwork(game)} /></DuckContext.Provider>
}

function result(game: string, values: Round['result'], status: Round['status'] = 'COMPLETED', version = 0): Round {
  return {
    id: 'round', game, stake: 10, result: values, status, payout: status === 'COMPLETED' ? 20 : 0,
    created_at: '2026-12-04T00:00:00Z', finished_at: null, version,
  }
}

function artwork(game: string) {
  return illustrations.find(({ id }) => id === game)!
}

function details(id: string) {
  return {
    id, name: artwork(id).title, description: 'Description du jeu', category: 'moderne',
    rules: 'Mise de 1 à 1 000 000 tepicoins.',
    persistent: ['crash', 'blackjack', 'craps'].includes(id),
    combinations: id === 'slots' ? [{ label: 'Trois identiques', probability: '3/27', return: '5×' }] : undefined,
  }
}

function fetchGame(game: string, options: {
  active?: () => Response | null
  place?: () => Response | Promise<Response>
  move?: () => Response
  read?: () => Response
  rules?: () => Response
} = {}) {
  const mock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url === `/api/casino/games/${game}`) return options.rules?.() ?? Response.json(details(game))
    if (url.endsWith('/active')) return options.active?.() ?? Response.json(null)
    if (url.endsWith('/play') || url.endsWith('/start')) return options.place?.()
    if (url.endsWith('/action')) return options.move?.()
    if (url === '/api/casino/sessions/round') return options.read?.()
    throw Error(`Requête inattendue : ${url}`)
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

function requestBody(mock: ReturnType<typeof fetchGame>, suffix: string) {
  const request = mock.mock.calls.find(([url]) => url.endsWith(suffix))
  if (!request) throw Error(`Requête absente : ${suffix}`)
  expect(new Headers(request[1]?.headers).get('Authorization')).toBe('Bearer token')
  return JSON.parse(String(request[1]?.body))
}

beforeEach(() => {
  wallet.token = 'token'
  wallet.balance = 100
  wallet.ready = true
  wallet.refresh.mockClear()
  duck.react.mockClear()
  vi.stubEnv('VITE_API_URL', '/api')
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('jeux instantanés', () => {
  it.each(games)('joue %s et révèle le résultat fourni par le serveur', async (game, values, label, options) => {
    const mock = fetchGame(game, { place: () => Response.json(result(game, values)) })
    const { container } = render(gameWithDuck(game))
    const play = await screen.findByRole('button', { name: game === 'plinko' ? 'Lancer la bille' : 'Jouer la mise' })
    expect(screen.getByText('Règles et probabilités')).toBeDefined()
    fireEvent.click(play)
    expect(await within(container.querySelector('.game-stage') as HTMLElement).findByText(label, { exact: false })).toBeDefined()
    expect(screen.getByText(/Variation du solde · 10 tepicoins/)).toBeDefined()
    expect(requestBody(mock, '/play')).toMatchObject({ stake: 10, options })
    expect(wallet.refresh).toHaveBeenCalledOnce()
    expect(duck.react.mock.calls).toEqual([['game_started'], ['game_won']])
  })

  it('lance plusieurs billes avec une seule mise et détaille les cases atteintes', async () => {
    const paths = [
      { path: Array(8).fill(0), pocket: 0, payout: 80 },
      { path: Array(8).fill(0), pocket: 0, payout: 80 },
      { path: [0, 1, 0, 1, 0, 1, 0, 1], pocket: 4, payout: 0 },
    ]
    const batch = { ...result('plinko', { balls: paths }), stake: 30, payout: 160 }
    const mock = fetchGame('plinko', { place: () => Response.json(batch) })
    const { container } = render(<GamePage artwork={artwork('plinko')} />)
    const field = await screen.findByRole('combobox', { name: 'Nombre de billes' })
    fireEvent.change(field, { target: { value: '3' } })
    const play = screen.getByRole<HTMLButtonElement>('button', { name: 'Lancer 3 billes' })
    expect(screen.getByText('Mise totale · 30 tepicoins')).toBeDefined()
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '40' } })
    expect(play.disabled).toBe(true)
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '10' } })
    fireEvent.click(play)

    const results = await screen.findByRole('list', { name: 'Résultats des billes' })
    expect(within(results).getAllByRole('listitem')).toHaveLength(3)
    expect(within(results).getByText('Bille 3 · Case 5 · 0×')).toBeDefined()
    expect(container.querySelectorAll('.plinko-ball')).toHaveLength(3)
    expect(screen.getByLabelText('Case 1, multiplicateur 8, 2 bille(s)')).toBeDefined()
    expect(screen.getByText(/Variation du solde · 130 tepicoins/)).toBeDefined()
    expect(requestBody(mock, '/play')).toMatchObject({ stake: 30, options: { balls: 3 } })
    expect(mock.mock.calls.filter(([url]) => url.endsWith('/play'))).toHaveLength(1)
  })

  it('valide la mise et transmet le seuil réglé au clavier', async () => {
    const mock = fetchGame('dice', { place: () => Response.json(result('dice', { number: 85 })) })
    render(gameWithDuck('dice'))
    const play = await screen.findByRole<HTMLButtonElement>('button', { name: 'Jouer la mise' })
    const stake = screen.getByRole('spinbutton')
    fireEvent.change(stake, { target: { value: '101' } })
    expect(play.disabled).toBe(true)
    expect(screen.getByText('Solde insuffisant pour cette mise.')).toBeDefined()
    expect(duck.react).toHaveBeenCalledWith('insufficient_balance')
    fireEvent.change(stake, { target: { value: '2.5' } })
    expect(play.disabled).toBe(true)
    fireEvent.change(stake, { target: { value: '3' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Prédiction' }), { target: { value: 'over' } })
    fireEvent.change(screen.getByRole('slider'), { target: { value: '71' } })
    fireEvent.click(play)
    expect(await screen.findByText('Tirage 85')).toBeDefined()
    expect(requestBody(mock, '/play')).toMatchObject({ stake: 3, options: { threshold: 71, side: 'over' } })
  })

  it('signale un solde insuffisant renvoyé par le serveur', async () => {
    fetchGame('dice', { place: () => Response.json({ detail: 'insufficient_balance' }, { status: 409 }) })
    render(gameWithDuck('dice'))
    fireEvent.click(await screen.findByRole('button', { name: 'Jouer la mise' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Solde insuffisant')
    expect(duck.react.mock.calls).toEqual([['game_started'], ['insufficient_balance']])
  })

  it('utilise le plateau puis propose un pari de couleur sans numéro', async () => {
    const mock = fetchGame('roulette', { place: () => Response.json(result('roulette', { number: 32, color: 'red' })) })
    const { container } = render(<GamePage artwork={artwork('roulette')} />)
    const play = await screen.findByRole('button', { name: 'Jouer la mise' })
    fireEvent.click(screen.getByRole('button', { name: '32' }))
    expect(screen.getByRole('button', { name: '32' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.change(screen.getByRole('combobox', { name: 'Type de pari' }), { target: { value: 'red' } })
    expect(screen.queryByRole('button', { name: '32' })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Animations' }))
    fireEvent.click(play)
    expect(await screen.findByText('Case 32 · rouge')).toBeDefined()
    expect(container.querySelector('.game-stage--still')).not.toBeNull()
    expect(requestBody(mock, '/play').options).toEqual({ bet: 'red' })
  })

  it('rejoue la même opération après une réponse perdue et un rechargement', async () => {
    const previous = fetchGame('coin-flip', { place: () => Promise.reject(new TypeError('offline')) })
    const mounted = render(<GamePage artwork={artwork('coin-flip')} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Jouer la mise' }))
    expect(await screen.findByRole('alert')).toBeDefined()
    const before = requestBody(previous, '/play')
    mounted.unmount()

    const after = fetchGame('coin-flip', { place: () => Response.json(result('coin-flip', { side: 'pile' })) })
    render(<GamePage artwork={artwork('coin-flip')} />)
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Jouer la mise' })).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer la même opération' }))
    expect(await screen.findByText(/Variation du solde/)).toBeDefined()
    expect(requestBody(after, '/play')).toEqual(before)
  })
})

describe('parties persistantes', () => {
  it.each([
    ['blackjack', 'stand', { player: ['AS', '8C'], dealer: ['5D'], player_total: 19 },
      { player: ['AS', '8C'], dealer: ['5D', 'KD', '4C'], player_total: 19, dealer_total: 19 }, 'Croupier · 19'],
    ['craps', 'roll', { dice: [2, 2], total: 4, point: 4 }, { dice: [1, 3], total: 4, point: 4 }, 'Point à refaire · 4'],
    ['crash', 'cashout', { multiplier: 110 }, { multiplier: 209, cashed_out: true }, 'Gain encaissé.'],
  ] as const)('reprend %s et confirme %s', async (game, action, running, completed, visible) => {
    const payout = game === 'blackjack' ? 10 : 20
    const mock = fetchGame(game, {
      active: () => Response.json(result(game, running, 'RUNNING')),
      move: () => Response.json({ ...result(game, completed, 'COMPLETED', 1), payout }),
    })
    render(gameWithDuck(game))
    const move = await screen.findByRole('button', { name: buttons[action] })
    if (game === 'blackjack') expect(screen.getByLabelText('Carte du croupier masquée')).toBeDefined()
    fireEvent.click(move)
    expect(await screen.findByText(/Partie terminée/)).toBeDefined()
    expect(await screen.findByText(visible)).toBeDefined()
    expect(requestBody(mock, '/action').action).toBe(action)
    expect(duck.react.mock.calls).toEqual([[game === 'blackjack' ? 'game_draw' : 'game_won']])
  })

  it('démarre Crash et affiche automatiquement le résultat définitif', async () => {
    const game = 'crash'
    const mock = fetchGame(game, {
      place: () => Response.json(result(game, { multiplier: 100 }, 'RUNNING')),
      read: () => Response.json({ ...result(game, { multiplier: 145, cashed_out: false }, 'COMPLETED', 1), payout: 0 }),
    })
    render(gameWithDuck(game))
    const start = await screen.findByRole<HTMLButtonElement>('button', { name: 'Démarrer la partie' })
    await waitFor(() => expect(start.disabled).toBe(false))
    fireEvent.click(start)
    expect(await screen.findByRole('button', { name: 'Encaisser' })).toBeDefined()
    expect(await screen.findByText('La fusée s’est arrêtée.', {}, { timeout: 1500 })).toBeDefined()
    expect(requestBody(mock, '/start').stake).toBe(10)
    expect(duck.react.mock.calls).toEqual([['game_started'], ['game_lost']])
  })

  it('retrouve l’état d’un Craps après un conflit et affiche le premier lancer', async () => {
    const game = 'craps'
    let active = result(game, { dice: [2, 2], total: 4, point: 4 }, 'RUNNING')
    fetchGame(game, {
      active: () => Response.json(active),
      move: () => Response.json({ detail: 'game_state_changed' }, { status: 409 }),
    })
    render(gameWithDuck(game))
    fireEvent.click(await screen.findByRole('button', { name: 'Relancer les dés' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'La partie a évolué. Rechargez son état.')
    active = result(game, { dice: [1, 1], total: 2, point: null }, 'EXPIRED', 1)
    fireEvent.click(screen.getByRole('button', { name: 'Recharger l’état de la partie' }))
    expect(await screen.findByText('Premier lancer')).toBeDefined()
    expect(screen.getByText(/Partie expirée/)).toBeDefined()
    expect(duck.react).toHaveBeenCalledExactlyOnceWith('game_lost')
  })

  it('retente les règles après une erreur et permet de les lire sans session', async () => {
    wallet.token = undefined
    wallet.ready = false
    const fetch = fetchGame('dice', {
      rules: vi.fn<() => Response>()
        .mockReturnValueOnce(Response.json({ detail: 'unavailable' }, { status: 503 }))
        .mockReturnValue(Response.json(details('dice'))),
    })
    const page = render(<GamePage artwork={artwork('dice')} />)
    expect(await screen.findByRole('alert')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Chargement de la session…')).toBeDefined()
    wallet.ready = true
    page.rerender(<GamePage artwork={artwork('dice')} />)
    expect(screen.getByRole('link', { name: 'Se connecter au musée' })).toBeDefined()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Jouer la mise' }).disabled).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('historique', () => {
  it('reprend une page en erreur et ajoute les parties suivantes', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [result('dice', { number: 36 })], next_cursor: 'cursor+1' }))
      .mockResolvedValueOnce(Response.json({ detail: 'fail' }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [{ ...result('slots', {}, 'RUNNING'), id: 'other' }], next_cursor: null }))
    vi.stubGlobal('fetch', fetch)
    render(<CasinoHistory />)
    fireEvent.click(await screen.findByRole('button', { name: 'Voir plus de parties' }))
    expect(await screen.findByRole('alert')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText(/En cours · -10 tepicoins/)).toBeDefined()
    expect(screen.getByRole('link', { name: 'Dice' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Slots' })).toBeDefined()
    expect(fetch.mock.calls[2][0]).toBe('/api/casino/history?cursor=cursor%2B1')
  })

  it('gère la session et un historique vide', async () => {
    wallet.token = undefined
    wallet.ready = false
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(emptyHistory)))
    const page = render(<CasinoHistory />)
    expect(screen.getByText('Chargement de la session…')).toBeDefined()
    wallet.ready = true
    page.rerender(<CasinoHistory />)
    expect(screen.getByRole('link', { name: 'Se connecter au musée' })).toBeDefined()
    wallet.token = 'token'
    await act(async () => page.rerender(<CasinoHistory />))
    expect(await screen.findByText('Aucune partie enregistrée.')).toBeDefined()
  })
})

it('filtre l’historique des parties de Plinko', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(emptyHistory))
  vi.stubGlobal('fetch', fetch)
  render(<CasinoHistory game="plinko" />)
  expect(await screen.findByText('Aucune partie enregistrée.')).toBeDefined()
  expect(fetch.mock.calls[0][0]).toBe('/api/casino/history?game=plinko')
})
