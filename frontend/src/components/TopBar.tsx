import { numberFormat } from '../cases/museumFormat'
import { Link } from '../navigation'
import { useWallet } from '../wallet/useWallet'
import tokens from '../assets/casino/wallet.svg'
import { WalletDock } from '../wallet/WalletDock'

const round = 'grid size-12 place-items-center rounded-full shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-lavender active:scale-95'

function isCurrent(prefixes: string[]) {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)) ? 'page' : undefined
}

/**
 * Barre fixe en haut à droite, de gauche à droite : solde et présence du visiteur connecté,
 * agora du futur, casino, collection des événements obtenus et compte du visiteur.
 */
export default function TopBar() {
  const { balance, token } = useWallet()
  const amount = token && balance !== undefined ? numberFormat.format(BigInt(balance)) : undefined

  return (
    <nav aria-label="Navigation principale" className="fixed right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-6 sm:gap-3">
      <WalletDock />

      <Link
        href="/agora"
        aria-label="Agora du futur"
        aria-current={isCurrent(['/agora'])}
        title="Proposer et parier sur les événements de l’année prochaine"
        className="flex h-12 items-center gap-2 rounded-full bg-lavender pl-3 pr-3 sm:pr-4 font-display text-sm font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-paper active:scale-95 aria-[current=page]:ring-3 aria-[current=page]:ring-paper"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h8A2.5 2.5 0 0 1 17 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-4 3v-3.2A2.5 2.5 0 0 1 4 10.5z" />
          <path d="M19.5 9.5a1.5 1.5 0 0 1 .5 1.1v5.4a2 2 0 0 1-1 1.7V21l-3.2-2.5H12a2 2 0 0 1-1.6-.8" />
        </svg>
        <span aria-hidden="true" className="max-sm:sr-only">Agora</span>
      </Link>

      <Link
        href="/casino"
        aria-label={amount ? `Casino, solde ${amount} tepicoins` : 'Casino'}
        aria-current={isCurrent(['/casino', '/cases'])}
        title="Casino et caisses"
        className="flex h-12 items-center gap-2 rounded-full bg-paper pl-2 pr-2 sm:pr-4 font-display text-sm font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-lavender active:scale-95 aria-[current=page]:ring-3 aria-[current=page]:ring-lavender"
      >
        <img src={tokens} alt="" width="32" height="32" className="size-8" />
        <span aria-hidden="true" className="max-sm:sr-only">Casino</span>
      </Link>

      <Link
        href="/account/collection"
        aria-label="Collection"
        aria-current={isCurrent(['/account/collection'])}
        title="Ma collection d’événements"
        className={`${round} bg-paper text-ink aria-[current=page]:ring-3 aria-[current=page]:ring-lavender`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" />
        </svg>
      </Link>

      <Link
        href="/account"
        aria-label="Mon compte"
        aria-current={isCurrent(['/account']) && !isCurrent(['/account/collection']) ? 'page' : undefined}
        title="Mon compte"
        className={`${round} overflow-hidden bg-lavender ring-3 ring-paper`}
      >
        <DefaultAvatar />
      </Link>
    </nav>
  )
}

/** Photo de profil par défaut, en attendant le choix d’un avatar. */
function DefaultAvatar() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-full">
      <rect width="48" height="48" fill="#e7a3f2" />
      <circle cx="24" cy="19" r="8.5" fill="#0a1a6e" />
      <path d="M8 46c1.5-9 8.2-14 16-14s14.5 5 16 14z" fill="#0a1a6e" />
    </svg>
  )
}
