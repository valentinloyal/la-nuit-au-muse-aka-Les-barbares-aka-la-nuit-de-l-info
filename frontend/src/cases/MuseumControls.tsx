import { Link } from '../navigation'
import { museumError } from './useMuseumData'
import { useWallet } from '../wallet/useWallet'
import tokens from '../assets/casino/wallet.svg'

import { numberFormat } from './museumFormat'

export function TokenAmount({ amount }: { amount: number | string }) {
  return <span className="token-amount"><img src={tokens} width="22" height="22" alt="" />{numberFormat.format(BigInt(amount))} tepicoins</span>
}

export function WalletAmount() {
  const { balance, token, ready } = useWallet()
  if (!ready) return <p role="status">Chargement du solde…</p>
  return token && balance !== undefined
    ? <p className="wallet-amount">Votre solde <TokenAmount amount={balance} /></p>
    : <p>{token ? 'Solde indisponible' : <Link className="salon-link" href="/account">Connectez-vous pour ouvrir des caisses</Link>}</p>
}

export function LoadState({ error, retry }: { error: unknown; retry: () => void }) {
  if (!error) return <p role="status">Chargement…</p>
  return <div><p role="alert">{museumError(error)}</p><button className="museum-button subtle" type="button" onClick={retry}>Réessayer</button></div>
}

export function Pagination({ page, total, limit, change }: {
  page: number
  total: number
  limit: number
  change: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (page === 1 && pages === 1) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" disabled={page === 1} onClick={() => change(page - 1)}>Précédente</button>
      <span>Page {page} / {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => change(page + 1)}>Suivante</button>
    </nav>
  )
}
