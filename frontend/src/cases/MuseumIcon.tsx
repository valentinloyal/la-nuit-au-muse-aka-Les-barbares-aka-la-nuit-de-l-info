import icons from '../assets/events/museum-icons.svg?no-inline'

export function MuseumIcon({ name }: { name: 'collection' | 'search' | 'filter' | 'history' | 'future' | 'rarity' }) {
  return (
    <svg className="museum-icon" aria-hidden="true" focusable="false" width="18" height="18"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <use href={`${icons}#${name}`} />
    </svg>
  )
}
