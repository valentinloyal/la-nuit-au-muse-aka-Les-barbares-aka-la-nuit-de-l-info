import { useLayoutEffect, useRef } from 'react'
import { useDuckAnimation } from '../../hooks/useDuckAnimation'
import { useDuckReducedMotion, useTypewriter } from '../../hooks/useTypewriter'
import type { DuckDialogue, DuckMode } from '../../types/duck'
import { DuckAvatar } from './DuckAvatar'
import { DuckControls } from './DuckControls'
import { DuckSpeechBubble } from './DuckSpeechBubble'
import './duck.css'

export function DuckCompanion({ mode, dialogue, visible, automatic, setAutomatic, setVisible, stop, repeat }: {
  mode: DuckMode
  dialogue?: DuckDialogue
  visible: boolean
  automatic: boolean
  setAutomatic: (value: boolean) => void
  setVisible: (value: boolean) => void
  stop: () => void
  repeat: () => void
}) {
  const active = visible ? dialogue : undefined
  const reduced = useDuckReducedMotion()
  const { text, typing, finish } = useTypewriter(active, reduced)
  const { state, reactToClick } = useDuckAnimation(active, typing, reduced)
  const launcher = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useLayoutEffect(() => {
    if (restoreFocus.current) {
      launcher.current?.focus()
      restoreFocus.current = false
    }
  }, [visible])

  function toggleVisibility(value: boolean) {
    restoreFocus.current = true
    setVisible(value)
  }

  function close() {
    stop()
    launcher.current?.focus()
  }

  return (
    <aside className="duck-widget" aria-label="Compagnon du musée" data-mode={mode}>
      <span className="duck-announcement" aria-live="polite" aria-atomic="true">
        {active && <span key={active.id}>{active.isFuture ? 'Hypothèse. ' : ''}{active.text}</span>}
      </span>
      {visible ? (
        <>
          {active && <DuckSpeechBubble key={active.id} dialogue={active} text={text} typing={typing} mode={mode}
            close={close} finish={() => { finish(); launcher.current?.focus() }} />}
          <div className="duck-dock">
            <DuckControls automatic={automatic} setAutomatic={setAutomatic} hide={() => toggleVisibility(false)} />
            <button ref={launcher} type="button" className="duck-launcher"
              aria-label={typing ? 'Afficher tout le dialogue du canard' : 'Parler au canard'}
              onClick={() => {
                reactToClick()
                if (typing) finish()
                else repeat()
              }}>
              <DuckAvatar state={state} speaking={typing} reduced={reduced} />
            </button>
          </div>
        </>
      ) : (
        <button ref={launcher} className="duck-restore" type="button" onClick={() => toggleVisibility(true)}>
          Afficher le canard
        </button>
      )}
    </aside>
  )
}
