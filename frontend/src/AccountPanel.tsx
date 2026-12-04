import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { Link } from './navigation'
import { WalletPanel } from './WalletPanel'

const CollectionTab = lazy(() => import('./collection/CollectionTab'))
const CaseHistoryTab = lazy(() => import('./collection/CaseHistoryTab'))
export type AccountTab = 'wallet' | 'collection' | 'openings'

type Mode = 'signin' | 'signup' | 'forgot' | 'recovery'

const field = 'rounded border border-slate-400 px-3 py-2'
const button = 'rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50'
const actionLabels = {
  signin: 'Se connecter',
  signup: 'Créer un compte',
  forgot: 'Envoyer le lien',
  recovery: 'Enregistrer le mot de passe',
}

export function AccountPanel({ client, tab = 'wallet' }: { client: SupabaseClient; tab?: AccountTab }) {
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<Mode>('signin')
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setReady(true)
      if (event === 'PASSWORD_RECOVERY') setMode('recovery')
      if (event === 'SIGNED_OUT') setMode('signin')
    })
    return () => subscription.unsubscribe()
  }, [client])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const redirectTo = window.location.origin + window.location.pathname
    setPending(true)
    setMessage('')

    try {
      if (mode === 'signup') {
        const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
        if (error) throw error
        if (!data.session) {
          setMode('signin')
          setMessage('Consultez votre messagerie pour confirmer votre inscription.')
        }
      } else if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo })
        if (error) throw error
        setMessage('Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé.')
      } else if (mode === 'recovery') {
        const { error } = await client.auth.updateUser({ password })
        if (error) throw error
        setMode('signin')
        setMessage('Mot de passe mis à jour.')
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : null
      if (code === 'email_not_confirmed') setMessage('Confirmez votre adresse depuis le lien reçu par e-mail.')
      else if (code === 'weak_password') setMessage('Choisissez un mot de passe plus robuste.')
      else if (code === 'invalid_credentials') setMessage('L’adresse ou le mot de passe est incorrect.')
      else setMessage('L’opération a échoué. Réessayez dans un instant.')
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    setPending(true)
    setMessage('')
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      setMessage('La déconnexion a échoué. Réessayez dans un instant.')
    } finally {
      setPending(false)
    }
  }

  function changeMode(next: Mode) {
    setMode(next)
    setMessage('')
  }

  return (
    <section className="mt-8 border-t border-slate-300 pt-6" aria-labelledby="account-heading">
      <h2 id="account-heading" className="mb-4 text-2xl font-semibold">Mon compte</h2>
      {!ready && <p>Chargement de la session…</p>}
      {ready && session && mode !== 'recovery' && (
        <>
          <nav className="mb-5 flex flex-wrap gap-4 underline" aria-label="Mon compte">
            <Link href="/" aria-current={tab === 'wallet' ? 'page' : undefined}>Portefeuille</Link>
            <Link href="/account/collection" aria-current={tab === 'collection' ? 'page' : undefined}>Ma collection</Link>
            <Link href="/account/openings" aria-current={tab === 'openings' ? 'page' : undefined}>Historique des ouvertures</Link>
          </nav>
          <Suspense fallback={<p role="status">Chargement…</p>}>
            {tab === 'wallet' && <WalletPanel key={session.user.id} accessToken={session.access_token} />}
            {tab === 'collection' && <CollectionTab key={session.user.id} token={session.access_token} />}
            {tab === 'openings' && <CaseHistoryTab key={session.user.id} token={session.access_token} />}
          </Suspense>
          <button type="button" className="mt-5 underline" disabled={pending} onClick={signOut}>Se déconnecter</button>
        </>
      )}
      {ready && (!session || mode === 'recovery') && (
        <>
          <form key={mode} className="grid gap-3" onSubmit={submit}>
            {mode !== 'recovery' && (
              <label className="grid gap-1">
                Adresse e-mail
                <input className={field} name="email" type="email" autoComplete="email" required />
              </label>
            )}
            {mode !== 'forgot' && (
              <label className="grid gap-1">
                {mode === 'recovery' ? 'Nouveau mot de passe' : 'Mot de passe'}
                <input className={field} name="password" type="password" required
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
              </label>
            )}
            <button type="submit" className={button} disabled={pending}>{actionLabels[mode]}</button>
          </form>
          {mode !== 'recovery' && (
            <div className="mt-3 flex flex-wrap gap-4">
              {mode !== 'signin' && <button className="underline" disabled={pending} onClick={() => changeMode('signin')}>Connexion</button>}
              {mode !== 'signup' && <button className="underline" disabled={pending} onClick={() => changeMode('signup')}>Inscription</button>}
              {mode !== 'forgot' && <button className="underline" disabled={pending} onClick={() => changeMode('forgot')}>Mot de passe oublié</button>}
            </div>
          )}
        </>
      )}
      {message && <p className="mt-3" role="status">{message}</p>}
    </section>
  )
}
