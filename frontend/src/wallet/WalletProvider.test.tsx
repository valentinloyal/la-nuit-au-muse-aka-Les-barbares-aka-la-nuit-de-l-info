import { act, cleanup, render, screen } from '@testing-library/react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { WalletDock } from './WalletDock'
import { WalletProvider } from './WalletProvider'
import { useWallet } from './useWallet'

/** Le solde du portefeuille est découpé en plusieurs nœuds pour masquer ses libellés sur mobile. */
function dockBalance(text: string) {
  return screen.getByText((_, element) => element?.tagName === 'STRONG' && element.textContent === text)
}

const authSession = { user: { id: 'alice' }, access_token: 'presence-token' } as Session

function setup() {
  let updateSession: (event: string, session: Session | null) => void = () => {}
  const unsubscribe = vi.fn()
  const client = {
    auth: { onAuthStateChange: vi.fn((callback: typeof updateSession) => {
      updateSession = callback
      return { data: { subscription: { unsubscribe } } }
    }) },
  } as unknown as SupabaseClient
  let balance = 20
  let view = 'visible'
  let online = true
  let started = 0
  let duplicate = false
  let fail = false
  let stopStatus = 200
  let startStatus = 200
  let balanceStatus = 200
  const send = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/wallet') {
      return Response.json({ balance }, { status: balanceStatus })
    }
    const body = JSON.parse(String(init?.body))
    if (url === '/api/activity/start') {
      started++
      if (startStatus !== 200) return Response.json({ detail: 'activity_already_active' }, { status: startStatus })
      return Response.json({ active: !duplicate, heartbeat_sequence: 0, rewarded_minutes: 0, seconds_to_reward: 60 })
    }
    if (url === '/api/activity/stop') return Response.json({ active: false }, { status: stopStatus })
    if (url === '/api/activity/heartbeat') {
      if (fail) throw new TypeError('offline')
      const rewarded = body.sequence >= 4 ? 1 : 0
      balance = 20 + rewarded * 10
      return Response.json({
        active: true, heartbeat_sequence: body.sequence, rewarded_minutes: rewarded,
        seconds_to_reward: 60 - body.sequence % 4 * 15,
      })
    }
    throw Error(`Requête inattendue : ${url}`)
  })
  vi.stubGlobal('fetch', send)
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => view as DocumentVisibilityState)
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  const rendered = render(<WalletProvider client={client}><Probe /><WalletDock /></WalletProvider>)

  return {
    ...rendered, send, unsubscribe, started: () => started,
    changeSession: async (session: Session | null) => {
      await act(async () => updateSession(session ? 'SIGNED_IN' : 'SIGNED_OUT', session))
    },
    visibility: async (value: string) => {
      view = value
      await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    },
    connect: async (value: boolean) => {
      online = value
      await act(async () => window.dispatchEvent(new Event(value ? 'online' : 'offline')))
    },
    failNext: () => { fail = true },
    allow: () => { fail = false },
    endEarly: () => { duplicate = true },
    setStartStatus: (status: number) => { startStatus = status },
    setStopStatus: (status: number) => { stopStatus = status },
    setBalanceStatus: (status: number) => { balanceStatus = status },
  }
}

function Probe() {
  const { ready, token } = useWallet()
  return <p>{!ready ? 'Validation du compte' : token ? 'Compte connecté' : 'Compte déconnecté'}</p>
}

async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  vi.stubEnv('VITE_API_URL', '/api')
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('crédite automatiquement le solde à 60 secondes et affiche le prochain délai', async () => {
  const page = setup()
  expect(screen.getByText('Validation du compte')).toBeDefined()
  await page.changeSession(authSession)
  expect(dockBalance('Solde · 20 tepicoins')).toBeDefined()
  await advance(1000)
  expect(screen.getByText('Présence validée dans 59 s')).toBeDefined()
  await advance(59_000)
  expect(dockBalance('Solde · 30 tepicoins')).toBeDefined()
  expect(screen.getByText('+10 tepicoins')).toBeDefined()
  expect(page.started()).toBe(1)
  await advance(4000)
  expect(screen.queryByText('+10 tepicoins')).toBeNull()
  const starts = page.send.mock.calls.filter(([url]) => url.endsWith('/start'))
  expect(JSON.parse(String(starts[0][1]?.body)).page).toBe('site')
  const heartbeats = page.send.mock.calls.filter(([url]) => url.endsWith('/heartbeat'))
  expect(heartbeats.map(([, options]) => JSON.parse(String(options?.body)).sequence)).toEqual([1, 2, 3, 4])
})

it('arrête le suivi en arrière-plan, le reprend et masque le solde après déconnexion', async () => {
  const page = setup()
  await page.changeSession(authSession)
  await page.visibility('hidden')
  expect(screen.queryByText(/Présence validée/)).toBeNull()
  await advance(60_000)
  expect(page.send.mock.calls.some(([url]) => url.endsWith('/heartbeat'))).toBe(false)
  expect(page.send.mock.calls.filter(([url]) => url.endsWith('/stop'))).toHaveLength(1)
  await page.visibility('visible')
  expect(screen.getByText('Présence validée dans 60 s')).toBeDefined()
  expect(page.started()).toBe(2)
  await page.changeSession(null)
  expect(screen.getByText('Compte déconnecté')).toBeDefined()
  expect(screen.queryByText(/tepicoins/)).toBeNull()
  expect(page.send.mock.calls.filter(([url]) => url.endsWith('/stop'))).toHaveLength(2)
  page.unmount()
  expect(page.unsubscribe).toHaveBeenCalledOnce()
})

it('interrompt la fenêtre de présence en cas de perte réseau', async () => {
  const page = setup()
  await page.changeSession(authSession)
  await page.connect(false)
  await advance(18_000)
  expect(page.send.mock.calls.some(([url]) => url.endsWith('/heartbeat'))).toBe(false)
  await page.connect(true)
  expect(page.send.mock.calls.slice(-2).map(([url]) => url)).toEqual(['/api/activity/stop', '/api/activity/start'])
  page.failNext()
  await advance(15_000)
  expect(screen.queryByText(/Présence validée/)).toBeNull()
  page.allow()
  await advance(15_000)
  expect(page.started()).toBe(3)
})

it('attend une place libre et repart après un ancien bail inactif', async () => {
  const page = setup()
  page.setStartStatus(409)
  await page.changeSession(authSession)
  expect(screen.queryByText(/Présence validée/)).toBeNull()
  page.setStartStatus(200)
  page.endEarly()
  await advance(15_000)
  expect(page.started()).toBe(2)
  expect(sessionStorage.getItem('museum-activity:alice')).toBeNull()
})

it('actualise le solde au focus et perd le solde affiché après un 401', async () => {
  const page = setup()
  await page.changeSession(authSession)
  expect(dockBalance('Solde · 20 tepicoins')).toBeDefined()
  page.setBalanceStatus(401)
  await act(async () => window.dispatchEvent(new Event('focus')))
  expect(screen.getByText('Solde indisponible')).toBeDefined()
  page.setStopStatus(404)
  await page.visibility('hidden')
  expect(sessionStorage.getItem('museum-activity:alice')).toBeNull()
})
