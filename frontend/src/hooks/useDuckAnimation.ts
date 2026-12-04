import { useEffect, useRef, useState } from 'react'
import type { DuckAnimationState, DuckDialogue } from '../types/duck'

export function useDuckAnimation(dialogue: DuckDialogue | undefined, typing: boolean, reduced: boolean) {
  const [endedReaction, setEndedReaction] = useState<number>()
  const [clicked, setClicked] = useState(false)
  const clickTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const id = dialogue?.id
  const reaction = dialogue?.reaction

  useEffect(() => {
    if (id === undefined || !reaction || reduced) return
    const timer = setTimeout(() => setEndedReaction(id), 660)
    return () => clearTimeout(timer)
  }, [id, reaction, reduced])

  useEffect(() => () => clearTimeout(clickTimer.current), [])

  function reactToClick() {
    if (reduced) return
    setClicked(true)
    clearTimeout(clickTimer.current)
    clickTimer.current = setTimeout(() => setClicked(false), 350)
  }

  let state: DuckAnimationState = 'idle'
  if (!reduced) {
    if (clicked) state = 'surprised'
    else if (reaction && endedReaction !== id) state = reaction
    else if (typing) state = 'talking'
  }

  return { state, reactToClick }
}

export function useDuckBlink(reduced: boolean) {
  const [blinking, setBlinking] = useState(false)

  useEffect(() => {
    if (reduced) return
    let timer: ReturnType<typeof setTimeout>

    function waitForBlink() {
      timer = setTimeout(() => {
        setBlinking(true)
        timer = setTimeout(() => {
          setBlinking(false)
          waitForBlink()
        }, 130)
      }, 2400 + Math.random() * 4000)
    }

    waitForBlink()
    return () => clearTimeout(timer)
  }, [reduced])

  return !reduced && blinking
}
