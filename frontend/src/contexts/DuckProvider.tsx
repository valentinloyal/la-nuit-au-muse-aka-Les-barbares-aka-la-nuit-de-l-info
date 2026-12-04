import type { ReactNode } from 'react'
import { DuckCompanion } from '../components/duck/DuckCompanion'
import { useDuckDialogue } from '../hooks/useDuckDialogue'
import type { DuckMode } from '../types/duck'
import { DuckContext } from './duckContext'

function modeForRoute(path: string): DuckMode {
  if (path === '/') return 'museum'
  if (path === '/casino' || path.startsWith('/casino/')) return 'casino'
  if (path === '/cases' || path.startsWith('/cases/')) return 'collection'
  return 'neutral'
}

export function DuckProvider({ route, children }: { route: string; children: ReactNode }) {
  const mode = modeForRoute(route)
  const { actions, dialogue, visible, automatic, setAutomatic, repeat } = useDuckDialogue(route, mode)
  return (
    <DuckContext.Provider value={actions}>
      {children}
      <DuckCompanion mode={mode} dialogue={dialogue} visible={visible} automatic={automatic}
        setAutomatic={setAutomatic} setVisible={actions.setVisible} stop={actions.stop} repeat={repeat} />
    </DuckContext.Provider>
  )
}
