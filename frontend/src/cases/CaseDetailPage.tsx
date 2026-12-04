import { numberFormat, percentFormat } from './museumFormat'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { SalonLayout } from '../salon/SalonLayout'
import { EventGrid } from '../collection/EventGrid'
import { RARITY_COLORS, rarityLabels } from './types'
import { tabStorage } from '../storage'
import { useWallet } from '../wallet/useWallet'
import { CaseArtwork } from './CaseArtwork'
import { CaseOpeningAnimation } from './CaseOpeningAnimation'
import { LoadState, TokenAmount, WalletAmount } from './MuseumControls'
import type { CollectionEvent, MuseumCase } from './types'
import { useCaseOpening } from './useCaseOpening'
import { useMuseumData } from './useMuseumData'

const motionKey = 'museum-reduce-opening-motion'

function remainingAfter(balance: number | string | undefined, price: number | string) {
  return numberFormat.format(BigInt(balance ?? 0) - BigInt(price))
}

export default function CaseDetailPage({ caseId }: { caseId: string }) {
  const { userId } = useWallet()
  return <CaseDetail key={userId} caseId={caseId} />
}

function CaseDetail({ caseId }: { caseId: string }) {
  const { token, balance, ready } = useWallet()
  const endpoint = `/cases/${encodeURIComponent(caseId)}`
  const details = useMuseumData<MuseumCase>(ready ? endpoint : null, token)
  const item = details.data
  const contents = useMuseumData<CollectionEvent[]>(item?.is_active ? `${endpoint}/contents` : null, token)
  const opening = useCaseOpening(caseId, () => { details.retry(); contents.retry() })
  const [confirmQuote, setConfirmQuote] = useState<string>()
  const [animate, setAnimate] = useState(() => tabStorage.get(motionKey) !== 'true')
  const [filter, setFilter] = useState('all')
  const affordable = item && balance !== undefined && BigInt(balance) >= BigInt(item.price)
  const canOpen = Boolean(token && item?.is_active && item.remaining > 0 && affordable)
  const inventory = contents.data?.filter((event) => filter === 'all' || Boolean(event.unlocked_at) === (filter === 'owned'))

  return (
    <SalonLayout
      back={{ href: '/cases', label: 'Toutes les caisses' }}
      eyebrow="Étape 2 · Ouvrir une caisse"
      title={item?.name ?? 'Caisse du musée'}
      accent={item?.accent_color}
    >
        {!item && <LoadState error={details.error} retry={details.retry} />}
        {item && (
          <section className="case-detail-header" aria-label="Ouverture">
            <div className="case-detail-stage">
              <span className="case-serial" aria-hidden="true">Caisse · {item.id}</span>
              <CaseArtwork item={item} lazy={false} />
            </div>
            <div className="case-buy">
              <p className="salon-intro">{item.description}</p>
              <dl className="case-facts">
                <div><dt>Prix</dt><dd className="case-price"><TokenAmount amount={item.price} /></dd></div>
                <div><dt>Obtenus</dt><dd>{item.unlocked} / {item.total}</dd></div>
                <div><dt>À découvrir</dt><dd>{item.remaining}</dd></div>
              </dl>
              <progress max={Math.max(item.total, 1)} value={item.unlocked} aria-label="Progression de la caisse" />
              <WalletAmount />
              {canOpen && <p className="museum-meta">Il vous restera {remainingAfter(balance, item.price)} tepicoins après l’ouverture.</p>}
              {!item.is_active && <p>Cette caisse est désactivée.</p>}
              {item.is_active && item.remaining === 0 && <p>Vous avez terminé la collection de cette caisse.</p>}
              {token && balance !== undefined && !affordable && item.remaining > 0 && item.is_active &&
                <p>Votre solde est insuffisant.</p>}
              {opening.error && <p role="alert">{opening.error}</p>}
              <label className="motion-option">
                <input type="checkbox" checked={animate} onChange={(event) => {
                  setAnimate(event.target.checked)
                  tabStorage.set(motionKey, String(!event.target.checked))
                }} />
                Afficher l’animation d’ouverture
              </label>
              {opening.busy && <p className="opening-wait" role="status">Ouverture en cours…</p>}
              {!opening.busy && !opening.result && (
                <div className="museum-actions">
                  {opening.pending && (
                    <button className="museum-button" type="button" disabled={!token}
                      onClick={() => void opening.open(item.quote)}>Reprendre l’ouverture précédente</button>
                  )}
                  {!opening.pending && confirmQuote === item.quote && (
                    <>
                      <button className="museum-button case-open-button" type="button" disabled={!canOpen} onClick={() => {
                        setConfirmQuote(undefined)
                        void opening.open(item.quote)
                      }}>Confirmer · <TokenAmount amount={item.price} /></button>
                      <button className="museum-button subtle" type="button" onClick={() => setConfirmQuote(undefined)}>Annuler</button>
                    </>
                  )}
                  {!opening.pending && confirmQuote !== item.quote && (
                    <button className="museum-button case-open-button" type="button" disabled={!canOpen}
                      onClick={() => setConfirmQuote(item.quote)}>Ouvrir la caisse</button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
        {opening.result && <CaseOpeningAnimation key={opening.result.opening_id}
          opening={opening.result} pool={contents.data} disabled={!animate} close={opening.dismiss} />}
        {item && (
          <>
            <section className="museum-panel" aria-labelledby="case-odds">
              <h2 id="case-odds">Probabilités effectives</h2>
              <table className="case-odds">
                <thead><tr><th scope="col">Rareté</th><th scope="col">Chance</th><th scope="col">Obtenus</th></tr></thead>
                <tbody>
                  {item.odds.map((row) => (
                    <tr key={row.rarity} style={{ '--rarity': RARITY_COLORS[row.rarity] } as CSSProperties}><th scope="row">{rarityLabels[row.rarity]}</th>
                      <td><span className="odds-chance" style={{ '--chance': `${row.probability * 100}%` } as CSSProperties}>{percentFormat.format(row.probability)}</span></td>
                      <td>{row.unlocked} / {row.total}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="museum-meta">Le tirage exclut les événements déjà obtenus et répartit les chances entre les raretés encore accessibles.</p>
            </section>
            {item.is_active && (
              <section className="museum-panel" aria-labelledby="case-inventory">
                <h2 id="case-inventory">Contenu de la caisse</h2>
                <label className="museum-field"><span id="case-contents-filter">Afficher</span>
                  <select aria-labelledby="case-contents-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="all">Tous les événements</option>
                    <option value="owned">Événements obtenus</option>
                    <option value="missing">Événements à découvrir</option>
                  </select>
                </label>
                {!inventory && <LoadState error={contents.error} retry={contents.retry} />}
                {inventory?.length === 0 && <p>Aucun événement dans cette sélection.</p>}
                {inventory && <EventGrid events={inventory} />}
              </section>
            )}
          </>
        )}
    </SalonLayout>
  )
}
