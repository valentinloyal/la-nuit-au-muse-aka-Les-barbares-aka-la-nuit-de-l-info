/** Boutons fixes en haut à droite : collection des réussites débloquées et compte du visiteur. */
export default function TopBar() {
  return (
    <div className="fixed right-4 top-4 z-30 flex items-center gap-3 sm:right-6 sm:top-6">
      <button
        type="button"
        aria-label="Ma collection"
        title="Ma collection"
        className="grid size-12 place-items-center rounded-full bg-paper text-ink shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-lavender active:scale-95"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" />
        </svg>
      </button>

      <button
        type="button"
        aria-label="Mon compte"
        title="Mon compte"
        className="size-12 overflow-hidden rounded-full bg-lavender ring-3 ring-paper shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-lavender active:scale-95"
      >
        <DefaultAvatar />
      </button>
    </div>
  )
}

/** Photo de profil par défaut, en attendant le système de compte. */
function DefaultAvatar() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-full">
      <rect width="48" height="48" fill="#e7a3f2" />
      <circle cx="24" cy="19" r="8.5" fill="#0a1a6e" />
      <path d="M8 46c1.5-9 8.2-14 16-14s14.5 5 16 14z" fill="#0a1a6e" />
    </svg>
  )
}
