import { numberFormat } from '../cases/museumFormat'
import { useWallet } from './useWallet'
import type { Presence } from './useWallet'

const ABSENT: Presence = { seconds: null, reward: 0, active: false }

/** Solde et présence du visiteur connecté, affichés en continu dans la barre du haut. */
export function WalletDock() {
  const { token, balance, presence = ABSENT } = useWallet()
  if (!token) return null
  return (
    <aside className="wallet-dock" aria-label="Portefeuille">
      <strong>{balance === undefined
        ? 'Solde indisponible'
        : <><span className="wallet-dock__label">Solde · </span>{numberFormat.format(BigInt(balance))}<span className="wallet-dock__label"> tepicoins</span></>}</strong>
      {presence.active && presence.seconds !== null && (
        <span className="wallet-dock__presence">{presence.seconds > 0 ? `Présence validée dans ${presence.seconds} s` : 'Validation de la présence…'}</span>
      )}
      <span className="wallet-dock__reward" aria-live="polite">{presence.reward > 0 ? `+${presence.reward} tepicoins` : ''}</span>
    </aside>
  )
}
