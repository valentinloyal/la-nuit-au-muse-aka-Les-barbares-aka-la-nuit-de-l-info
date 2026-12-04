/** Ciel du musée : nuit noire en 2006, aube en 2026, plein jour en 2046. p va de 0 (haut de page) à 1 (bas). */
type Stop = { at: number; top: string; bottom: string }

export const SKY_STOPS: Stop[] = [
  { at: 0, top: '#03051a', bottom: '#0a1446' },
  { at: 0.3, top: '#0a1a6e', bottom: '#2441a8' },
  { at: 0.5, top: '#2448b8', bottom: '#f4a27e' },
  { at: 0.72, top: '#3f82ec', bottom: '#ffd9ad' },
  { at: 1, top: '#8cc0ff', bottom: '#eef7ff' },
]

export type Sky = {
  top: string
  bottom: string
  /** Opacité des étoiles et de la lune. */
  night: number
  /** Hauteur du soleil, de 0 (sous l’horizon) à 1 (haut du ciel). */
  sun: number
  /** Le texte posé sur le ciel doit être foncé. */
  darkText: boolean
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function toRgb(hex: string): number[] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
}

function toHex(rgb: number[]): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

export function mix(a: string, b: string, t: number): string {
  const [ra, rb] = [toRgb(a), toRgb(b)]
  return toHex(ra.map((c, i) => c + (rb[i] - c) * t))
}

/** Luminance relative WCAG d’une couleur hexadécimale. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function skyAt(progress: number): Sky {
  const p = clamp01(progress)
  const next = SKY_STOPS.findIndex((stop) => stop.at >= p)
  const to = SKY_STOPS[Math.max(next, 1)]
  const from = SKY_STOPS[Math.max(next, 1) - 1]
  const t = (p - from.at) / (to.at - from.at)
  const top = mix(from.top, to.top, t)
  return {
    top,
    bottom: mix(from.bottom, to.bottom, t),
    night: clamp01(1 - p / 0.45),
    sun: clamp01((p - 0.4) / 0.6),
    darkText: luminance(top) > 0.3,
  }
}
