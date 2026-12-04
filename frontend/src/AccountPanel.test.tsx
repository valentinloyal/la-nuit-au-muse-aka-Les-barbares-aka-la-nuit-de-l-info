import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { AccountPanel } from './AccountPanel'

let sessionEvent: (event: AuthChangeEvent, session: Session | null) => void
const session = { access_token: 'fictitious-token', user: { id: 'authenticated-user' } } as Session

function setup() {
  const auth = {
    onAuthStateChange: vi.fn((callback: typeof sessionEvent) => {
      sessionEvent = callback
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  render(<AccountPanel client={{ auth } as unknown as SupabaseClient} />)
  sessionEvent('INITIAL_SESSION', null)
  return auth
}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('inscrit puis connecte directement avec Supabase Auth', async () => {
  const auth = setup()
  fireEvent.click(await screen.findByRole('button', { name: 'Inscription' }))
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'test@example.test' } })
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'fictitious-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))
  await screen.findByText(/confirmer votre inscription/)
  expect(auth.signUp).toHaveBeenCalledWith({
    email: 'test@example.test', password: 'fictitious-password',
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  })

  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'test@example.test' } })
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'fictitious-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: 'test@example.test', password: 'fictitious-password',
  })
})

it('demande puis termine la réinitialisation par Supabase Auth', async () => {
  const auth = setup()
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise(() => {})))
  fireEvent.click(await screen.findByRole('button', { name: 'Mot de passe oublié' }))
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'test@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }))
  await screen.findByText(/un lien de réinitialisation/)
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('test@example.test', {
    redirectTo: window.location.origin + window.location.pathname,
  })
  sessionEvent('PASSWORD_RECOVERY', session)
  fireEvent.change(await screen.findByLabelText('Nouveau mot de passe'), { target: { value: 'new-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }))
  await screen.findByText('Mot de passe mis à jour.')
  expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-password' })
})

it('lit les données privées et modifie uniquement le pseudo avec le JWT courant', async () => {
  const auth = setup()
  vi.stubEnv('VITE_API_URL', '/api')
  const fetchApi = vi.fn(async (url: string, options: RequestInit) => {
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer fictitious-token')
    if (url === '/api/wallet/transactions') return Response.json({ items: [], next_cursor: null })
    expect(url).toBe('/api/users/me')
    if (options.method === 'PATCH') {
      expect(JSON.parse(String(options.body))).toEqual({ username: 'Musee' })
      return Response.json({ username: 'musee', wallet: { balance: 0 } })
    }
    return Response.json({ email: 'test@example.test', username: null, wallet: { balance: 0 } })
  })
  vi.stubGlobal('fetch', fetchApi)

  sessionEvent('SIGNED_IN', session)
  await screen.findByText('Solde · 0 jetons fictifs')
  await screen.findByText('Aucune transaction.')
  fireEvent.change(screen.getByLabelText('Pseudo'), { target: { value: 'Musee' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le pseudo' }))
  await waitFor(() => expect((screen.getByLabelText('Pseudo') as HTMLInputElement).value).toBe('musee'))

  fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('utilise le retour de connexion du musée depuis l’onglet Collection', async () => {
  window.history.replaceState(null, '', '/account/collection')
  const auth = setup()
  fireEvent.click(await screen.findByRole('button', { name: 'Mot de passe oublié' }))
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'test@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }))
  await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(
    'test@example.test', { redirectTo: window.location.origin + '/' },
  ))
})
