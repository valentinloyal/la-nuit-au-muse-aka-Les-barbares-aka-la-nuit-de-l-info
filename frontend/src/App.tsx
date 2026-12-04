import { lazy, Suspense, useEffect, useState } from 'react'
import type { AccountTab } from './AccountPanel'
import { AccountPanel } from './AccountPanel'
import { CasinoGallery } from './casino/CasinoGallery'
import Sky from './components/Sky'
import Timeline from './components/Timeline'
import TopBar from './components/TopBar'
import { achievements, FIRST_YEAR, LAST_YEAR } from './data/achievements'
import { illustrations } from './casino/illustrations'
import { Link } from './navigation'
import { NavigationContext } from './navigationContext'
import { supabase } from './supabase'
import { WalletProvider } from './wallet/WalletProvider'
import { SalonLayout } from './salon/SalonLayout'

const CasesPage = lazy(() => import('./cases/CasesPage'))
const accountTabs: Record<string, AccountTab | undefined> = {
  '/account': 'wallet',
  '/account/collection': 'collection',
  '/account/openings': 'openings',
}
const CaseDetailPage = lazy(() => import('./cases/CaseDetailPage'))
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
  const caseId = path.match(/^\/cases\/([a-zA-Z0-9_%.-]+)$/)?.[1]
  const accountTab = accountTabs[path]
  let page = accountTab ? <AccountPage tab={accountTab} /> : <Museum />
  if (path === '/casino') page = <CasinoGallery />
  else if (path === '/casino/history') page = <CasinoHistory />
  else if (path === '/casino/plinko/history') page = <CasinoHistory game="plinko" />
  else if (path === '/cases') page = <CasesPage />
  else if (caseId) {
    let decodedId = caseId
    try { decodedId = decodeURIComponent(caseId) } catch { /* Let the API handle an unknown identifier. */ }
    page = <CaseDetailPage key={decodedId} caseId={decodedId} />
  }
  else if (artwork) page = <GamePage key={artwork.id} artwork={artwork} />

  return (
    <NavigationContext.Provider value={navigate}>
      <WalletProvider client={supabase}>
        <Suspense fallback={<p className="p-8" role="status">Chargement…</p>}>{page}</Suspense>
      </WalletProvider>
    </NavigationContext.Provider>
  )
}

const accountIntro: Record<AccountTab, { eyebrow: string; intro: string }> = {
  wallet: { eyebrow: 'Votre visite', intro: 'Votre solde de jetons, votre pseudo et toutes vos transactions.' },
  collection: { eyebrow: 'Étape 3 · Collectionner', intro: 'Tous les événements obtenus en ouvrant les caisses, et ceux qu’il reste à découvrir.' },
  openings: { eyebrow: 'Étape 3 · Collectionner', intro: 'Chaque caisse ouverte, avec le prix payé et l’événement obtenu.' },
}

function AccountPage({ tab }: { tab: AccountTab }) {
  return (
    <SalonLayout back={{ href: '/', label: 'Retour au musée' }} title="Mon compte"
      eyebrow={accountIntro[tab].eyebrow} intro={<p>{accountIntro[tab].intro}</p>}>
      {supabase ? <AccountPanel client={supabase} tab={tab} hideHeading /> : <p>Connexion indisponible.</p>}
    </SalonLayout>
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
    <div className="relative isolate min-h-screen overflow-x-clip">
      <Sky />
      <TopBar />

      <header className="flex min-h-svh snap-start flex-col justify-end px-[max(5vw,20px)] pb-[12vh] pt-24 text-paper">
        <p className="font-display text-sm font-semibold text-lavender">Les Barbares · Nuit de l’Info 2026</p>
        <h1 className="mt-5 font-display text-[clamp(3.5rem,12vw,11rem)] font-extrabold leading-[0.86] tracking-[-0.055em]">
          La Nuit <br />
          au Musée
        </h1>
        <p className="mt-8 max-w-2xl text-xl leading-relaxed text-paper/80 sm:text-2xl">
          Quarante ans de réussites humaines. La visite commence dans la nuit de {FIRST_YEAR} et se termine au
          grand jour, en {LAST_YEAR}.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-6">
          <a
            href={`#annee-${FIRST_YEAR}`}
            className="rounded-full bg-paper px-8 py-4 font-display text-base font-semibold text-ink transition hover:scale-[1.03] active:scale-[0.98]"
          >
            Entrer au musée
          </a>
          <p className="font-display text-sm text-paper/70">Faites défiler vers le bas, glissez vers la droite</p>
        </div>
      </header>

      <main>
        <Timeline items={achievements} />
      </main>

      <footer className="sky-text flex flex-wrap items-center justify-between gap-4 px-[max(5vw,20px)] py-12 font-display text-sm">
        <div className="flex flex-wrap items-center gap-4">
          <p>Les Barbares · Nuit de l’Info 2026</p>
          <Link className="font-semibold underline underline-offset-4" href="/casino">Galerie du casino</Link>
          <Link className="font-semibold underline underline-offset-4" href="/cases">Caisses du musée</Link>
        </div>
        <div className="flex items-center gap-3">
          <p role="status">{status}</p>
          <button
            type="button"
            onClick={checkApi}
            className="rounded-full bg-ink px-5 py-2.5 font-semibold text-paper transition hover:opacity-85 active:scale-[0.97]"
          >
            Tester l’API
          </button>
        </div>
      </footer>
    </div>
  )
}
