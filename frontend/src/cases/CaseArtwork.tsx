import discovery from '../assets/cases/discovery.svg'
import history from '../assets/cases/history.svg'
import capsule from '../assets/cases/time-capsule.svg'
import { safeUrl } from '../collection/eventLinks'
import type { CaseArtwork as Artwork } from './types'

const illustrations: Record<string, string> = { discovery, history, 'time-capsule': capsule }

export function CaseArtwork({ item, lazy = true, layered = false }: {
  item: Artwork
  lazy?: boolean
  layered?: boolean
}) {
  const local = illustrations[item.id] ?? discovery
  const source = layered ? local : safeUrl(item.image_url) ?? local
  return (
    <div className="case-art" data-case={item.id}>
      <img className={layered ? 'case-shell' : undefined} src={source} alt=""
        width="640" height="360" loading={lazy ? 'lazy' : 'eager'} referrerPolicy="no-referrer"
        onError={({ currentTarget }) => { if (currentTarget.getAttribute('src') !== local) currentTarget.src = local }} />
      {layered && <img className="case-lid" src={local} alt="" width="640" height="360" />}
    </div>
  )
}
