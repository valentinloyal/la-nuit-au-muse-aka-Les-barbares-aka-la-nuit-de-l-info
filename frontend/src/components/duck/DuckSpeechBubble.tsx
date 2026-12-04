import { useId } from 'react'
import type { DuckDialogue, DuckMode } from '../../types/duck'

const labels: Record<DuckMode, string> = {
  museum: 'Le guide du musée',
  casino: 'Le canard du casino',
  collection: 'Le canard des collections',
  neutral: 'Le canard du musée',
}

export function DuckSpeechBubble({ dialogue, text, typing, mode, close, finish }: {
  dialogue: DuckDialogue
  text: string
  typing: boolean
  mode: DuckMode
  close: () => void
  finish: () => void
}) {
  const title = useId()
  return (
    <section className="duck-bubble" aria-labelledby={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          close()
        }
      }}>
      <header className="duck-bubble-header">
        <h2 id={title}>{labels[mode]}</h2>
        <button className="duck-icon-button" type="button" aria-label="Fermer le dialogue du canard" onClick={close}>×</button>
      </header>
      {dialogue.isFuture && <span className="duck-badge">Hypothèse</span>}
      <div className="duck-dialogue" tabIndex={dialogue.text.length > 180 ? 0 : undefined}
        aria-label="Texte du dialogue">
        <p aria-hidden="true">{text}</p>
      </div>
      {/* Le texte complet est annoncé par le conteneur live du compagnon. */}
      {typing && <button className="duck-text-button" type="button" onClick={finish}>Lire tout</button>}
    </section>
  )
}
