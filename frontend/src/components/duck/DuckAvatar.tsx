import { useDuckBlink } from '../../hooks/useDuckAnimation'
import type { DuckAnimationState } from '../../types/duck'

export function DuckAvatar({ state, speaking, reduced }: {
  state: DuckAnimationState
  speaking: boolean
  reduced: boolean
}) {
  const blinking = useDuckBlink(reduced)
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"
      className="duck-avatar" data-state={state} data-speaking={speaking} data-blink={blinking}
      aria-hidden="true" focusable="false">
      <path id="duck-body"
        d="M 45 125 C 35 160, 145 165, 165 120 C 175 100, 155 95, 145 105 C 130 115, 115 110, 110 95 L 70 95 C 55 100, 50 110, 45 125 Z"
        fill="#3B9AE1" stroke="#21618C" strokeWidth="4" strokeLinejoin="round" />
      <g className="duck-face">
        <circle id="duck-head" cx="80" cy="70" r="32" fill="#3B9AE1" stroke="#21618C" strokeWidth="4" />
        <path id="duck-hair" d="M 75 39 Q 80 25, 90 35 Q 85 40, 82 40" fill="#3B9AE1"
          stroke="#21618C" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path id="duck-wing" d="M 85 118 C 105 112, 130 120, 125 135 C 120 148, 85 142, 85 118 Z"
        fill="#5DADE2" stroke="#21618C" strokeWidth="3.5" strokeLinejoin="round" />
      <g className="duck-face">
        <path id="duck-beak" d="M 52 72 C 32 70, 30 82, 50 85 C 56 86, 58 75, 52 72 Z"
          fill="#F39C12" stroke="#B9770E" strokeWidth="3" strokeLinejoin="round" />
        <g id="duck-eye">
          <circle cx="68" cy="63" r="5" fill="#1B2631" />
          <circle cx="66.5" cy="61.5" r="1.8" fill="#FFFFFF" />
        </g>
        <ellipse cx="76" cy="75" rx="5" ry="3" fill="#F1948A" opacity="0.8" />
      </g>
    </svg>
  )
}
