import { lazy, Suspense, useEffect, useState } from 'react'
import { AccountPanel } from './AccountPanel'
import { CasinoGallery } from './casino/CasinoGallery'
import { illustrations } from './casino/illustrations'
import { Link } from './navigation'
import { NavigationContext } from './navigationContext'
import { supabase } from './supabase'
import { WalletProvider } from './wallet/WalletProvider'

const GamePage = lazy(() => import('./casino/GamePage'))
const CasinoHistory = lazy(() => import('./casino/CasinoHistory'))

export default function App() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    function onNavigate() {
      setPathname(window.location.pathname)
    }
    window.addEventListener('popstate', onNavigate)
    return () => window.removeEventListener('popstate', onNavigate)
  }, [])

  function navigate(to: string) {
    if (window.location.pathname === to) return
    window.history.pushState(null, '', to)
    setPathname(to)
    window.scrollTo(0, 0)
  }

  const path = pathname.replace(/\/$/, '') || '/'
  const artwork = illustrations.find(({ id }) => path === `/casino/${id}`)
  let page = <Museum />
  if (path === '/casino') page = <CasinoGallery />
  else if (path === '/casino/history') page = <CasinoHistory />
  else if (path === '/casino/plinko/history') page = <CasinoHistory game="plinko" />
  else if (artwork) page = <GamePage key={artwork.id} artwork={artwork} />

  return (
    <NavigationContext.Provider value={navigate}>
      <WalletProvider client={supabase}>
        <Suspense fallback={<p className="p-8" role="status">Chargement…</p>}>{page}</Suspense>
      </WalletProvider>
    </NavigationContext.Provider>
  )
}

function Museum() {
  const [status, setStatus] = useState('')

  async function checkApi() {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/health`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = await response.json()
      setStatus(`API : ${data.status}`)
    } catch {
      setStatus('API inaccessible')
    }
  }

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-3xl font-bold">La Nuit au Musée</h1>
      <button type="button" onClick={checkApi} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">
        Tester l’API
      </button>
      <p className="mt-2" role="status">{status}</p>
      <Link className="mt-4 inline-block text-indigo-700 underline" href="/casino">Galerie du casino</Link>
      {supabase && <AccountPanel client={supabase} />}
    </main>
  )
}
