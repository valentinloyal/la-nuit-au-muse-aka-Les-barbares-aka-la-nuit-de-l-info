import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { WalletPanel } from './WalletPanel'

const profile = { email: null, username: 'gardien', wallet: { balance: 5 } }
const noTransactions = { items: [], next_cursor: null }
const accessToken = 'test-wallet-token'

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', '/api')
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('permet de recharger le compte quand l’API est temporairement indisponible', async () => {
  let profileRequests = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, options: RequestInit) => {
    expect(new Headers(options.headers).get('Authorization')).toBe(`Bearer ${accessToken}`)
    if (url === '/api/wallet/transactions') return Response.json(noTransactions)
    expect(url).toBe('/api/users/me')
    if (++profileRequests === 1) return new Response(null, { status: 503 })
    return Response.json(profile)
  }))

  render(<WalletPanel accessToken={accessToken} />)
  await screen.findByText('Le compte est temporairement inaccessible.')
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

  const balance = await screen.findByText('Solde · 5 jetons fictifs')
  const illustration = balance.querySelector('img')
  expect(illustration?.getAttribute('src')).toBeTruthy()
  expect(illustration?.alt).toBe('')
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
})

it('réessaie une page d’historique tout en gardant les transactions déjà affichées', async () => {
  const cursor = '2026-12-03T22:00:00+00:00|page-1'
  const created_at = '2026-12-03T22:00:00Z'
  let pageRequests = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, options: RequestInit) => {
    expect(new Headers(options.headers).get('Authorization')).toBe(`Bearer ${accessToken}`)
    if (url === '/api/users/me') return Response.json(profile)
    if (url === '/api/wallet/transactions') {
      return Response.json({
        items: [{ id: 'credit', amount: 5, type: 'activity_reward', created_at }],
        next_cursor: cursor,
      })
    }
    const pageUrl = new URL(url, 'https://museum.example')
    expect(pageUrl.pathname).toBe('/api/wallet/transactions')
    expect(pageUrl.searchParams.get('cursor')).toBe(cursor)
    if (++pageRequests === 1) return new Response(null, { status: 503 })
    return Response.json({
      items: [{ id: 'debit', amount: -2, type: 'game_stake', created_at }],
      next_cursor: null,
    })
  }))

  render(<WalletPanel accessToken={accessToken} />)
  const more = await screen.findByRole('button', { name: 'Voir plus de transactions' })
  fireEvent.click(more)

  await screen.findByText('La suite de l’historique est temporairement inaccessible.')
  expect(screen.getByText('Temps passé au musée')).toBeTruthy()
  fireEvent.click(more)

  await screen.findByText('Mise au casino')
  expect(screen.getByText('+5')).toBeTruthy()
  expect(screen.getByText('-2')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Voir plus de transactions' })).toBeNull()
})

it.each([
  [409, 'Ce pseudo est déjà pris.'],
  [422, 'Le pseudo doit comporter 3 à 24 lettres, chiffres, tirets ou underscores.'],
  [503, 'Le pseudo n’a pas pu être enregistré.'],
])('affiche l’erreur de modification du pseudo pour HTTP %s', async (status, message) => {
  vi.stubGlobal('fetch', vi.fn(async (url: string, options: RequestInit) => {
    if (url === '/api/wallet/transactions') return Response.json(noTransactions)
    expect(url).toBe('/api/users/me')
    if (options.method === 'PATCH') {
      expect(JSON.parse(String(options.body))).toEqual({ username: 'nouveau' })
      return new Response(null, { status })
    }
    return Response.json(profile)
  }))

  render(<WalletPanel accessToken={accessToken} />)
  const username = await screen.findByLabelText<HTMLInputElement>('Pseudo')
  fireEvent.change(username, { target: { value: 'nouveau' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le pseudo' }))

  await screen.findByText(message)
  expect(username.value).toBe('nouveau')
})
