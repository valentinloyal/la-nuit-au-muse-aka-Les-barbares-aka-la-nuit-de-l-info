import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { DuckDialogue } from '../types/duck'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

function subscribe(onChange: () => void) {
  const preference = window.matchMedia(reducedMotionQuery)
  preference.addEventListener('change', onChange)
  return () => preference.removeEventListener('change', onChange)
}

export function useDuckReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(reducedMotionQuery).matches)
}

export function useTypewriter(dialogue: DuckDialogue | undefined, reducedMotion: boolean) {
  const id = dialogue?.id
  const rawText = dialogue?.text ?? ''
  const characters = useMemo(() => Array.from(rawText), [rawText])
  const [progress, setProgress] = useState<{ id: number; count: number }>()
  const total = characters.length
  const count = reducedMotion ? total : progress?.id === id ? (progress?.count ?? 0) : 0
  const typing = count < total

  useEffect(() => {
    if (id === undefined || !typing) return
    const step = Math.max(1, Math.ceil(total / 250))
    const timer = setInterval(() => {
      setProgress((previous) => ({
        id,
        count: Math.min(total, (previous?.id === id ? previous.count : 0) + step),
      }))
    }, 24)
    return () => clearInterval(timer)
  }, [id, total, typing])

  return {
    text: typing ? characters.slice(0, count).join('') : rawText,
    typing,
    finish: () => { if (id !== undefined) setProgress({ id, count: total }) },
  }
}
