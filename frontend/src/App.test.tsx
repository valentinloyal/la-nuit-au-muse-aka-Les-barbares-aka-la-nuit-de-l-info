import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', '/api')
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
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
