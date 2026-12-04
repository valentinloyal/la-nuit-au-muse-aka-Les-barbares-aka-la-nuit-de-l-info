import { createContext } from 'react'
import type { CasinoDuckEvent, DuckSpeech, FocusedEvent } from '../types/duck'

export interface DuckActions {
  speak: (speech: DuckSpeech) => void
  stop: () => void
  react: (event: CasinoDuckEvent) => void
  setFocusedEvent: (event?: FocusedEvent) => void
  setVisible: (visible: boolean) => void
}

const ignore = () => {}
export const DuckContext = createContext<DuckActions>({
  speak: ignore, stop: ignore, react: ignore, setFocusedEvent: ignore, setVisible: ignore,
})
