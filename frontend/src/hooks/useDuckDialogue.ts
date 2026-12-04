import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DuckActions } from '../contexts/duckContext'
import { duckReactions, pickDuckLine } from '../data/duckDialogues'
import type { CasinoDuckEvent, DuckDialogue, DuckMode, DuckSpeech, FocusedEvent } from '../types/duck'

const focusDelay = 350
const cooldown = 2400
const visibilityKey = 'museum-duck-visible'
const automaticKey = 'museum-duck-automatic'

function readPreference(key: string) {
  try {
    return localStorage.getItem(key) !== 'false'
  } catch {
    return true
  }
}

function savePreference(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Preferences continue to work for the current session.
  }
}

function museumSpeech(event?: FocusedEvent): DuckSpeech | undefined {
  if (event?.impact?.trim()) return { text: event.impact, isFuture: event.isFuture }
}

export function useDuckDialogue(route: string, mode: DuckMode) {
  const [visible, updateVisible] = useState(() => readPreference(visibilityKey))
  const [automatic, updateAutomatic] = useState(() => readPreference(automaticKey))
  const [dialogue, setDialogue] = useState<DuckDialogue>()
  const focused = useRef<FocusedEvent>(undefined)
  const last = useRef<DuckDialogue>(undefined)
  const previousLine = useRef<string>(undefined)
  const nextId = useRef(0)
  const nextReactionAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const scope = useRef<{ route: string; mode: DuckMode }>(undefined)
  const preferences = useRef({ visible, automatic })

  const cancel = useCallback(() => clearTimeout(timer.current), [])
  const show = useCallback((speech: DuckSpeech) => {
    const message = { ...speech, id: ++nextId.current }
    last.current = message
    setDialogue(message)
  }, [])

  const showReaction = useCallback((event: CasinoDuckEvent) => {
    const text = pickDuckLine(event, previousLine.current)
    previousLine.current = text
    nextReactionAt.current = Date.now() + cooldown
    show({ text, reaction: duckReactions[event] })
  }, [show])

  const speakAboutEvent = useCallback(() => {
    const speech = museumSpeech(focused.current)
    if (speech && preferences.current.visible && preferences.current.automatic) {
      timer.current = setTimeout(() => show(speech), focusDelay)
    }
  }, [show])

  useLayoutEffect(() => {
    const wasCasino = scope.current?.mode === 'casino' && scope.current.route !== route
    scope.current = { route, mode }
    focused.current = undefined
    last.current = undefined
    nextReactionAt.current = 0
    setDialogue(undefined)
    if (mode === 'casino' && !wasCasino && preferences.current.visible && preferences.current.automatic) {
      showReaction('casino_entered')
    }
    return cancel
  }, [route, mode, cancel, showReaction])

  const actions = useMemo<DuckActions>(() => ({
    speak(speech) {
      if (scope.current?.route !== route || !preferences.current.visible) return
      cancel()
      show(speech)
    },
    stop() {
      cancel()
      setDialogue(undefined)
    },
    react(event) {
      if (scope.current?.route !== route || !preferences.current.visible || !preferences.current.automatic) return
      const isCase = event === 'case_opened' || event === 'rare_event_unlocked'
      if (mode !== (isCase ? 'collection' : 'casino') && !(mode === 'collection' && event === 'insufficient_balance')) return

      const wait = nextReactionAt.current - Date.now()
      if (wait > 0 && event === 'game_started') return
      cancel()
      if (wait > 0) timer.current = setTimeout(() => showReaction(event), wait)
      else showReaction(event)
    },
    setFocusedEvent(event) {
      if (mode !== 'museum' || scope.current?.route !== route || focused.current === event) return
      focused.current = event
      cancel()
      last.current = undefined
      setDialogue(undefined)
      speakAboutEvent()
    },
    setVisible(value) {
      preferences.current.visible = value
      updateVisible(value)
      savePreference(visibilityKey, value)
      if (value) speakAboutEvent()
      else {
        cancel()
        setDialogue(undefined)
      }
    },
  }), [route, mode, cancel, show, showReaction, speakAboutEvent])

  function setAutomatic(value: boolean) {
    preferences.current.automatic = value
    updateAutomatic(value)
    savePreference(automaticKey, value)
    cancel()
    if (value) speakAboutEvent()
    else setDialogue(undefined)
  }

  function repeat() {
    cancel()
    const speech = mode === 'museum' ? museumSpeech(focused.current) : last.current
    if (speech) show(speech)
    else if (mode === 'casino') showReaction('casino_entered')
  }

  return { actions, dialogue, visible, automatic, setAutomatic, repeat }
}
