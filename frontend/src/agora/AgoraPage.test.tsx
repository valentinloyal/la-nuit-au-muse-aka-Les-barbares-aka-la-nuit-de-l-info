import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WalletContext } from '../wallet/useWallet'
import AgoraPage from './AgoraPage'
import { formatCountdown } from './useCountdown'
import { isLeading, ranked } from './types'
import type { Board, Prediction } from './types'

const base: Prediction = {
  id: 'p1', year: 2047, theme: 'Technologie', title: 'Ordinateur quantique domestique',
  description: 'Un ordinateur quantique dans chaque foyer.', author: 'ada', mine: false,
  total_bid: 50, supporters: 2, my_bid: 0, status: 'open', created_at: '2026-12-04T10:00:00Z',
}
const second = { ...base, id: 'p2', title: 'Fusion commerciale', total_bid: 20, created_at: '2026-12-04T11:00:00Z' }
const third = { ...base, id: 'p3', title: 'Robot jardinier', total_bid: 5, created_at: '2026-12-04T09:00:00Z' }
const unbacked = { ...base, id: 'p4', theme: 'Sciences', title: 'Vaccin universel', total_bid: 0, supporters: 0 }
const winner = { ...base, id: 'w1', year: 2046, title: 'Ascenseur spatial', status: 'selected' as const }

function board(overrides: Partial<Board> = {}): Board {
  return {
    round: { year: 2047, starts_at: '2026-11-30T00:00:00Z', ends_at: new Date(Date.now() + 90_061_000).toISOString() },
    themes: [{ id: 'Technologie', label: 'Technologie' }, { id: 'Sciences', label: 'Sciences' }, { id: 'Culture', label: 'Culture' }],
    predictions: [third, base, second, unbacked],
    winners: [],
    ...overrides,
  }
}

const refresh = vi.fn()
const user = { ready: true, token: 'verified', userId: 'visiteur', balance: 450, revision: 0, refresh }

function wrap(page: ReactNode, wallet: Partial<typeof user> = {}) {
  return <WalletContext.Provider value={{ ...user, ...wallet }}>{page}</WalletContext.Provider>
}

function mockFetch(handler: (url: string, request: RequestInit) => Response | Promise<Response>) {
  const mock = vi.fn((url: string, request: RequestInit) => Promise.resolve(handler(url, request)))
  vi.stubGlobal('fetch', mock)
  return mock
}

function body(request: RequestInit) {
  return JSON.parse(String(request.body)) as Record<string, unknown>
}

beforeEach(() => {
  refresh.mockClear()
  vi.stubGlobal('crypto', { randomUUID: vi.fn(() => `cle-${Math.random()}`) })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('classement de l’agora', () => {
  it('classe par mise puis par ancienneté et ne met en tête que les propositions soutenues', () => {
    const order = ranked([third, second, base, { ...second, id: 'p5', created_at: '2026-12-04T08:00:00Z' }], 'Technologie')
    expect(order.map(({ id }) => id)).toEqual(['p1', 'p5', 'p2', 'p3'])
    expect(order.map(isLeading)).toEqual([true, true, false, false])
    expect(isLeading(unbacked, 0)).toBe(false)
  })

  it('formate le compte à rebours', () => {
    expect(formatCountdown(90_061_000)).toBe('1 j 01 h 01 min 01 s')
    expect(formatCountdown(59_000)).toBe('00 h 00 min 59 s')
  })
})

describe('AgoraPage', () => {
  it('affiche l’année, le compte à rebours et les trois thèmes classés', async () => {
    mockFetch(() => Response.json(board({ winners: [winner] })))
    render(wrap(<AgoraPage />))

    expect(await screen.findByRole('heading', { level: 1, name: 'Pariez sur 2047' })).toBeTruthy()
    expect(screen.getByRole('timer', { name: 'Clôture de l’année 2047' }).textContent).toMatch(/1 j \d\d h \d\d min \d\d s/)
    const tech = screen.getByRole('region', { name: 'Technologie' })
    expect(within(tech).getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent))
      .toEqual(['Ordinateur quantique domestique', 'Fusion commerciale', 'Robot jardinier'])
    expect(within(tech).getAllByText('En tête')).toHaveLength(2)
    expect(within(screen.getByRole('region', { name: 'Sciences' })).queryByText('En tête')).toBeNull()
    expect(within(screen.getByRole('region', { name: 'Culture' })).getByText(/Aucune proposition/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: '2046' })).toBeTruthy()
    expect(screen.getByText('Ascenseur spatial')).toBeTruthy()
  })

  it('invite un visiteur non connecté à se connecter et masque les mises', async () => {
    mockFetch(() => Response.json(board()))
    render(wrap(<AgoraPage />, { token: undefined, userId: undefined }))

    expect(await screen.findByRole('link', { name: 'Connectez-vous pour proposer et miser' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Miser' })).toBeNull()
    expect(screen.getByText(/Aucune année n’est encore close/)).toBeTruthy()
  })

  it('mise des tepicoins, met à jour la proposition et le solde', async () => {
    const fetch = mockFetch((url, request) => {
      if (url.endsWith('/bids')) {
        expect(body(request)).toMatchObject({ amount: 25 })
        return Response.json({ prediction: { ...second, total_bid: 45, my_bid: 25, supporters: 3 }, balance: 425 })
      }
      return Response.json(board())
    })
    render(wrap(<AgoraPage />))

    const input = await screen.findByLabelText('Mise sur « Fusion commerciale »')
    fireEvent.change(input, { target: { value: '25' } })
    fireEvent.submit(input.closest('form')!)

    expect(await screen.findByText('Votre mise')).toBeTruthy()
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/predictions/p2/bids'))).toBe(true)
    expect(refresh).toHaveBeenCalled()
    const card = screen.getByRole('heading', { name: 'Fusion commerciale' }).closest('li')!
    expect(within(card).getByText('45 tepicoins')).toBeTruthy()
  })

  it('garde la même clé après une coupure réseau et en change après une erreur du serveur', async () => {
    const keys: unknown[] = []
    let attempt = 0
    mockFetch((url, request) => {
      if (!url.endsWith('/bids')) return Response.json(board())
      keys.push(body(request).idempotency_key)
      attempt += 1
      if (attempt === 1) return Promise.reject(new TypeError('réseau'))
      return Response.json({ detail: 'insufficient_balance' }, { status: 409 })
    })
    render(wrap(<AgoraPage />))

    const input = await screen.findByLabelText('Mise sur « Robot jardinier »')
    fireEvent.submit(input.closest('form')!)
    expect(await screen.findByText('La connexion a été interrompue. Réessayez dans un instant.')).toBeTruthy()
    fireEvent.submit(input.closest('form')!)
    expect(await screen.findByText('Votre solde est insuffisant.')).toBeTruthy()
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(keys).toHaveLength(3))
    expect(keys[0]).toBe(keys[1])
    expect(keys[2]).not.toBe(keys[1])
  })

  it('bloque une mise invalide ou supérieure au solde', async () => {
    mockFetch(() => Response.json(board()))
    render(wrap(<AgoraPage />, { balance: 10 }))

    const input = await screen.findByLabelText('Mise sur « Robot jardinier »')
    const button = within(input.closest('form')!).getByRole('button', { name: 'Miser' })
    fireEvent.change(input, { target: { value: '11' } })
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(within(input.closest('form')!).getByText('Votre solde est insuffisant.')).toBeTruthy()
    fireEvent.change(input, { target: { value: '0' } })
    expect(button.hasAttribute('disabled')).toBe(true)
    fireEvent.submit(input.closest('form')!)
  })

  it('publie une proposition et l’ajoute à son thème', async () => {
    const created = { ...base, id: 'p9', theme: 'Culture', title: 'Opéra lunaire', mine: true, total_bid: 0, supporters: 0 }
    mockFetch((_url, request) => {
      if (request?.method === 'POST') {
        expect(body(request)).toMatchObject({ theme: 'Culture', title: 'Opéra lunaire', description: 'Un opéra joué sur la Lune.' })
        return Response.json(created, { status: 201 })
      }
      return Response.json(board())
    })
    render(wrap(<AgoraPage />))

    fireEvent.change(await screen.findByLabelText('Thème'), { target: { value: 'Culture' } })
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: '  Opéra lunaire ' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Un opéra joué sur la Lune.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Proposer' }))

    expect(await screen.findByText('« Opéra lunaire » rejoint les propositions pour 2047.')).toBeTruthy()
    const culture = screen.getByRole('region', { name: 'Culture' })
    expect(within(culture).getByText('Votre proposition')).toBeTruthy()
    expect(screen.getByText('1 / 3 propositions cette année')).toBeTruthy()
    expect((screen.getByLabelText('Titre') as HTMLInputElement).value).toBe('')
  })

  it('signale la limite de propositions renvoyée par le serveur', async () => {
    mockFetch((_url, request) => request?.method === 'POST'
      ? Response.json({ detail: 'proposal_limit_reached' }, { status: 409 })
      : Response.json(board()))
    render(wrap(<AgoraPage />))

    fireEvent.change(await screen.findByLabelText('Titre'), { target: { value: 'Opéra lunaire' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Un opéra joué sur la Lune.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Proposer' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Vous avez déjà fait vos trois propositions pour cette année.')
  })

  it('remplace le formulaire une fois les trois propositions faites', async () => {
    const mine = [1, 2, 3].map((n) => ({ ...base, id: `m${n}`, mine: true }))
    mockFetch(() => Response.json(board({ predictions: mine })))
    render(wrap(<AgoraPage />))

    expect(await screen.findByText(/Vous avez fait vos 3 propositions pour 2047/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Proposer' })).toBeNull()
  })

  it('recharge le tableau une fois la semaine écoulée', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetch = mockFetch(() => Response.json(board({
      round: { year: 2047, starts_at: '2026-11-30T00:00:00Z', ends_at: new Date(Date.now() + 1500).toISOString() },
    })))
    render(wrap(<AgoraPage />))
    await screen.findByRole('timer')
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  })

  it('affiche une erreur de chargement et permet de réessayer', async () => {
    mockFetch(() => Response.json({ detail: 'prediction_schema_unavailable' }, { status: 503 }))
    render(wrap(<AgoraPage />))
    expect((await screen.findByRole('alert')).textContent).toBe('L’agora n’est pas encore disponible sur ce serveur.')
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
  })
})
